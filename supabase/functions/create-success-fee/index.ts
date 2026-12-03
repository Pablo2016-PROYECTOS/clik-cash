// ClikCash — Edge Function: create-success-fee
// Crea un pago de Stripe por la comisión del 8% del beneficio neto.
// Se invoca cuando un usuario Free intenta marcar su 4ª+ venta rentable.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const FEE_RATE = 0.08  // 8% del beneficio neto
const MIN_FEE  = 0.50  // Mínimo 0,50€ para cubrir costes Stripe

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
    // 1. Autenticación — requiere JWT del usuario
    const authHeader = req.headers.get('Authorization')
    if (!authHeader) return json({ error: 'unauthorized' }, 401)

    const supabase = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_ANON_KEY')!,
      { global: { headers: { Authorization: authHeader } } },
    )

    const { data: { user }, error: authErr } = await supabase.auth.getUser()
    if (authErr || !user) return json({ error: 'unauthorized' }, 401)

    // 2. Leer datos de la venta
    const { item_id, sell_price_real, shipping_real, platform, net_profit } = await req.json()

    if (!item_id || !net_profit || net_profit <= 0) {
      return json({ error: 'invalid_params' }, 400)
    }

    // 3. Verificar que el artículo pertenece al usuario y no está vendido aún
    const { data: item, error: itemErr } = await supabase
      .from('items')
      .select('id, name, status')
      .eq('id', item_id)
      .eq('user_id', user.id)
      .single()

    if (itemErr || !item) return json({ error: 'item_not_found' }, 404)
    if (item.status === 'sold')  return json({ error: 'already_sold' }, 400)

    // 4. Calcular comisión
    const feeAmount = Math.max(MIN_FEE, Math.round(net_profit * FEE_RATE * 100) / 100)

    // 5. Crear Stripe Checkout one-time payment
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (!stripeKey) return json({ error: 'stripe_not_configured' }, 500)

    const appUrl = Deno.env.get('APP_URL') ?? 'https://clik-cash.vercel.app'

    const params = new URLSearchParams()
    params.set('mode', 'payment')
    params.set('line_items[0][price_data][currency]', 'eur')
    params.set('line_items[0][price_data][product_data][name]',
      `ClikCash — Comisión de venta: ${item.name}`)
    params.set('line_items[0][price_data][product_data][description]',
      `8% del beneficio neto de ${net_profit.toFixed(2)} €`)
    params.set('line_items[0][price_data][unit_amount]', String(Math.round(feeAmount * 100)))
    params.set('line_items[0][quantity]', '1')

    // Metadatos para el webhook (guardan la venta completa)
    params.set('metadata[type]',            'success_fee')
    params.set('metadata[user_id]',         user.id)
    params.set('metadata[item_id]',         item_id)
    params.set('metadata[sell_price_real]', String(sell_price_real ?? 0))
    params.set('metadata[shipping_real]',   String(shipping_real   ?? 0))
    params.set('metadata[platform]',        String(platform ?? ''))
    params.set('metadata[fee_amount]',      String(feeAmount))

    params.set('success_url', `${appUrl}/item/${item_id}?fee_paid=1`)
    params.set('cancel_url',  `${appUrl}/item/${item_id}`)

    if (user.email) params.set('customer_email', user.email)

    const stripeRes = await fetch('https://api.stripe.com/v1/checkout/sessions', {
      method: 'POST',
      headers: {
        'Authorization':  `Bearer ${stripeKey}`,
        'Content-Type':   'application/x-www-form-urlencoded',
      },
      body: params.toString(),
    })

    const session = await stripeRes.json()

    if (!session.url) {
      console.error('Stripe error:', session)
      return json({ error: 'stripe_error' }, 500)
    }

    return json({ url: session.url, fee_amount: feeAmount })

  } catch (e) {
    console.error('create-success-fee error:', e)
    return json({ error: 'internal_error' }, 500)
  }
})
