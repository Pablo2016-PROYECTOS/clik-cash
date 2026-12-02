import { useState } from 'react'
import { useParams, useNavigate } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { calcBenefit, formatCurrency, getPlatform, PLATFORMS } from '../lib/platforms'
import StatusBadge from '../components/StatusBadge'
import Calculadora from '../components/Calculadora'
import { toast } from '../components/Toast'
import type { PlatformId } from '../types'

export default function DetalleItem() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const { t } = useTranslation()
  const { items, editItem, removeItem, sellItem } = useStore()

  const item = items.find(i => i.id === id)
  const [showSellModal, setShowSellModal]       = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [sellPrice, setSellPrice]       = useState('')
  const [sellShipping, setSellShipping] = useState('')
  const [sellPlatform, setSellPlatform] = useState<PlatformId | ''>('')
  const [statusLoading, setStatusLoading] = useState(false)
  const [sellLoading, setSellLoading]     = useState(false)

  if (!item) {
    return (
      <div className="p-4 pt-6">
        <button onClick={() => navigate(-1)} className="text-muted text-xl mb-4">←</button>
        <p className="text-muted">{t('errores.generico')}</p>
      </div>
    )
  }

  const platform = getPlatform(item.platform)
  const price = item.status === 'sold' ? (item.sellPriceReal ?? item.sellPriceEst) : item.sellPriceEst
  const ship  = item.status === 'sold' ? (item.shippingReal  ?? item.shippingEst)  : item.shippingEst
  const { netProfit, margin } = calcBenefit(price, item.buyPrice, item.platform, ship)
  const profitable = netProfit >= 0

  async function handleDelete() {
    await removeItem(item!.id)
    toast.success('Artículo eliminado')
    navigate('/articulos')
  }

  async function handleSell() {
    const sp = parseFloat(sellPrice)
    const ss = parseFloat(sellShipping) || 0
    if (!sp || sp <= 0) return
    setSellLoading(true)
    await sellItem(item!.id, sp, ss, (sellPlatform as PlatformId) || item!.platform)
    setSellLoading(false)
    setShowSellModal(false)
    toast.success('¡Venta registrada!')
  }

  async function handleStatusChange(status: 'available' | 'reserved') {
    setStatusLoading(true)
    await editItem(item!.id, { status })
    setStatusLoading(false)
    toast.info(status === 'reserved' ? 'Marcado como publicado' : 'Marcado como guardado')
  }

  return (
    <div className="flex flex-col pb-6">
      {/* Cabecera */}
      <div className="flex items-center gap-3 p-4 pt-6">
        <button
          onClick={() => navigate(-1)}
          className="w-9 h-9 rounded-full bg-white border border-line flex items-center justify-center text-muted no-select shadow-card flex-shrink-0"
        >
          ←
        </button>
        <h1 className="text-lg font-bold text-ink flex-1 truncate">{item.name}</h1>
        <button
          onClick={() => setShowDeleteConfirm(true)}
          className="w-9 h-9 rounded-full bg-white border border-line flex items-center justify-center text-muted no-select shadow-card flex-shrink-0"
        >
          🗑
        </button>
      </div>

      {/* Foto */}
      {(item.photoUrl ?? item.photoBase64) && (
        <div className="mx-4 rounded-2xl overflow-hidden bg-paper max-h-64">
          <img src={item.photoUrl ?? item.photoBase64!} alt={item.name} className="w-full h-full object-contain" />
        </div>
      )}

      <div className="p-4 flex flex-col gap-4">
        {/* Estado + plataforma */}
        <div className="flex items-center gap-2 flex-wrap">
          <StatusBadge status={item.status} />
          <span className="text-sm font-medium" style={{ color: platform.color }}>{platform.nameEs}</span>
          <span className="text-xs text-muted">{t(`categorias.${item.category}`)}</span>
        </div>

        {/* Beneficio destacado */}
        <div className={`rounded-2xl p-5 ${profitable ? 'bg-salvia' : 'bg-err'}`}>
          <p className={`text-xs font-semibold uppercase tracking-wide mb-1 ${profitable ? 'text-deep/60' : 'text-errDeep/60'}`}>
            {t('item.beneficioNeto')}
          </p>
          <p className={`text-4xl font-bold ${profitable ? 'text-deep' : 'text-errDeep'}`}>
            {formatCurrency(netProfit)}
          </p>
          <p className={`text-sm mt-1 ${profitable ? 'text-deep/50' : 'text-errDeep/50'}`}>
            {margin.toFixed(1)}% {t('item.margen').toLowerCase()}
          </p>
        </div>

        {/* Desglose */}
        <Calculadora buyPrice={item.buyPrice} sellPrice={price} platform={item.platform} shipping={ship} />

        {/* Datos */}
        <div className="bg-white rounded-xl border border-line shadow-card divide-y divide-line">
          {[
            { label: t('item.precioCompra').replace(' (€)', ''),    value: formatCurrency(item.buyPrice) },
            { label: t('item.precioVentaEst').replace(' (€)', ''),  value: formatCurrency(item.sellPriceEst) },
            ...(item.sellPriceReal != null
              ? [{ label: t('item.precioVentaReal').replace(' (€)', ''), value: formatCurrency(item.sellPriceReal) }]
              : []),
            { label: t('item.añadido'),  value: new Date(item.createdAt).toLocaleDateString('es-ES') },
            ...(item.soldAt
              ? [{ label: t('item.vendidoEl'), value: new Date(item.soldAt).toLocaleDateString('es-ES') }]
              : []),
          ].map(row => (
            <div key={row.label} className="flex justify-between px-4 py-3 text-sm">
              <span className="text-muted">{row.label}</span>
              <span className="text-ink font-medium">{row.value}</span>
            </div>
          ))}
        </div>

        {item.notes && (
          <div className="bg-white rounded-xl border border-line shadow-card p-4">
            <p className="text-xs text-muted mb-1 font-semibold uppercase tracking-wide">{t('item.notas')}</p>
            <p className="text-sm text-ink">{item.notes}</p>
          </div>
        )}

        {/* Acciones */}
        <div className="flex flex-col gap-2">
          {item.status !== 'sold' && (
            <button
              onClick={() => setShowSellModal(true)}
              className="w-full bg-ink text-white font-semibold py-3.5 rounded-xl no-select"
            >
              {t('item.marcarVendido')}
            </button>
          )}
          {item.status === 'available' && (
            <button
              onClick={() => handleStatusChange('reserved')}
              disabled={statusLoading}
              className="w-full bg-white border border-line text-ink font-medium py-3 rounded-xl no-select shadow-card disabled:opacity-50"
            >
              {statusLoading ? 'Guardando...' : t('item.marcarPublicado')}
            </button>
          )}
          {item.status === 'reserved' && (
            <button
              onClick={() => handleStatusChange('available')}
              disabled={statusLoading}
              className="w-full bg-white border border-line text-ink font-medium py-3 rounded-xl no-select shadow-card disabled:opacity-50"
            >
              {statusLoading ? 'Guardando...' : t('item.marcarGuardado')}
            </button>
          )}
        </div>
      </div>

      {/* Bottom sheet vender */}
      {showSellModal && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-end z-50"
          onClick={() => setShowSellModal(false)}
        >
          <div
            className="bg-white w-full max-w-[480px] mx-auto rounded-t-3xl p-6"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-line rounded-full mx-auto mb-5" />
            <h2 className="text-lg font-bold text-ink mb-1">{t('venta.titulo')}</h2>
            <p className="text-sm text-muted mb-4">{t('venta.descripcion')}</p>
            <div className="flex flex-col gap-3">
              <div>
                <label className="text-xs text-muted mb-1.5 block font-semibold uppercase tracking-wide">
                  {t('item.precioVentaReal').replace(' (€)', '')}
                </label>
                <input
                  type="number" inputMode="decimal" min="0" step="0.01"
                  placeholder={String(item.sellPriceEst)}
                  value={sellPrice}
                  onChange={e => setSellPrice(e.target.value)}
                  className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50"
                />
              </div>
              <div>
                <label className="text-xs text-muted mb-1.5 block font-semibold uppercase tracking-wide">
                  {t('item.envioReal').replace(' (€)', '')}
                </label>
                <input
                  type="number" inputMode="decimal" min="0" step="0.01"
                  placeholder={String(item.shippingEst)}
                  value={sellShipping}
                  onChange={e => setSellShipping(e.target.value)}
                  className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50"
                />
              </div>
              <div>
                <label className="text-xs text-muted mb-1.5 block font-semibold uppercase tracking-wide">
                  {t('venta.plataformaUsada')}
                </label>
                <select
                  value={sellPlatform}
                  onChange={e => setSellPlatform(e.target.value as PlatformId)}
                  className="w-full bg-paper border border-line rounded-xl px-4 py-3 text-sm text-ink outline-none focus:border-deep/50"
                >
                  {PLATFORMS.map(p => (
                    <option key={p.id} value={p.id}>{p.nameEs}</option>
                  ))}
                </select>
              </div>
              <button
                onClick={handleSell}
                disabled={sellLoading}
                className="w-full bg-ink text-white font-semibold py-3.5 rounded-xl no-select mt-1 disabled:opacity-60"
              >
                {sellLoading ? 'Guardando...' : t('venta.confirmar')}
              </button>
              <button
                onClick={() => setShowSellModal(false)}
                className="w-full text-muted py-2 text-sm no-select"
              >
                {t('item.cancelar')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal eliminar */}
      {showDeleteConfirm && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowDeleteConfirm(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-sm border border-line shadow-modal"
            onClick={e => e.stopPropagation()}
          >
            <p className="text-ink font-medium mb-4">{t('item.confirmarEliminar')}</p>
            <div className="flex gap-3">
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="flex-1 bg-paper border border-line text-ink py-2.5 rounded-xl text-sm no-select"
              >
                {t('item.cancelar')}
              </button>
              <button
                onClick={handleDelete}
                className="flex-1 bg-errDeep text-white font-semibold py-2.5 rounded-xl text-sm no-select"
              >
                {t('item.eliminar')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
