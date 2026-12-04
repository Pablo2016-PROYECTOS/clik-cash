// ClikCash — Edge Function: radar-scan
// Solo para usuarios Business.
// Busca artículos en Wallapop con precio ≤ maxPrice,
// estima el precio de reventa con Claude y filtra por margen mínimo.
// Si Wallapop está bloqueado (IP cloud), usa Claude como fuente de datos.
// Input:  { keywords: string, maxPrice: number, minMarginPct: number }
// Output: { opportunities: Opportunity[], totalFound: number, filteredCount: number, source: 'wallapop'|'ai_estimate' }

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
    // 1. Auth
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'no_auth' }, 401)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: auth } } },
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'no_auth' }, 401)

    // 2. Solo Business
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    if (!profile || profile.plan !== 'business') {
      return json({ error: 'plan_required' }, 403)
    }

    // 3. Parámetros de búsqueda
    const { keywords, maxPrice, minMarginPct } = await req.json()
    if (!keywords || typeof keywords !== 'string') return json({ error: 'no_keywords' }, 400)

    const cleanKeywords = keywords.trim().slice(0, 80)
    const maxPriceCap   = Math.min(Number(maxPrice)     || 100,  2000)
    const minMargin     = Math.min(Number(minMarginPct) || 20,   90)

    // 4. Buscar en Wallapop (con fallback a IA si está bloqueado)
    let wallapopItems = await searchWallapop(cleanKeywords, maxPriceCap)
    let source: 'wallapop' | 'ai_estimate' = 'wallapop'

    if (!wallapopItems.length) {
      // Wallapop bloqueado (IP cloud) → generar listings con Claude
      wallapopItems = await generateAiListings(cleanKeywords, maxPriceCap)
      source = 'ai_estimate'
    }

    if (!wallapopItems.length) {
      return json({ opportunities: [], totalFound: 0, filteredCount: 0, source })
    }

    // 5. Claude estima precio de reventa y filtra por margen
    const toAnalyze = wallapopItems.slice(0, 8)
    const opportunities = await analyzeOpportunities(toAnalyze, minMargin)

    return json({
      opportunities,
      totalFound: wallapopItems.length,
      filteredCount: opportunities.length,
      source,
    })

  } catch (e) {
    console.error('radar-scan error:', e)
    return json({ error: 'internal_error' }, 500)
  }
})

// ─── Wallapop search ─────────────────────────────────────────────────────────

interface WallapopItem {
  title: string
  price: number
  description?: string
}

async function searchWallapop(keywords: string, maxPrice: number): Promise<WallapopItem[]> {
  try {
    const url = new URL('https://api.wallapop.com/api/v3/search')
    url.searchParams.set('keywords', keywords)
    url.searchParams.set('max_sale_price', String(maxPrice))
    url.searchParams.set('latitude', '40.4168')
    url.searchParams.set('longitude', '-3.7038')
    url.searchParams.set('distance', '200000')
    url.searchParams.set('order_by', 'price_low_to_high')

    const res = await fetch(url.toString(), {
      headers: {
        'User-Agent': 'Mozilla/5.0 (iPhone; CPU iPhone OS 17_2 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.2 Mobile/15E148 Safari/604.1',
        'Accept': 'application/json, text/plain, */*',
        'Accept-Language': 'es-ES,es;q=0.9',
        'Accept-Encoding': 'gzip, deflate, br',
        'Origin': 'https://es.wallapop.com',
        'Referer': 'https://es.wallapop.com/',
        'sec-fetch-dest': 'empty',
        'sec-fetch-mode': 'cors',
        'sec-fetch-site': 'same-site',
        'DeviceOS': '1',
        'appVersion': '65101',
      },
      signal: AbortSignal.timeout(8000),
    })
    if (!res.ok) return []

    const data = await res.json()
    const items: Array<Record<string, unknown>> = data?.search_objects ?? []

    return items
      .filter((i) => Number(i.price) > 0 && Number(i.price) <= maxPrice)
      .map((i) => ({
        title:       String(i.title ?? '').slice(0, 80),
        price:       Number(i.price),
        description: String(i.description ?? '').slice(0, 200),
      }))
  } catch {
    return []
  }
}

// ─── Claude — genera listings cuando Wallapop está bloqueado ──────────────────

async function generateAiListings(keywords: string, maxPrice: number): Promise<WallapopItem[]> {
  const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 700,
      messages: [{
        role: 'user',
        content: `Eres experto en el mercado de segunda mano español. Basándote en tu conocimiento del mercado actual, genera una lista de 7 artículos realistas que se encuentran habitualmente en Wallapop buscando "${keywords}" con precio máximo ${maxPrice}€.

Los precios deben ser variados y realistas para el mercado de segunda mano español (distintos estados y condiciones, distintos precios dentro del rango).

Responde SOLO con este JSON (sin texto extra ni markdown):
[
  {"title": "título del artículo", "price": precio_en_euros, "description": "estado/detalles breves"},
  ...
]`,
      }],
    }),
    signal: AbortSignal.timeout(12000),
  })

  if (!claudeRes.ok) return []

  try {
    const { content } = await claudeRes.json()
    const text = (content[0].text as string).trim()
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    const items: Array<{ title: string; price: number; description?: string }> = JSON.parse(clean)
    return items
      .filter(i => Number(i.price) > 0 && Number(i.price) <= maxPrice)
      .map(i => ({
        title:       String(i.title).slice(0, 80),
        price:       Number(i.price),
        description: String(i.description || '').slice(0, 200),
      }))
  } catch {
    return []
  }
}

// ─── Claude — analiza artículos y estima margen ───────────────────────────────

interface Opportunity {
  title: string
  buyPrice: number
  estimatedResell: number
  estimatedMargin: number
  bestPlatform: string
  reasoning: string
}

async function analyzeOpportunities(
  items: WallapopItem[],
  minMarginPct: number,
): Promise<Opportunity[]> {
  const itemsList = items.map((it, i) =>
    `${i + 1}. "${it.title}" — precio actual: ${it.price}€${it.description ? ` (${it.description})` : ''}`
  ).join('\n')

  const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
      'anthropic-version': '2023-06-01',
    },
    body: JSON.stringify({
      model: 'claude-haiku-4-5-20251001',
      max_tokens: 1200,
      messages: [{
        role: 'user',
        content: `Eres experto en reventa en mercados de segunda mano españoles (Wallapop, Vinted, eBay).

Analiza estos artículos y para cada uno estima cuánto se podría revender en otra plataforma:

${itemsList}

Para cada artículo responde con un JSON de esta forma exacta (array):
[
  {
    "index": 1,
    "estimatedResell": precio_de_reventa_estimado_en_euros,
    "bestPlatform": "wallapop" o "vinted" o "ebay" o "milanuncios",
    "reasoning": "razón breve en español máx 80 caracteres"
  },
  ...
]

IMPORTANTE: Si un artículo no tiene margen de reventa realista, pon estimatedResell igual al precio de compra o menor.
Responde SOLO con el JSON, sin texto extra ni markdown.`,
      }],
    }),
    signal: AbortSignal.timeout(15000),
  })

  if (!claudeRes.ok) return []

  try {
    const { content } = await claudeRes.json()
    const text = (content[0].text as string).trim()
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    const estimates: Array<{
      index: number
      estimatedResell: number
      bestPlatform: string
      reasoning: string
    }> = JSON.parse(clean)

    const results: Opportunity[] = []
    for (const est of estimates) {
      const item = items[est.index - 1]
      if (!item) continue

      const margin = ((est.estimatedResell - item.price) / est.estimatedResell) * 100
      if (margin >= minMarginPct) {
        results.push({
          title:           item.title,
          buyPrice:        item.price,
          estimatedResell: est.estimatedResell,
          estimatedMargin: Math.round(margin),
          bestPlatform:    est.bestPlatform,
          reasoning:       est.reasoning,
        })
      }
    }

    return results.sort((a, b) => b.estimatedMargin - a.estimatedMargin)
  } catch {
    return []
  }
}
