// ClikCash — Edge Function: create-success-fee
// Crea un pago de Stripe por la comisión del 8% del beneficio neto.
// Se invoca cuando un usuario Free intenta marcar su 2ª+ venta rentable.
//
// Protecciones anti-fraude:
//   1. El net_profit NO viene del cliente: se recalcula aquí con datos de la DB.
//   2. Floor al 75% de sellPriceEst: el usuario no puede reportar precio muy por debajo de su estimado.
//   3. Fee mínimo = max(0.50€, buyPrice × 3%): coste mínimo de servicio.
//   4. El webhook usa session.amount_total para guardar el importe real cobrado.

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

const FEE_RATE    = 0.08  // 8% del beneficio neto
const MIN_FEE     = 0.50  // Mínimo absoluto para cubrir costes Stripe
const BUY_MIN_PCT = 0.03  // 3% del precio de compra como mínimo por uso del servicio
const FLOOR_FACTOR = 0.75 // El precio reportado no puede bajar más del 25% del estimado

// Tasas de comisión por plataforma (igual que src/lib/platforms.ts)
const PLATFORM_RATES: Record<string, number> = {
  wallapop:    0.07,
  vinted:      0.05,
  ebay:        0.10,
  milanuncios: 0,
  depop:       0.10,
  facebook:    0,
}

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

    // 2. Leer datos de la venta desde el cliente
    //    NOTA: net_profit NO se recibe del cliente; se calcula server-side.
    const { item_id, sell_price_real, shipping_real, platform } = await req.json()

    if (!item_id || !sell_price_real || Number(sell_price_real) <= 0) {
      return json({ error: 'invalid_params' }, 400)
    }

    const sellPriceReported = Number(sell_price_real)
    const shippingReported  = Number(shipping_real)  || 0

    // 3. Verificar que el artículo pertenece al usuario y obtener datos para recalcular
    const { data: item, error: itemErr } = await supabase
      .from('items')
      .select('id, name, status, buy_price, sell_price_est, shipping_est, platform')
      .eq('id', item_id)
      .eq('user_id', user.id)
      .single()

    if (itemErr || !item) return json({ error: 'item_not_found' }, 404)
    if (item.status === 'sold') return json({ error: 'already_sold' }, 400)

    // 4. Capa 2 — Floor: precio efectivo nunca por debajo del 75% del estimado original
    const effectiveSellPrice = Math.max(
      sellPriceReported,
      Number(item.sell_price_est) * FLOOR_FACTOR,
    )

    // 5. Capa 1 — Recalcular net_profit server-side
    const usedPlatform  = String(platform || item.platform)
    const platformRate  = PLATFORM_RATES[usedPlatform] ?? 0
    const platformFee   = effectiveSellPrice * platformRate
    const usedShipping  = shippingReported > 0 ? shippingReported : Number(item.shipping_est)
    const netProfit     = effectiveSellPrice - Number(item.buy_price) - platformFee - usedShipping

    // 6. Capa 3 — Fee mínimo basado en precio de compra (coste mínimo de servicio)
    const buyMinFee = Math.max(MIN_FEE, Number(item.buy_price) * BUY_MIN_PCT)
    const feeAmount = Math.max(buyMinFee, Math.round(Math.max(0, netProfit) * FEE_RATE * 100) / 100)

    // 7. Crear Stripe Checkout one-time payment
    const stripeKey = Deno.env.get('STRIPE_SECRET_KEY')
    if (!stripeKey) return json({ error: 'stripe_not_configured' }, 500)

    const appUrl = Deno.env.get('APP_URL') ?? 'https://clik-cash.vercel.app'

    const params = new URLSearchParams()
    params.set('mode', 'payment')
    params.set('line_items[0][price_data][currency]', 'eur')
    params.set('line_items[0][price_data][product_data][name]',
      `ClikCash — Comisión de venta: ${item.name}`)
    params.set('line_items[0][price_data][product_data][description]',
      `8% del beneficio neto (${feeAmount.toFixed(2)} €)`)
    params.set('line_items[0][price_data][unit_amount]', String(Math.round(feeAmount * 100)))
    params.set('line_items[0][quantity]', '1')

    // Metadatos para el webhook (guardan la venta completa)
    // sell_price_real: precio que reportó el usuario (no el efectivo con floor)
    params.set('metadata[type]',            'success_fee')
    params.set('metadata[user_id]',         user.id)
    params.set('metadata[item_id]',         item_id)
    params.set('metadata[sell_price_real]', String(sellPriceReported))
    params.set('metadata[shipping_real]',   String(shippingReported))
    params.set('metadata[platform]',        String(platform ?? ''))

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
