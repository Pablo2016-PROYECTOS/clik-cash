// ClikCash — Edge Function: market-scan
// Solo para usuarios Pro/Business.
// Recibe: { query: string }
// Busca precios en Wallapop España + eBay España (si hay App ID configurado).
// Claude analiza los datos y genera una recomendación de precio.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(data: unknown, status = 200) {
  return new Response(JSON.stringify(data), {
    status,
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    // 1. Autenticación
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'no_auth' }, 401)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: auth } } },
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'no_auth' }, 401)

    // 2. Solo Pro/Business
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    if (!profile || profile.plan === 'free') {
      return json({ error: 'plan_required' }, 403)
    }

    // 3. Leer query del body
    const { query } = await req.json()
    if (!query || typeof query !== 'string') return json({ error: 'no_query' }, 400)
    const cleanQuery = query.trim().slice(0, 100)

    // 4. Buscar en Wallapop y eBay en paralelo
    const ebayAppId = Deno.env.get('EBAY_APP_ID')
    const [wallapopData, ebayData] = await Promise.all([
      searchWallapop(cleanQuery),
      ebayAppId ? searchEbay(cleanQuery, ebayAppId) : Promise.resolve(null),
    ])

    // 5. Análisis con Claude
    const recommendation = await analyzeWithClaude(cleanQuery, wallapopData, ebayData)

    return json({ query: cleanQuery, wallapop: wallapopData, ebay: ebayData, recommendation })

  } catch (e) {
    console.error('market-scan error:', e)
    return json({ error: 'internal_error' }, 500)
  }
})

// ─── Wallapop ────────────────────────────────────────────────────────────────

async function searchWallapop(query: string) {
  try {
    const url = new URL('https://api.wallapop.com/api/v3/search')
    url.searchParams.set('keywords', query)
    url.searchParams.set('latitude', '40.4168')   // Madrid como centro
    url.searchParams.set('longitude', '-3.7038')
    url.searchParams.set('distance', '200000')    // 200 km = toda España
    url.searchParams.set('order_by', 'price_low_to_high')

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (Linux; Android 12; Pixel 6) AppleWebKit/537.36',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'es-ES,es;q=0.9',
        'DeviceOS': '1',
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null

    const data = await res.json()
    const items: Array<{ title: string; price: number }> =
      (data?.search_objects ?? []).map((i: Record<string, unknown>) => ({
        title: String(i.title ?? ''),
        price: Number(i.price ?? 0),
      }))

    const prices = items.map(i => i.price).filter(p => p > 0).slice(0, 20)
    if (!prices.length) return null

    const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)

    return {
      count: prices.length,
      avgPrice: avg,
      minPrice: Math.min(...prices),
      maxPrice: Math.max(...prices),
      sample: items.filter(i => i.price > 0).slice(0, 4).map(i => ({
        title: i.title.slice(0, 50),
        price: i.price,
      })),
    }
  } catch {
    return null
  }
}

// ─── eBay España (Finding API v1) ────────────────────────────────────────────

async function searchEbay(query: string, appId: string) {
  try {
    const url = new URL('https://svcs.ebay.com/services/search/FindingService/v1')
    url.searchParams.set('OPERATION-NAME', 'findItemsByKeywords')
    url.searchParams.set('SERVICE-VERSION', '1.0.0')
    url.searchParams.set('SECURITY-APPNAME', appId)
    url.searchParams.set('RESPONSE-DATA-FORMAT', 'JSON')
    url.searchParams.set('REST-PAYLOAD', '')
    url.searchParams.set('keywords', query)
    url.searchParams.set('GLOBAL-ID', 'EBAY-ES')
    url.searchParams.set('paginationInput.entriesPerPage', '20')

    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return null

    const data = await res.json()
    const items: Array<Record<string, unknown>> =
      data?.findItemsByKeywordsResponse?.[0]?.searchResult?.[0]?.item ?? []

    const prices = items
      .map((i) => parseFloat(
        (i.sellingStatus as Array<Record<string, Array<Record<string, string>>>>)?.[0]
          ?.currentPrice?.[0]?.__value__ ?? '0',
      ))
      .filter(p => p > 0)

    if (!prices.length) return null

    const avg = Math.round(prices.reduce((a, b) => a + b, 0) / prices.length)

    return {
      activeCount: prices.length,
      activeAvgPrice: avg,
      activeMinPrice: Math.min(...prices),
      activeMaxPrice: Math.max(...prices),
    }
  } catch {
    return null
  }
}

// ─── Claude — análisis y recomendación ───────────────────────────────────────

async function analyzeWithClaude(
  query: string,
  wallapop: Awaited<ReturnType<typeof searchWallapop>>,
  ebay: Awaited<ReturnType<typeof searchEbay>>,
) {
  const dataBlock = [
    `Artículo: "${query}"`,
    '',
    'Wallapop España:',
    wallapop
      ? [
          `  ${wallapop.count} anuncios activos`,
          `  Precio medio: ${wallapop.avgPrice}€  |  Rango: ${wallapop.minPrice}€ – ${wallapop.maxPrice}€`,
          wallapop.sample?.length
            ? `  Ejemplos: ${wallapop.sample.map(s => `"${s.title}" a ${s.price}€`).join(' · ')}`
            : '',
        ].filter(Boolean).join('\n')
      : '  Sin datos',
    '',
    'eBay España:',
    ebay
      ? [
          `  ${ebay.activeCount} anuncios activos`,
          `  Precio medio: ${ebay.activeAvgPrice}€  |  Rango: ${ebay.activeMinPrice}€ – ${ebay.activeMaxPrice}€`,
        ].join('\n')
      : '  Sin datos (clave no configurada)',
  ].join('\n')

  const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 300,
      messages: [{
        role: 'user',
        content: `Eres experto en mercados de segunda mano españoles (Wallapop, Vinted, eBay).

Datos de mercado:
${dataBlock}

Responde SOLO con este JSON (sin texto extra, sin markdown):
{
  "optimalPrice": precio_optimo_entero_en_euros,
  "bestPlatform": "wallapop" o "ebay" o "vinted" o "milanuncios",
  "reasoning": "razón breve en español máx 110 caracteres",
  "trend": "subiendo" o "estable" o "bajando",
  "confidence": "alta" o "media" o "baja"
}`,
      }],
    }),
    signal: AbortSignal.timeout(10000),
  })

  if (!claudeRes.ok) return null

  try {
    const { content } = await claudeRes.json()
    const text = (content[0].text as string).trim()
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    return JSON.parse(clean)
  } catch {
    return null
  }
}
