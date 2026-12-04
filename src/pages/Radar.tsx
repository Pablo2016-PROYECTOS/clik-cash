import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../lib/supabase'
import { useStore } from '../store/useStore'
import { toast } from '../components/Toast'

interface Opportunity {
  title: string
  buyPrice: number
  estimatedResell: number
  estimatedMargin: number
  bestPlatform: string
  reasoning: string
}

interface RadarResult {
  opportunities: Opportunity[]
  totalFound: number
  filteredCount: number
  source?: 'wallapop' | 'ai_estimate'
}

const PLATFORM_COLORS: Record<string, string> = {
  wallapop:   '#13C1AC',
  vinted:     '#09B1BA',
  ebay:       '#E53238',
  milanuncios:'#FF6600',
  depop:      '#FF0066',
  facebook:   '#1877F2',
}

export default function Radar() {
  const navigate  = useNavigate()
  const { profile } = useStore()

  const [keywords, setKeywords]       = useState('')
  const [maxPrice, setMaxPrice]       = useState('50')
  const [minMargin, setMinMargin]     = useState('25')
  const [loading, setLoading]         = useState(false)
  const [result, setResult]           = useState<RadarResult | null>(null)
  const [searched, setSearched]       = useState(false)

  // Redirigir si no es Business
  if (profile.plan !== 'business') {
    return (
      <div className="flex flex-col min-h-[80vh] items-center justify-center p-6 gap-5 text-center">
        <div className="w-16 h-16 rounded-full bg-melocoton flex items-center justify-center text-3xl">
          🔭
        </div>
        <div>
          <h1 className="text-xl font-bold text-ink mb-2">Radar de chollos</h1>
          <p className="text-sm text-muted max-w-xs">
            Encuentra artículos para revender con margen en Wallapop en tiempo real.
            Disponible en el plan Business.
          </p>
        </div>
        <button
          onClick={() => navigate('/planes')}
          className="bg-ink text-white font-semibold px-6 py-3.5 rounded-xl no-select"
        >
          Ver planes →
        </button>
        <button
          onClick={() => navigate(-1)}
          className="text-muted text-sm no-select"
        >
          Volver
        </button>
      </div>
    )
  }

  async function handleScan() {
    if (!keywords.trim()) return
    setLoading(true)
    setResult(null)
    setSearched(true)
    try {
      const { data, error } = await supabase.functions.invoke('radar-scan', {
        body: {
          keywords:     keywords.trim(),
          maxPrice:     parseFloat(maxPrice) || 50,
          minMarginPct: parseFloat(minMargin) || 25,
        },
      })
      if (error || data?.error) {
        toast.error('Error al escanear. Inténtalo de nuevo.')
        setResult(null)
      } else {
        setResult(data as RadarResult)
        if ((data as RadarResult).opportunities.length === 0) {
          toast.info('No se encontraron chollos con ese margen. Prueba a bajar el margen mínimo.')
        }
      }
    } catch {
      toast.error('Error de conexión.')
      setResult(null)
    } finally {
      setLoading(false)
    }
  }

  function handleAddItem(op: Opportunity) {
    // Navegar a Escanear con datos pre-rellenos via query params
    const params = new URLSearchParams({
      name:     op.title,
      buyPrice: String(op.buyPrice),
      sellEst:  String(op.estimatedResell),
      platform: op.bestPlatform,
    })
    navigate(`/escanear?${params.toString()}`)
  }

  return (
    <div className="flex flex-col pb-6">
      {/* Cabecera */}
      <div className="p-4 pt-6">
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full bg-white border border-line flex items-center justify-center text-muted no-select shadow-card"
          >
            ←
          </button>
          <div className="flex-1">
            <div className="flex items-center gap-2">
              <h1 className="text-lg font-bold text-ink">Radar de chollos</h1>
              <span className="text-xs bg-melocoton text-ink font-semibold px-2 py-0.5 rounded-full">Business</span>
            </div>
            <p className="text-xs text-muted">Encuentra artículos para revender con margen</p>
          </div>
        </div>

        {/* Formulario de búsqueda */}
        <div className="bg-white rounded-2xl border border-line shadow-card p-4 flex flex-col gap-3 mb-4">
          <div>
            <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
              ¿Qué buscas?
            </label>
            <input
              type="text"
              placeholder="Nike Air Force, PS4, iPhone 13..."
              maxLength={80}
              value={keywords}
              onChange={e => setKeywords(e.target.value)}
              onKeyDown={e => e.key === 'Enter' && handleScan()}
              className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50"
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
                Precio máximo (€)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                placeholder="50"
                value={maxPrice}
                onChange={e => setMaxPrice(e.target.value)}
                className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">
                Margen mínimo (%)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="1"
                max="90"
                placeholder="25"
                value={minMargin}
                onChange={e => setMinMargin(e.target.value)}
                className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50"
              />
            </div>
          </div>

          <button
            onClick={handleScan}
            disabled={loading || !keywords.trim()}
            className="w-full flex items-center justify-center gap-2 bg-ink text-white font-semibold py-3.5 rounded-xl no-select disabled:opacity-50"
          >
            {loading ? (
              <>
                <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                Escaneando Wallapop...
              </>
            ) : (
              <>🔭 Buscar chollos</>
            )}
          </button>
        </div>

        {/* Resultados */}
        {loading && (
          <div className="flex flex-col items-center py-10 gap-3">
            <span className="w-10 h-10 border-2 border-line border-t-deep rounded-full animate-spin" />
            <p className="text-sm text-muted">Buscando en Wallapop y estimando márgenes...</p>
          </div>
        )}

        {!loading && searched && result && (
          <div className="flex flex-col gap-3">
            {/* Aviso fuente IA */}
            {result.source === 'ai_estimate' && (
              <div className="bg-melocoton/40 border border-melocoton rounded-xl px-4 py-2.5 text-xs text-ink flex items-center gap-2">
                <span className="text-base">✦</span>
                <span>Estimación basada en conocimiento de mercado IA — datos en tiempo real próximamente</span>
              </div>
            )}

            {/* Stats */}
            <div className="flex items-center justify-between px-1">
              <p className="text-xs text-muted">
                {result.totalFound} artículos encontrados · {result.filteredCount} con margen ≥{minMargin}%
              </p>
              {result.filteredCount > 0 && (
                <span className="text-xs bg-salvia text-deep font-semibold px-2 py-0.5 rounded-full">
                  {result.filteredCount} chollos
                </span>
              )}
            </div>

            {result.opportunities.length === 0 ? (
              <div className="bg-white rounded-2xl border border-line shadow-card p-6 text-center">
                <p className="text-2xl mb-2">🔍</p>
                <p className="text-sm font-medium text-ink mb-1">Sin chollos con ese margen</p>
                <p className="text-xs text-muted">
                  Prueba a bajar el margen mínimo o buscar otro artículo.
                </p>
              </div>
            ) : (
              result.opportunities.map((op, i) => (
                <div
                  key={i}
                  className="bg-white rounded-2xl border border-line shadow-card overflow-hidden"
                >
                  {/* Barra de margen */}
                  <div
                    className="h-1 bg-salvia"
                    style={{ width: `${Math.min(op.estimatedMargin, 100)}%` }}
                  />

                  <div className="p-4">
                    <div className="flex items-start justify-between gap-2 mb-3">
                      <p className="text-sm font-semibold text-ink flex-1 leading-tight">{op.title}</p>
                      <span
                        className="text-xs font-bold px-2 py-1 rounded-full bg-salvia text-deep flex-shrink-0"
                      >
                        +{op.estimatedMargin}%
                      </span>
                    </div>

                    <div className="flex gap-3 mb-3">
                      <div className="flex-1 bg-paper rounded-xl p-2.5 text-center">
                        <p className="text-xs text-muted mb-0.5">Compra</p>
                        <p className="text-sm font-bold text-ink">{op.buyPrice}€</p>
                      </div>
                      <div className="flex items-center text-muted text-sm">→</div>
                      <div className="flex-1 bg-salvia rounded-xl p-2.5 text-center">
                        <p className="text-xs text-deep/60 mb-0.5">Reventa est.</p>
                        <p className="text-sm font-bold text-deep">{op.estimatedResell}€</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 mb-3">
                      <span
                        className="text-xs font-semibold px-2 py-0.5 rounded-full text-white"
                        style={{ backgroundColor: PLATFORM_COLORS[op.bestPlatform] ?? '#5C6660' }}
                      >
                        {op.bestPlatform}
                      </span>
                      <p className="text-xs text-muted flex-1">{op.reasoning}</p>
                    </div>

                    <button
                      onClick={() => handleAddItem(op)}
                      className="w-full bg-ink text-white font-semibold py-2.5 rounded-xl text-sm no-select"
                    >
                      Añadir a mis artículos →
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        {!loading && !searched && (
          <div className="text-center py-8">
            <p className="text-4xl mb-3">🔭</p>
            <p className="text-sm text-muted">
              Configura tu búsqueda y pulsa "Buscar chollos"
            </p>
          </div>
        )}
      </div>
    </div>
  )
}
