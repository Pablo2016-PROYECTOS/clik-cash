// ClikCash — Edge Function: analyze-item
// Recibe una foto en base64, llama a Claude API y devuelve sugerencias de producto.
// Si el usuario es Free, verifica y descuenta 1 crédito de IA.
// Desplegada en Supabase Edge Functions (runtime Deno).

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
  // CORS preflight
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  try {
    // 1. Verificar autenticación
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'no_auth' }, 401)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: auth } } },
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'no_auth' }, 401)

    // 2. Leer perfil — plan y créditos
    const { data: profile } = await supabase
      .from('profiles')
      .select('plan, ai_credits')
      .eq('id', user.id)
      .single()

    const plan     = profile?.plan      ?? 'free'
    const credits  = profile?.ai_credits ?? 0

    // 3. Verificar créditos si plan Free
    if (plan === 'free') {
      if (credits <= 0) {
        return json({ error: 'no_credits' }, 402)
      }
    }

    // 4. Leer foto del body
    const { photoBase64 } = await req.json()
    if (!photoBase64 || typeof photoBase64 !== 'string') return json({ error: 'no_photo' }, 400)
    // Límite servidor: 3 MB foto → ~4 MB base64 → permitimos hasta 6 M chars
    if (photoBase64.length > 6_000_000) return json({ error: 'photo_too_large' }, 400)

    const mediaType = (photoBase64.match(/^data:(image\/\w+);base64,/) ?? [])[1] ?? 'image/jpeg'
    const base64Data = photoBase64.replace(/^data:image\/\w+;base64,/, '')

    // 5. Llamar a Claude API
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
      return json({ error: 'api_error' }, 500)
    }

    const { content } = await claudeRes.json()
    const text = content[0].text.trim()

    // Limpiar posibles bloques markdown ```json ... ```
    const clean = text.replace(/^```json\s*/i, '').replace(/\s*```$/, '')
    const result = JSON.parse(clean)

    // 6. Decrementar 1 crédito si plan Free (después de éxito, no antes)
    if (plan === 'free') {
      await supabase
        .from('profiles')
        .update({ ai_credits: credits - 1 })
        .eq('id', user.id)
    }

    return json(result)

  } catch (e) {
    console.error('Edge Function error:', e)
    return json({ error: 'internal_error' }, 500)
  }
})
