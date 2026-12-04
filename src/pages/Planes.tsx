import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { useStore } from '../store/useStore'
import { supabase } from '../lib/supabase'

const PLANS = [
  {
    id: 'free' as const,
    name: 'Free',
    price: '0 €',
    period: '',
    bg: 'bg-white border-line',
    features: [
      'Artículos ilimitados',
      '7 créditos de análisis con IA (+15 al pagar comisión)',
      '6 plataformas de reventa',
      'Calculadora de beneficio en tiempo real',
      'Panel de métricas y gráficos',
      'Exportar JSON',
      '1ª venta sin comisión',
      '8% del beneficio neto a partir de la 2ª venta',
    ],
  },
  {
    id: 'pro' as const,
    name: 'Pro',
    price: '7,99 €',
    period: '/mes',
    bg: 'bg-salvia border-deep/20',
    popular: true,
    features: [
      'Todo lo del plan Free',
      'Sin comisión de venta (ahorra el 8%)',
      'Escáner de precios de mercado en tiempo real',
      'Generador de anuncios con IA por plataforma',
      'Exportar CSV',
      'Soporte prioritario',
    ],
  },
  {
    id: 'business' as const,
    name: 'Business',
    price: '19,99 €',
    period: '/mes',
    bg: 'bg-melocoton border-deep/20',
    features: [
      'Todo lo del plan Pro',
      'Radar de chollos: alertas de oportunidades',
      'Informe semanal de tendencias IA',
      'Analíticas avanzadas',
      'Soporte VIP',
    ],
  },
]

export default function Planes() {
  const { profile } = useStore()
  const navigate = useNavigate()
  const [upgrading, setUpgrading] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)

  async function handleUpgrade(plan: 'pro' | 'business') {
    setUpgrading(plan)
    setError(null)
    try {
      const { data, error: fnErr } = await supabase.functions.invoke('create-checkout', {
        body: { plan },
      })
      if (fnErr || data?.error) {
        const msg = data?.error === 'stripe_not_configured'
          ? 'Los pagos estarán disponibles muy pronto. ¡Vuelve en breve!'
          : 'Error al iniciar el pago. Inténtalo de nuevo.'
        setError(msg)
        return
      }
      if (data?.url) window.location.href = data.url
    } catch {
      setError('Error de conexión. Inténtalo de nuevo.')
    } finally {
      setUpgrading(null)
    }
  }

  return (
    <div className="p-4 pt-6 pb-10 flex flex-col gap-5">
      {/* Cabecera */}
      <div className="flex items-center gap-3">
        <button
          onClick={() => navigate(-1)}
          className="w-8 h-8 flex items-center justify-center rounded-full bg-white border border-line shadow-card text-muted no-select"
          aria-label="Volver"
        >
          ←
        </button>
        <h1 className="text-xl font-bold text-ink">Planes</h1>
      </div>

      <p className="text-sm text-muted -mt-2">
        ClikCash es gratis para siempre. Gana dinero vendiendo y nosotros ganamos contigo.
      </p>

      {error && (
        <div className="bg-err text-errDeep text-sm rounded-xl px-4 py-3">{error}</div>
      )}

      {PLANS.map(plan => {
        const isCurrent  = profile.plan === plan.id
        const isLoading  = upgrading === plan.id
        const canUpgrade = plan.id !== 'free' && !isCurrent

        return (
          <div
            key={plan.id}
            className={`rounded-2xl border p-5 ${plan.bg} ${isCurrent ? 'ring-2 ring-deep/30' : ''}`}
          >
            {/* Nombre + precio */}
            <div className="flex items-start justify-between mb-3">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="font-archivo font-bold text-ink text-lg">{plan.name}</h2>
                  {'popular' in plan && plan.popular && (
                    <span className="text-xs bg-deep text-white px-2 py-0.5 rounded-full font-medium">
                      Popular
                    </span>
                  )}
                </div>
                <div className="flex items-baseline gap-1 mt-0.5">
                  <span className="text-2xl font-bold text-ink">{plan.price}</span>
                  {plan.period && <span className="text-sm text-muted">{plan.period}</span>}
                </div>
              </div>
              {isCurrent && (
                <span className="text-xs bg-white/80 border border-line text-deep px-2.5 py-1 rounded-full font-medium flex-shrink-0 mt-1">
                  Plan actual
                </span>
              )}
            </div>

            {/* Características */}
            <ul className="space-y-1.5 mb-4">
              {plan.features.map(f => (
                <li key={f} className="flex items-start gap-2 text-sm text-ink">
                  <span className="text-deep font-bold mt-0.5">✓</span>
                  {f}
                </li>
              ))}
            </ul>

            {/* CTA */}
            {canUpgrade && (
              <button
                onClick={() => handleUpgrade(plan.id)}
                disabled={isLoading}
                className="w-full bg-ink text-white font-archivo font-semibold py-3 rounded-xl text-sm disabled:opacity-60 no-select"
              >
                {isLoading ? 'Redirigiendo a pago...' : `Mejorar a ${plan.name} →`}
              </button>
            )}
            {isCurrent && plan.id !== 'free' && (
              <p className="text-xs text-center text-muted">
                Para gestionar tu suscripción escríbenos a soporte@clikcash.com
              </p>
            )}
          </div>
        )
      })}
    </div>
  )
}
