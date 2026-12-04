import { useState, useRef, useCallback, useEffect } from 'react'
import { useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { supabase } from '../lib/supabase'
import { PLATFORMS } from '../lib/platforms'
import Calculadora from '../components/Calculadora'
import { toast } from '../components/Toast'
import type { Category, PlatformId } from '../types'

const LOW_CREDITS_THRESHOLD = 4

const CATEGORIES: Category[] = ['ropa', 'electronica', 'hogar', 'juguetes', 'deporte', 'libros', 'otro']

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-semibold text-muted mb-1.5 uppercase tracking-wide">{label}</label>
      {children}
      {error && <p className="text-xs text-errDeep mt-1">{error}</p>}
    </div>
  )
}

function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50 transition-colors shadow-card ${className}`}
    />
  )
}

export default function Escanear() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { addItem, profile } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)

  const [photo, setPhoto]       = useState<string | null>(null)
  const [name, setName]         = useState('')
  const [category, setCategory] = useState<Category>('otro')
  const [buyPrice, setBuyPrice] = useState('')
  const [sellPrice, setSellPrice] = useState('')
  const [platform, setPlatform] = useState<PlatformId>('wallapop')
  const [shipping, setShipping] = useState('0')

  // Pre-rellenar desde el Radar de chollos (query params)
  useEffect(() => {
    const n  = searchParams.get('name')
    const bp = searchParams.get('buyPrice')
    const sp = searchParams.get('sellEst')
    const pl = searchParams.get('platform')
    if (n)  setName(n)
    if (bp) setBuyPrice(bp)
    if (sp) setSellPrice(sp)
    if (pl && ['wallapop','vinted','ebay','milanuncios','depop','facebook'].includes(pl))
      setPlatform(pl as PlatformId)
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])
  const [notes, setNotes]       = useState('')
  const [errors, setErrors]     = useState<Record<string, string>>({})
  const [saving, setSaving]     = useState(false)
  const [analyzing, setAnalyzing] = useState(false)

  const buy  = parseFloat(buyPrice)  || 0
  const sell = parseFloat(sellPrice) || 0
  const ship = parseFloat(shipping)  || 0

  const handlePhoto = useCallback((file: File) => {
    // 3 MB máx antes de base64 (base64 infla un 33%, dejando margen de cuota localStorage)
    if (file.size > 3 * 1024 * 1024) {
      setErrors(e => ({ ...e, photo: t('errores.fotoGrande') }))
      return
    }
    const reader = new FileReader()
    reader.onload = e => setPhoto(e.target?.result as string)
    reader.readAsDataURL(file)
    setErrors(e => { const n = { ...e }; delete n.photo; return n })
  }, [t])

  function validate() {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t('errores.obligatorio')
    if (!buyPrice || buy <= 0) e.buyPrice = t('errores.numeroPositivo')
    if (!sellPrice || sell <= 0) e.sellPrice = t('errores.numeroPositivo')
    if (ship < 0) e.shipping = t('errores.minCero')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  async function analyzeWithAI() {
    if (!photo) return
    setAnalyzing(true)
    setErrors(e => { const n = { ...e }; delete n.ai; return n })
    try {
      const { data, error } = await supabase.functions.invoke('analyze-item', {
        body: { photoBase64: photo },
      })
      if (error || data?.error) {
        if (data?.error === 'no_credits') {
          setErrors(e => ({ ...e, ai: 'no_credits' }))
        } else if (data?.error === 'photo_too_large') {
          setErrors(e => ({ ...e, ai: 'La foto es demasiado grande. Usa una imagen más pequeña.' }))
        } else {
          setErrors(e => ({ ...e, ai: 'No se pudo analizar la imagen. Inténtalo de nuevo.' }))
        }
        return
      }
      if (data.name)         setName(data.name)
      if (data.category)     setCategory(data.category as Category)
      if (data.sellPriceEst) setSellPrice(String(data.sellPriceEst))
      if (data.platform)     setPlatform(data.platform as PlatformId)
      if (data.notes)        setNotes(data.notes)
    } catch {
      setErrors(e => ({ ...e, ai: 'Error de conexión. Inténtalo de nuevo.' }))
    } finally {
      setAnalyzing(false)
    }
  }

  async function handleSave() {
    if (!validate()) return
    setSaving(true)
    try {
      await addItem({
        name: name.trim(),
        category,
        photoBase64: photo,
        buyPrice: buy,
        sellPriceEst: sell,
        platform,
        shippingEst: ship,
        notes: notes.trim() || undefined,
        status: 'available',
      })
      toast.success('Artículo guardado')
      navigate('/articulos')
    } catch (err) {
      const msg = err instanceof Error && err.message === 'slot_limit'
        ? 'slot_limit'
        : 'Error al guardar. Inténtalo de nuevo.'
      setErrors(e => ({ ...e, save: msg }))
      setSaving(false)
    }
  }

  return (
    <div className="flex flex-col pb-4 overflow-y-auto">
      <div className="p-4 pt-6">
        {/* Cabecera */}
        <div className="flex items-center gap-3 mb-6">
          <button
            onClick={() => navigate(-1)}
            className="w-9 h-9 rounded-full bg-white border border-line flex items-center justify-center text-muted no-select shadow-card"
          >
            ←
          </button>
          <div>
            <h1 className="text-lg font-bold text-ink">{t('escanear.titulo')}</h1>
            <p className="text-xs text-muted">{t('escanear.subtitulo')}</p>
          </div>
        </div>

        <div className="flex flex-col gap-4">
          {/* Foto */}
          <Field label={t('item.foto')} error={errors.photo}>
            <div
              className="border-2 border-dashed border-line rounded-2xl overflow-hidden aspect-video flex items-center justify-center cursor-pointer hover:border-deep/30 transition-colors bg-white shadow-card"
              onClick={() => fileRef.current?.click()}
            >
              {photo ? (
                <img src={photo} alt="preview" className="w-full h-full object-contain" />
              ) : (
                <div className="text-center p-6">
                  <div className="w-14 h-14 rounded-full bg-salvia flex items-center justify-center mx-auto mb-3">
                    <CameraIcon />
                  </div>
                  <p className="text-sm font-medium text-ink mb-1">{t('escanear.hacerFoto')}</p>
                  <p className="text-xs text-muted">{t('escanear.subirImagen')}</p>
                </div>
              )}
            </div>
            <input
              ref={fileRef}
              type="file"
              accept="image/*"
              capture="environment"
              className="hidden"
              onChange={e => { const f = e.target.files?.[0]; if (f) handlePhoto(f) }}
            />
          </Field>

          {/* Aviso de créditos bajos (plan Free, < 5 créditos restantes) */}
          {profile.plan === 'free' && profile.aiCredits > 0 && profile.aiCredits <= LOW_CREDITS_THRESHOLD && (
            <div className="bg-warn/20 border border-warn rounded-xl px-4 py-3 text-xs text-ink">
              Te quedan <strong>{profile.aiCredits}</strong> análisis con IA.
              Registra una venta para obtener +15 créditos.
            </div>
          )}

          {/* Botón IA — aparece solo cuando hay foto */}
          {photo && (
            <div className="flex flex-col gap-1">
              <button
                type="button"
                onClick={analyzeWithAI}
                disabled={analyzing || (profile.plan === 'free' && profile.aiCredits <= 0)}
                className="w-full flex items-center justify-center gap-2 py-3.5 rounded-xl text-sm font-semibold transition-colors no-select bg-deep text-white active:bg-deep/80 disabled:opacity-60"
              >
                {analyzing ? (
                  <>
                    <span className="w-4 h-4 border-2 border-white/40 border-t-white rounded-full animate-spin" />
                    Analizando...
                  </>
                ) : profile.plan === 'free' && profile.aiCredits <= 0 ? (
                  <>Sin créditos de IA</>
                ) : (
                  <>✦ Analizar con IA</>
                )}
              </button>
              {errors.ai === 'no_credits' ? (
                <div className="bg-err rounded-xl px-4 py-3 flex flex-col gap-2">
                  <p className="text-xs text-errDeep font-medium">
                    Has usado todos tus créditos de IA.
                  </p>
                  <p className="text-xs text-errDeep">
                    Registra una venta para obtener +15 créditos, o mejora a Pro para IA ilimitada.
                  </p>
                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => navigate('/articulos?filter=sold')}
                      className="flex-1 text-xs font-semibold py-2 rounded-lg bg-ink text-white no-select"
                    >
                      Ver artículos vendidos
                    </button>
                    <button
                      type="button"
                      onClick={() => navigate('/planes')}
                      className="flex-1 text-xs font-semibold py-2 rounded-lg bg-deep text-white no-select"
                    >
                      Mejorar a Pro
                    </button>
                  </div>
                </div>
              ) : errors.ai ? (
                <p className="text-xs text-errDeep px-1">{errors.ai}</p>
              ) : null}
            </div>
          )}

          {/* Nombre */}
          <Field label={t('item.nombre')} error={errors.name}>
            <Input
              placeholder="Zapatillas Nike Air Max..."
              maxLength={120}
              value={name}
              onChange={e => setName(e.target.value)}
            />
          </Field>

          {/* Categoría */}
          <Field label={t('item.categoria')}>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as Category)}
              className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50 shadow-card"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c}>{t(`categorias.${c}`)}</option>
              ))}
            </select>
          </Field>

          {/* Precios */}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('item.precioCompra')} error={errors.buyPrice}>
              <Input
                type="number" inputMode="decimal" min="0" step="0.01"
                placeholder="5.00"
                value={buyPrice}
                onChange={e => setBuyPrice(e.target.value)}
              />
            </Field>
            <Field label={t('item.precioVentaEst')} error={errors.sellPrice}>
              <Input
                type="number" inputMode="decimal" min="0" step="0.01"
                placeholder="25.00"
                value={sellPrice}
                onChange={e => setSellPrice(e.target.value)}
              />
            </Field>
          </div>

          {/* Plataforma y envío */}
          <Field label={t('item.plataforma')}>
            <select
              value={platform}
              onChange={e => setPlatform(e.target.value as PlatformId)}
              className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50 shadow-card"
            >
              {PLATFORMS.map(p => (
                <option key={p.id} value={p.id}>{p.nameEs}</option>
              ))}
            </select>
          </Field>

          <Field label={t('item.envioEst')} error={errors.shipping}>
            <Input
              type="number" inputMode="decimal" min="0" step="0.01"
              placeholder="0"
              value={shipping}
              onChange={e => setShipping(e.target.value)}
            />
          </Field>

          {/* Calculadora en tiempo real */}
          {(buy > 0 || sell > 0) && (
            <Calculadora buyPrice={buy} sellPrice={sell} platform={platform} shipping={ship} />
          )}

          {/* Notas */}
          <Field label={t('item.notas')}>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              maxLength={500}
              placeholder="Talla M, sin caja original..."
              className="w-full bg-white border border-line rounded-xl px-4 py-3 text-sm text-ink placeholder-muted outline-none focus:border-deep/50 resize-none shadow-card"
            />
          </Field>

          {errors.save === 'slot_limit' ? (
            <div className="bg-err rounded-xl px-4 py-3 flex flex-col gap-2">
              <p className="text-sm text-errDeep font-medium">
                Has alcanzado el límite de 5 artículos activos del plan Free.
              </p>
              <p className="text-xs text-errDeep">
                Vende uno de los artículos actuales o mejora a Pro para artículos ilimitados.
              </p>
              <button
                type="button"
                onClick={() => navigate('/planes')}
                className="text-xs font-semibold py-2 rounded-lg bg-deep text-white no-select"
              >
                Mejorar a Pro
              </button>
            </div>
          ) : errors.save ? (
            <p className="bg-err text-errDeep text-sm rounded-xl px-4 py-3">{errors.save}</p>
          ) : null}

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-ink text-white font-semibold py-3.5 rounded-xl disabled:opacity-50 transition-colors no-select"
          >
            {t('item.guardar')}
          </button>
        </div>
      </div>
    </div>
  )
}

function CameraIcon() {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" className="w-7 h-7 text-deep">
      <path d="M23 19a2 2 0 0 1-2 2H3a2 2 0 0 1-2-2V8a2 2 0 0 1 2-2h4l2-3h6l2 3h4a2 2 0 0 1 2 2z" />
      <circle cx="12" cy="13" r="4" />
    </svg>
  )
}
