// ClikCash — Edge Function: generate-listing
// Solo para usuarios Pro/Business.
// Recibe: { name, category, notes, sellPrice, platform }
// Claude genera textos optimizados para Wallapop, Vinted, eBay y Milanuncios.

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

    // 3. Leer datos del artículo
    const { name, category, notes, sellPrice } = await req.json()
    if (!name || typeof name !== 'string') return json({ error: 'no_name' }, 400)

    const cleanName  = String(name).trim().slice(0, 120)
    const cleanCat   = String(category ?? 'otro')
    const cleanNotes = notes ? String(notes).trim().slice(0, 300) : ''
    const price      = Number(sellPrice) || 0

    // 4. Llamar a Claude para generar los 4 anuncios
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
          content: `Eres experto en ventas de segunda mano en España. Escribe anuncios optimizados para vender este artículo:

Artículo: ${cleanName}
Categoría: ${cleanCat}
Precio: ${price > 0 ? `${price}€` : 'a negociar'}
${cleanNotes ? `Notas: ${cleanNotes}` : ''}

Reglas por plataforma:
- Wallapop: título máx 60 caracteres, descripción casual y directa máx 400 caracteres
- Vinted: título máx 60 caracteres, descripción breve + lista de hashtags relevantes (8-12 tags)
- eBay: título máx 80 caracteres con keywords de búsqueda, descripción más técnica y detallada máx 500 caracteres
- Milanuncios: título máx 80 caracteres, descripción con precio negociable si aplica, tono cercano máx 400 caracteres

Responde SOLO con este JSON (sin texto extra, sin markdown):
{
  "wallapop": {
    "title": "...",
    "description": "..."
  },
  "vinted": {
    "title": "...",
    "description": "...",
    "hashtags": ["tag1", "tag2", "..."]
  },
  "ebay": {
    "title": "...",
    "description": "..."
  },
  "milanuncios": {
    "title": "...",
    "description": "..."
  }
}`,
        }],
      }),
      signal: AbortSignal.timeout(15000),
    })

    if (!claudeRes.ok) {
      console.error('Claude error:', await claudeRes.text())
      return json({ error: 'api_error' }, 500)
    }

    const { content } = await claudeRes.json()
    const text = (content[0].text as string).trim()
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    const result = JSON.parse(clean)

    return json(result)

  } catch (e) {
    console.error('generate-listing error:', e)
    return json({ error: 'internal_error' }, 500)
  }
})
