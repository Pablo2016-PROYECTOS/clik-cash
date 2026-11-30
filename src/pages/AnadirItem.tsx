import { useState, useRef, useCallback } from 'react'
import { useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { PLATFORMS } from '../lib/platforms'
import Calculadora from '../components/Calculadora'
import type { Category, PlatformId } from '../types'

const CATEGORIES: Category[] = ['ropa', 'electronica', 'hogar', 'juguetes', 'deporte', 'libros', 'otro']

function Field({ label, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <div>
      <label className="block text-xs font-medium text-carbon-300 mb-1">{label}</label>
      {children}
      {error && <p className="text-xs text-loss mt-1">{error}</p>}
    </div>
  )
}

function Input({ className = '', ...props }: React.InputHTMLAttributes<HTMLInputElement>) {
  return (
    <input
      {...props}
      className={`w-full bg-carbon-800 border border-carbon-600 rounded-xl px-4 py-2.5 text-sm text-white placeholder-carbon-500 outline-none focus:border-gold-500 transition-colors ${className}`}
    />
  )
}

export default function AnadirItem() {
  const { t } = useTranslation()
  const navigate = useNavigate()
  const { addItem } = useStore()
  const fileRef = useRef<HTMLInputElement>(null)

  const [photo, setPhoto]           = useState<string | null>(null)
  const [name, setName]             = useState('')
  const [category, setCategory]     = useState<Category>('otro')
  const [buyPrice, setBuyPrice]     = useState('')
  const [sellPrice, setSellPrice]   = useState('')
  const [platform, setPlatform]     = useState<PlatformId>('wallapop')
  const [shipping, setShipping]     = useState('0')
  const [notes, setNotes]           = useState('')
  const [errors, setErrors]         = useState<Record<string, string>>({})
  const [saving, setSaving]         = useState(false)

  const buy  = parseFloat(buyPrice)  || 0
  const sell = parseFloat(sellPrice) || 0
  const ship = parseFloat(shipping)  || 0

  const handlePhoto = useCallback((file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setErrors(e => ({ ...e, photo: t('errors.photoTooLarge') }))
      return
    }
    const reader = new FileReader()
    reader.onload = e => setPhoto(e.target?.result as string)
    reader.readAsDataURL(file)
    setErrors(e => { const n = { ...e }; delete n.photo; return n })
  }, [t])

  function validate() {
    const e: Record<string, string> = {}
    if (!name.trim()) e.name = t('errors.required')
    if (!buyPrice || buy <= 0) e.buyPrice = t('errors.positiveNumber')
    if (!sellPrice || sell <= 0) e.sellPrice = t('errors.positiveNumber')
    if (ship < 0) e.shipping = t('errors.minZero')
    setErrors(e)
    return Object.keys(e).length === 0
  }

  function handleSave() {
    if (!validate()) return
    setSaving(true)
    addItem({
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
    navigate('/inventario')
  }

  return (
    <div className="flex flex-col pb-24 overflow-y-auto">
      <div className="p-4 pt-6">
        <div className="flex items-center gap-3 mb-6">
          <button onClick={() => navigate(-1)} className="text-carbon-400 text-xl">←</button>
          <h1 className="text-lg font-bold text-white">{t('nav.add')}</h1>
        </div>

        <div className="flex flex-col gap-4">
          {/* Foto */}
          <Field label={t('item.photo')} error={errors.photo}>
            <div
              className="border-2 border-dashed border-carbon-600 rounded-xl overflow-hidden aspect-video flex items-center justify-center cursor-pointer hover:border-gold-500/50 transition-colors bg-carbon-800"
              onClick={() => fileRef.current?.click()}
            >
              {photo
                ? <img src={photo} alt="preview" className="w-full h-full object-contain" />
                : <div className="text-center text-carbon-400 p-4">
                    <p className="text-3xl mb-2">📷</p>
                    <p className="text-sm">{t('item.takePhoto')} / {t('item.uploadPhoto')}</p>
                  </div>
              }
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

          {/* Nombre */}
          <Field label={t('item.name')} error={errors.name}>
            <Input placeholder="Zapatillas Nike Air Max..." value={name} onChange={e => setName(e.target.value)} />
          </Field>

          {/* Categoría */}
          <Field label={t('item.category')}>
            <select
              value={category}
              onChange={e => setCategory(e.target.value as Category)}
              className="w-full bg-carbon-800 border border-carbon-600 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-gold-500"
            >
              {CATEGORIES.map(c => (
                <option key={c} value={c}>{t(`categories.${c}`)}</option>
              ))}
            </select>
          </Field>

          {/* Precios */}
          <div className="grid grid-cols-2 gap-3">
            <Field label={t('item.buyPrice')} error={errors.buyPrice}>
              <Input type="number" inputMode="decimal" min="0" step="0.01" placeholder="5.00" value={buyPrice} onChange={e => setBuyPrice(e.target.value)} />
            </Field>
            <Field label={t('item.sellPriceEst')} error={errors.sellPrice}>
              <Input type="number" inputMode="decimal" min="0" step="0.01" placeholder="25.00" value={sellPrice} onChange={e => setSellPrice(e.target.value)} />
            </Field>
          </div>

          {/* Plataforma y envío */}
          <Field label={t('item.platform')}>
            <select
              value={platform}
              onChange={e => setPlatform(e.target.value as PlatformId)}
              className="w-full bg-carbon-800 border border-carbon-600 rounded-xl px-4 py-2.5 text-sm text-white outline-none focus:border-gold-500"
            >
              {PLATFORMS.map(p => (
                <option key={p.id} value={p.id}>{p.nameEs}</option>
              ))}
            </select>
          </Field>

          <Field label={t('item.shippingEst')} error={errors.shipping}>
            <Input type="number" inputMode="decimal" min="0" step="0.01" placeholder="0" value={shipping} onChange={e => setShipping(e.target.value)} />
          </Field>

          {/* Calculadora en tiempo real */}
          {(buy > 0 || sell > 0) && (
            <Calculadora buyPrice={buy} sellPrice={sell} platform={platform} shipping={ship} />
          )}

          {/* Notas */}
          <Field label={t('item.notes')}>
            <textarea
              value={notes}
              onChange={e => setNotes(e.target.value)}
              rows={2}
              placeholder="Talla M, sin caja original..."
              className="w-full bg-carbon-800 border border-carbon-600 rounded-xl px-4 py-2.5 text-sm text-white placeholder-carbon-500 outline-none focus:border-gold-500 resize-none"
            />
          </Field>

          <button
            onClick={handleSave}
            disabled={saving}
            className="w-full bg-gold-500 text-carbon-900 font-semibold py-3 rounded-xl hover:bg-gold-400 disabled:opacity-50 transition-colors no-select"
          >
            {t('item.save')}
          </button>
        </div>
      </div>
    </div>
  )
}
