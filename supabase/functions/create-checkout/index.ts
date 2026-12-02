// ClikCash — Edge Function: create-checkout
// Crea una sesión de Stripe Checkout y devuelve la URL de pago.
// Secrets necesarios: STRIPE_SECRET_KEY, STRIPE_PRICE_PRO, STRIPE_PRICE_BUSINESS, APP_URL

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
  if (req.method === 'OPTIONS') return new Response('ok', { headers: CORS })

  const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
  if (!stripeKey) return json({ error: 'stripe_not_configured' })

  try {
    // 1. Autenticación
    const auth = req.headers.get('Authorization')
    if (!auth) return json({ error: 'no_auth' })

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: auth } } },
    )

    const { data: { user } } = await supabase.auth.getUser()
    if (!user) return json({ error: 'no_auth' })

    // 2. Validar plan solicitado
    const { plan } = await req.json()
    if (plan !== 'pro' && plan !== 'business') return json({ error: 'invalid_plan' })

    const priceId = plan === 'pro'
      ? Deno.env.get('STRIPE_PRICE_PRO')
      : Deno.env.get('STRIPE_PRICE_BUSINESS')

    if (!priceId) return json({ error: 'stripe_not_configured' })

    // 3. Crear sesión de Stripe Checkout
    const appUrl = Deno.env.get('APP_URL') ?? 'https://clik-cash.vercel.app'
    const params = new URLSearchParams()
    params.set('mode', 'subscription')
    params.set('payment_method_types[]', 'card')
    params.set('line_items[0][price]', priceId)
    params.set('line_items[0][quantity]', '1')
    params.set('success_url', `${appUrl}/perfil?upgraded=1`)
    params.set('cancel_url', `${appUrl}/planes`)
    if (user.email) params.set('customer_email', user.email)
    params.set('metadata[user_id]', user.id)
    params.set('metadata[plan]', plan)
    // Traducción al español si Stripe lo soporta
    params.set('locale', 'es')

    const res = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${stripeKey}`,
        'Content-Type': 'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    })

    if (!res.ok) {
      console.error('Stripe error:', await res.text())
      return json({ error: 'stripe_error' })
    }

    const session = await res.json()
    return json({ url: session.url })

  } catch (e) {
    console.error('create-checkout error:', e)
    return json({ error: 'internal_error' })
  }
})
