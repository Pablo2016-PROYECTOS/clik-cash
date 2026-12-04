// ClikCash — Edge Function: stripe-webhook
// Recibe eventos de Stripe y actualiza el plan del usuario en Supabase.
// Secrets necesarios: STRIPE_WEBHOOK_SECRET, SUPABASE_SERVICE_ROLE_KEY

import { createClient } from 'https://esm.sh/@supabase/supabase-js@2'

// Comparación de cadenas en tiempo constante (previene timing attacks)
function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false
  let result = 0
  for (let i = 0; i < a.length; i++) result |= a.charCodeAt(i) ^ b.charCodeAt(i)
  return result === 0
}

async function verifyStripeSignature(payload: string, sigHeader: string, secret: string): Promise<boolean> {
  const parts: Record<string, string> = {}
  for (const item of sigHeader.split(',')) {
    const [k, v] = item.split('=')
    parts[k] = v
  }

  if (!parts.t || !parts.v1) return false

  // Protección anti-replay: rechazar webhooks de más de 5 minutos
  const tolerance = 300
  if (Math.abs(Math.floor(Date.now() / 1000) - parseInt(parts.t, 10)) > tolerance) return false

  const signed = `${parts.t}.${payload}`
  const key = await crypto.subtle.importKey(
    'raw',
    new TextEncoder().encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign'],
  )
  const sig = await crypto.subtle.sign('HMAC', key, new TextEncoder().encode(signed))
  const hex = Array.from(new Uint8Array(sig)).map(b => b.toString(16).padStart(2, '0')).join('')

  return safeEqual(hex, parts.v1)
}

Deno.serve(async (req) => {
  try {
    const webhookSecret = Deno.env.get('STRIPE_WEBHOOK_SECRET')
    if (!webhookSecret) {
      console.error('STRIPE_WEBHOOK_SECRET no configurado')
      return new Response('Not configured', { status: 500 })
    }

    const sigHeader = req.headers.get('stripe-signature')
    if (!sigHeader) return new Response('Missing signature', { status: 400 })

    const rawBody = await req.text()
    const valid = await verifyStripeSignature(rawBody, sigHeader, webhookSecret)
    if (!valid) return new Response('Invalid signature', { status: 400 })

    const event = JSON.parse(rawBody)

    const supabaseAdmin = createClient(
      Deno.env.get('SUPABASE_URL')!,
      Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!,
    )

    // Pago completado
    if (event.type === 'checkout.session.completed') {
      const session    = event.data.object
      const type       = session.metadata?.type       as string | undefined
      const userId     = session.metadata?.user_id    as string | undefined
      const customerId = session.customer              as string | undefined

      // ── Comisión de venta (Success Fee) ──────────────────────────────────
      if (type === 'success_fee') {
        const itemId        = session.metadata?.item_id        as string | undefined
        const sellPriceReal = parseFloat(session.metadata?.sell_price_real ?? '0')
        const shippingReal  = parseFloat(session.metadata?.shipping_real   ?? '0')
        const platform      = session.metadata?.platform        as string | undefined
        // Capa 4b: usar session.amount_total (importe real cobrado por Stripe)
        // en vez de metadata.fee_amount (que podría haber sido manipulado upstream)
        const actualFeeAmount = (session.amount_total ?? 0) / 100

        if (!itemId) {
          console.error('success_fee sin item_id')
          return new Response('Missing item_id', { status: 400 })
        }

        const { error } = await supabaseAdmin
          .from('items')
          .update({
            status:             'sold',
            sell_price_real:    sellPriceReal,
            shipping_real:      shippingReal,
            ...(platform ? { platform } : {}),
            sold_at:            new Date().toISOString(),
            success_fee_paid:   true,
            success_fee_amount: actualFeeAmount,
          })
          .eq('id', itemId)

        if (error) {
          console.error('Error guardando venta con fee:', error)
          return new Response('DB error', { status: 500 })
        }
        console.log(`Venta registrada con fee ${actualFeeAmount}€ para item ${itemId}`)

        // Sumar +15 créditos de IA al usuario como recompensa por el pago
        if (userId) {
          const { error: creditsError } = await supabaseAdmin.rpc('add_ai_credits', {
            p_user_id: userId,
            p_amount:  15,
          })
          if (creditsError) {
            // No bloqueante: la venta ya está registrada, solo registramos el error
            console.error('Error sumando créditos de IA:', creditsError)
          } else {
            console.log(`+15 créditos de IA sumados al usuario ${userId}`)
          }
        }

      // ── Upgrade de plan ───────────────────────────────────────────────────
      } else {
        const plan = session.metadata?.plan as string | undefined

        if (userId && (plan === 'pro' || plan === 'business')) {
          const { error } = await supabaseAdmin
            .from('profiles')
            .update({ plan, ...(customerId ? { stripe_customer_id: customerId } : {}) })
            .eq('id', userId)

          if (error) {
            console.error('Error actualizando plan:', error)
            return new Response('DB error', { status: 500 })
          }
          console.log(`Plan '${plan}' activado para usuario ${userId} (customer: ${customerId})`)
        }
      }
    }

    // Suscripción cancelada → revertir a free
    if (event.type === 'customer.subscription.deleted') {
      const sub        = event.data.object
      const customerId = sub.customer as string

      const { error } = await supabaseAdmin
        .from('profiles')
        .update({ plan: 'free' })
        .eq('stripe_customer_id', customerId)

      if (error) {
        console.error('Error revirtiendo plan:', error)
        return new Response('DB error', { status: 500 })
      }
      console.log(`Plan revertido a 'free' para Stripe customer ${customerId}`)
    }

    return new Response('ok', { status: 200 })

  } catch (e) {
    console.error('stripe-webhook error:', e)
    return new Response('Error', { status: 500 })
  }
})
