// ClikCash — Edge Function: analyze-item
// Recibe una foto en base64, llama a Claude API y devuelve sugerencias de producto.
// Desplegada en Supabase Edge Functions (runtime Deno).

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const CORS = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
}

function json(data: unknown) {
  return new Response(JSON.stringify(data), {
    headers: { ...CORS, 'Content-Type': 'application/json' },
  })
}

Deno.serve(async (req) => {
  // CORS preflight
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    // 1. Verificar autenticación
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'no_auth' })

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: auth } } },
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'no_auth' })

    // 2. Verificar plan Pro/Business
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan')
      .eq('id', user.id)
      .single()

    if (!profile) return json({ error: 'profile_not_found' })
    if (profile.plan === 'free') return json({ error: 'plan_required' })

    // 3. Leer foto del body
    const { photoBase64 } = await req.json()
    if (!photoBase64 || typeof photoBase64 !== 'string') return json({ error: 'no_photo' })
    // Límite servidor: 3 MB foto → ~4 MB base64 → permitimos hasta 6 M chars
    if (photoBase64.length > 6_000_000) return json({ error: 'photo_too_large' })

    const mediaType = (photoBase64.match(/^data:(image\/\w+);base64,/) ?? [])[1] ?? 'image/jpeg'
    const base64Data = photoBase64.replace(/^data:image\/\w+;base64,/, '')

    // 4. Llamar a Claude API
    const claudeRes = await fetch('https://api.anthropic.com/v1/messages', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-api-key': Deno.env.get('ANTHROPIC_API_KEY')!,
        'anthropic-version': '2023-06-01',
      },
      body: JSON.stringify({
        model: 'claude-haiku-4-5-20251001',
        max_tokens: 512,
        messages: [{
          role: 'user',
          content: [
            {
              type: 'image',
              source: { type: 'base64', media_type: mediaType, data: base64Data },
            },
            {
              type: 'text',
              text: `Eres experto en mercados de segunda mano españoles (Wallapop, Vinted, eBay, Milanuncios, Depop, Facebook Marketplace).

Analiza la foto y responde SOLO con este JSON (sin texto adicional, sin markdown):
{
  "name": "nombre del artículo en español, máx 80 caracteres",
  "category": "exactamente una de: ropa, electronica, hogar, juguetes, deporte, libros, otro",
  "sellPriceEst": precio_en_euros_como_numero_sin_simbolo,
  "platform": "exactamente uno de: wallapop, vinted, ebay, milanuncios, depop, facebook",
  "notes": "estado y características breves en español, máx 100 caracteres"
}`,
            },
          ],
        }],
      }),
    })

    if (!claudeRes.ok) {
      console.error('Claude API error:', await claudeRes.text())
      return json({ error: 'api_error' })
    }

    const { content } = await claudeRes.json()
    const text = content[0].text.trim()

    // Limpiar posibles bloques markdown ```json ... ```
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    const result = JSON.parse(clean)

    return json(result)

  } catch (e) {
    console.error('Edge Function error:', e)
    return json({ error: 'internal_error' })
  }
})
