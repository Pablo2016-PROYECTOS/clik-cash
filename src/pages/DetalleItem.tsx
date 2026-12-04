import { useState, useEffect } from 'react'
import { useParams, useNavigate, useSearchParams } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { supabase } from '../lib/supabase'
import { calcBenefit, formatCurrency, getPlatform, PLATFORMS } from '../lib/platforms'
import StatusBadge from '../components/StatusBadge'
import Calculadora from '../components/Calculadora'
import { toast } from '../components/Toast'
import type { PlatformId, MarketScanResult, ListingResult } from '../types'

const FREE_SALE_LIMIT     = 1    // ventas gratis antes de cobrar comisión
const FEE_RATE            = 0.08 // 8% del beneficio neto
const LOW_PRICE_THRESHOLD = 0.70 // aviso si precio reportado < 70% del estimado original

export default function DetalleItem() {
  const { id } = useParams<{ id: string }>()
  const navigate = useNavigate()
  const [searchParams] = useSearchParams()
  const { t } = useTranslation()
  const { items, editItem, removeItem, sellItem, loadAll, profile } = useStore()

  const item = items.find(i => i.id === id)
  const [showSellModal, setShowSellModal]         = useState(false)
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false)
  const [showFeeModal, setShowFeeModal]           = useState(false)
  const [sellPrice, setSellPrice]       = useState('')
  const [sellShipping, setSellShipping] = useState('')
  const [sellPlatform, setSellPlatform] = useState<PlatformId | ''>('')
  const [statusLoading, setStatusLoading]   = useState(false)
  const [sellLoading, setSellLoading]       = useState(false)
  const [feeLoading, setFeeLoading]         = useState(false)
  const [showMarketModal, setShowMarketModal]     = useState(false)
  const [marketLoading, setMarketLoading]         = useState(false)
  const [marketData, setMarketData]               = useState<MarketScanResult | null>(null)
  const [showListingModal, setShowListingModal]   = useState(false)
  const [listingLoading, setListingLoading]       = useState(false)
  const [listingData, setListingData]             = useState<ListingResult | null>(null)
  const [listingTab, setListingTab]               = useState<'wallapop' | 'vinted' | 'ebay' | 'milanuncios'>('wallapop')
  const [copiedField, setCopiedField]             = useState<string | null>(null)
  // Datos pendientes de guardar hasta que el fee sea pagado
  const [pendingSell, setPendingSell] = useState<{
    price: number; shipping: number; platform: PlatformId; netProfit: number; feeAmount: number
  } | null>(null)
  const [showLowPriceWarning, setShowLowPriceWarning] = useState(false)

  // Tras volver de Stripe con ?fee_paid=1, recargar artículos
  useEffect(() => {
    if (searchParams.get('fee_paid') === '1') {
      loadAll().then(() => toast.success('¡Venta registrada! Comisión pagada.'))
    }
  }, [searchParams, loadAll])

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

  async function handleMarketScan() {
    setMarketLoading(true)
    setMarketData(null)
    setShowMarketModal(true)
    try {
      const { data, error } = await supabase.functions.invoke('market-scan', {
        body: { query: item!.name },
      })
      if (error || data?.error) {
        setMarketData(null)
      } else {
        setMarketData(data as MarketScanResult)
      }
    } catch {
      setMarketData(null)
    } finally {
      setMarketLoading(false)
    }
  }

  async function handleGenerateListing() {
    setListingLoading(true)
    setListingData(null)
    setListingTab('wallapop')
    setShowListingModal(true)
    try {
      const { data, error } = await supabase.functions.invoke('generate-listing', {
        body: {
          name:      item!.name,
          category:  item!.category,
          notes:     item!.notes,
          sellPrice: item!.sellPriceEst,
        },
      })
      if (error || data?.error) {
        setListingData(null)
      } else {
        setListingData(data as ListingResult)
      }
    } catch {
      setListingData(null)
    } finally {
      setListingLoading(false)
    }
  }

  function copyToClipboard(text: string, field: string) {
    navigator.clipboard.writeText(text).then(() => {
      setCopiedField(field)
      setTimeout(() => setCopiedField(null), 2000)
    })
  }

  async function handleDelete() {
    await removeItem(item!.id)
    toast.success('Artículo eliminado')
    navigate('/articulos')
  }

  // Lógica de venta sin verificación de precio (llamada tras confirmar precio bajo)
  async function executeSell(sp: number, ss: number, plt: PlatformId) {
    const { netProfit } = calcBenefit(sp, item!.buyPrice, plt, ss)

    // Comprobar si el usuario Free ha agotado sus ventas gratuitas
    const freeSalesUsed = items.filter(i => i.status === 'sold' && !i.successFeePaid).length
    const requiresFee   = profile.plan === 'free' && freeSalesUsed >= FREE_SALE_LIMIT && netProfit > 0

    if (requiresFee) {
      const feeAmount = Math.max(0.50, Math.round(netProfit * FEE_RATE * 100) / 100)
      setPendingSell({ price: sp, shipping: ss, platform: plt, netProfit, feeAmount })
      setShowSellModal(false)
      setShowFeeModal(true)
      return
    }

    setSellLoading(true)
    await sellItem(item!.id, sp, ss, plt)
    setSellLoading(false)
    setShowSellModal(false)
    toast.success('¡Venta registrada!')
  }

  async function handleSell() {
    const sp  = parseFloat(sellPrice)
    const ss  = parseFloat(sellShipping) || 0
    const plt = (sellPlatform as PlatformId) || item!.platform
    if (!sp || sp <= 0) return

    // Aviso si el precio reportado es muy inferior al estimado original
    if (sp < item!.sellPriceEst * LOW_PRICE_THRESHOLD) {
      setShowLowPriceWarning(true)
      return
    }

    await executeSell(sp, ss, plt)
  }

  async function handlePayFee() {
    if (!pendingSell) return
    setFeeLoading(true)
    try {
      const { data, error } = await supabase.functions.invoke('create-success-fee', {
        body: {
          item_id:         item!.id,
          sell_price_real: pendingSell.price,
          shipping_real:   pendingSell.shipping,
          platform:        pendingSell.platform,
          net_profit:      pendingSell.netProfit,
        },
      })
      if (error || data?.error || !data?.url) {
        toast.error('Error al iniciar el pago. Inténtalo de nuevo.')
        setFeeLoading(false)
        return
      }
      window.location.href = data.url
    } catch {
      toast.error('Error de conexión.')
      setFeeLoading(false)
    }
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
          {/* Escáner de mercado — solo Pro/Business */}
          {profile.plan !== 'free' ? (
            <button
              onClick={handleMarketScan}
              disabled={marketLoading}
              className="w-full flex items-center justify-center gap-2 bg-melocoton border border-line text-ink font-semibold py-3.5 rounded-xl no-select shadow-card disabled:opacity-60"
            >
              {marketLoading ? (
                <>
                  <span className="w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
                  Buscando precios...
                </>
              ) : (
                <>📊 Ver precio de mercado</>
              )}
            </button>
          ) : (
            <button
              onClick={() => navigate('/planes')}
              className="w-full flex items-center justify-center gap-2 bg-paper border border-line text-muted font-medium py-3.5 rounded-xl no-select text-sm"
            >
              🔒 Ver precio de mercado — solo Pro
            </button>
          )}

          {/* Generador de anuncios — solo Pro/Business */}
          {profile.plan !== 'free' ? (
            <button
              onClick={handleGenerateListing}
              disabled={listingLoading}
              className="w-full flex items-center justify-center gap-2 bg-white border border-line text-ink font-semibold py-3.5 rounded-xl no-select shadow-card disabled:opacity-60"
            >
              {listingLoading ? (
                <>
                  <span className="w-4 h-4 border-2 border-ink/30 border-t-ink rounded-full animate-spin" />
                  Generando anuncio...
                </>
              ) : (
                <>✍ Crear anuncio</>
              )}
            </button>
          ) : (
            <button
              onClick={() => navigate('/planes')}
              className="w-full flex items-center justify-center gap-2 bg-paper border border-line text-muted font-medium py-3.5 rounded-xl no-select text-sm"
            >
              🔒 Crear anuncio — solo Pro
            </button>
          )}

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
            className="bg-white w-full max-w-[480px] mx-auto rounded-t-3xl px-6 pt-6 pb-20"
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

      {/* Modal success fee */}
      {showFeeModal && pendingSell && (
        <div className="fixed inset-0 bg-ink/50 flex items-end z-50">
          <div className="bg-white w-full max-w-[480px] mx-auto rounded-t-3xl px-6 pt-6 pb-20">
            <div className="w-10 h-1 bg-line rounded-full mx-auto mb-5" />
            {/* Cabecera */}
            <div className="text-center mb-5">
              <div className="w-14 h-14 rounded-full bg-salvia flex items-center justify-center mx-auto mb-3 text-2xl">
                🎉
              </div>
              <h2 className="text-lg font-bold text-ink">¡Enhorabuena!</h2>
              <p className="text-sm text-muted mt-1">
                Ganaste <span className="font-bold text-deep">{formatCurrency(pendingSell.netProfit)}</span> con esta venta
              </p>
            </div>

            {/* Desglose fee */}
            <div className="bg-paper rounded-2xl p-4 mb-5 space-y-2">
              <div className="flex justify-between text-sm">
                <span className="text-muted">Tu beneficio neto</span>
                <span className="font-semibold text-deep">{formatCurrency(pendingSell.netProfit)}</span>
              </div>
              <div className="flex justify-between text-sm">
                <span className="text-muted">Comisión ClikCash (8%)</span>
                <span className="font-semibold text-ink">{formatCurrency(pendingSell.feeAmount)}</span>
              </div>
              <div className="border-t border-line pt-2 flex justify-between text-sm">
                <span className="text-muted">Lo que te llevas</span>
                <span className="font-bold text-ink">{formatCurrency(pendingSell.netProfit - pendingSell.feeAmount)}</span>
              </div>
            </div>

            <p className="text-xs text-muted text-center mb-4">
              Has usado tu venta gratuita. A partir de ahora, ClikCash cobra un 8% del beneficio neto por cada venta rentable. Pasa a Pro para eliminar esta comisión.
            </p>

            <div className="flex flex-col gap-2">
              <button
                onClick={handlePayFee}
                disabled={feeLoading}
                className="w-full bg-deep text-white font-semibold py-3.5 rounded-xl no-select disabled:opacity-60"
              >
                {feeLoading ? 'Redirigiendo...' : `Pagar ${formatCurrency(pendingSell.feeAmount)} y confirmar venta`}
              </button>
              <button
                onClick={() => navigate('/planes')}
                className="w-full bg-white border border-line text-ink font-medium py-3 rounded-xl no-select text-sm"
              >
                Mejorar a Pro — sin comisiones
              </button>
              <button
                onClick={() => { setShowFeeModal(false); setPendingSell(null) }}
                className="w-full text-muted py-2 text-sm no-select"
              >
                Cancelar
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Modal generador de anuncios */}
      {showListingModal && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-end z-50"
          onClick={() => setShowListingModal(false)}
        >
          <div
            className="bg-white w-full max-w-[480px] mx-auto rounded-t-3xl px-6 pt-6 pb-20 max-h-[90vh] flex flex-col"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-line rounded-full mx-auto mb-5 flex-shrink-0" />
            <div className="flex items-center gap-2 mb-1 flex-shrink-0">
              <span className="text-lg">✍</span>
              <h2 className="text-lg font-bold text-ink">Crear anuncio</h2>
            </div>
            <p className="text-xs text-muted mb-4 truncate flex-shrink-0">"{item.name}"</p>

            {listingLoading ? (
              <div className="flex flex-col items-center py-8 gap-3">
                <span className="w-8 h-8 border-2 border-line border-t-deep rounded-full animate-spin" />
                <p className="text-sm text-muted">Generando anuncios con IA...</p>
              </div>
            ) : !listingData ? (
              <div className="bg-err rounded-xl px-4 py-3 text-sm text-errDeep text-center">
                No se pudo generar el anuncio. Inténtalo de nuevo.
              </div>
            ) : (
              <div className="flex flex-col flex-1 overflow-hidden">
                {/* Tabs de plataforma */}
                <div className="flex gap-1 mb-4 bg-paper rounded-xl p-1 flex-shrink-0">
                  {(['wallapop', 'vinted', 'ebay', 'milanuncios'] as const).map(tab => (
                    <button
                      key={tab}
                      onClick={() => setListingTab(tab)}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold transition-colors no-select capitalize ${
                        listingTab === tab
                          ? 'bg-white text-ink shadow-card'
                          : 'text-muted'
                      }`}
                    >
                      {tab}
                    </button>
                  ))}
                </div>

                {/* Contenido del tab activo */}
                <div className="flex-1 overflow-y-auto flex flex-col gap-3">
                  {/* Título */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-semibold text-muted uppercase tracking-wide">Título</span>
                      <button
                        onClick={() => copyToClipboard(listingData[listingTab].title, `${listingTab}-title`)}
                        className="text-xs text-deep font-medium no-select"
                      >
                        {copiedField === `${listingTab}-title` ? '✓ Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <div className="bg-paper rounded-xl p-3 text-sm text-ink font-medium">
                      {listingData[listingTab].title}
                    </div>
                    <p className="text-xs text-muted mt-1 text-right">
                      {listingData[listingTab].title.length} caracteres
                    </p>
                  </div>

                  {/* Descripción */}
                  <div>
                    <div className="flex justify-between items-center mb-1.5">
                      <span className="text-xs font-semibold text-muted uppercase tracking-wide">Descripción</span>
                      <button
                        onClick={() => copyToClipboard(listingData[listingTab].description, `${listingTab}-desc`)}
                        className="text-xs text-deep font-medium no-select"
                      >
                        {copiedField === `${listingTab}-desc` ? '✓ Copiado' : 'Copiar'}
                      </button>
                    </div>
                    <div className="bg-paper rounded-xl p-3 text-sm text-ink whitespace-pre-wrap">
                      {listingData[listingTab].description}
                    </div>
                  </div>

                  {/* Hashtags (solo Vinted) */}
                  {listingTab === 'vinted' && listingData.vinted.hashtags.length > 0 && (
                    <div>
                      <div className="flex justify-between items-center mb-1.5">
                        <span className="text-xs font-semibold text-muted uppercase tracking-wide">Hashtags</span>
                        <button
                          onClick={() => copyToClipboard(listingData.vinted.hashtags.map(h => `#${h.replace(/^#/, '')}`).join(' '), 'vinted-tags')}
                          className="text-xs text-deep font-medium no-select"
                        >
                          {copiedField === 'vinted-tags' ? '✓ Copiado' : 'Copiar'}
                        </button>
                      </div>
                      <div className="flex flex-wrap gap-1.5">
                        {listingData.vinted.hashtags.map(tag => (
                          <span key={tag} className="text-xs bg-salvia text-deep px-2 py-1 rounded-full font-medium">
                            #{tag.replace(/^#/, '')}
                          </span>
                        ))}
                      </div>
                    </div>
                  )}

                  {/* Botón copiar todo */}
                  <button
                    onClick={() => {
                      const tab = listingData[listingTab]
                      const tags = listingTab === 'vinted' ? '\n\n' + listingData.vinted.hashtags.map(h => `#${h.replace(/^#/, '')}`).join(' ') : ''
                      copyToClipboard(`${tab.title}\n\n${tab.description}${tags}`, `${listingTab}-all`)
                    }}
                    className="w-full bg-deep text-white font-semibold py-3 rounded-xl no-select text-sm"
                  >
                    {copiedField === `${listingTab}-all` ? '✓ ¡Copiado todo!' : 'Copiar título + descripción'}
                  </button>
                </div>
              </div>
            )}

            <button
              onClick={() => setShowListingModal(false)}
              className="w-full text-muted py-3 text-sm no-select mt-2 flex-shrink-0"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Modal escáner de mercado */}
      {showMarketModal && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-end z-50"
          onClick={() => setShowMarketModal(false)}
        >
          <div
            className="bg-white w-full max-w-[480px] mx-auto rounded-t-3xl px-6 pt-6 pb-20 max-h-[85vh] overflow-y-auto"
            onClick={e => e.stopPropagation()}
          >
            <div className="w-10 h-1 bg-line rounded-full mx-auto mb-5" />
            <div className="flex items-center gap-2 mb-4">
              <span className="text-lg">📊</span>
              <h2 className="text-lg font-bold text-ink">Precio de mercado</h2>
            </div>
            <p className="text-xs text-muted mb-4 truncate">"{item.name}"</p>

            {marketLoading ? (
              <div className="flex flex-col items-center py-8 gap-3">
                <span className="w-8 h-8 border-2 border-line border-t-deep rounded-full animate-spin" />
                <p className="text-sm text-muted">Consultando Wallapop y eBay...</p>
              </div>
            ) : !marketData ? (
              <div className="bg-err rounded-xl px-4 py-3 text-sm text-errDeep text-center">
                No se pudieron obtener datos ahora. Inténtalo de nuevo.
              </div>
            ) : (
              <div className="flex flex-col gap-4">
                {/* Recomendación destacada */}
                {marketData.recommendation && (
                  <div className="bg-salvia rounded-2xl p-4">
                    <p className="text-xs font-semibold text-deep/60 uppercase tracking-wide mb-1">
                      Precio recomendado
                    </p>
                    <p className="text-3xl font-bold text-deep">
                      {marketData.recommendation.optimalPrice}€
                    </p>
                    <p className="text-xs text-deep/70 mt-2">
                      {marketData.recommendation.reasoning}
                    </p>
                    <div className="flex gap-2 mt-3">
                      <span className="text-xs bg-white/60 text-deep px-2 py-1 rounded-full font-medium capitalize">
                        {marketData.recommendation.bestPlatform}
                      </span>
                      <span className={`text-xs px-2 py-1 rounded-full font-medium ${
                        marketData.recommendation.trend === 'subiendo'
                          ? 'bg-deep/10 text-deep'
                          : marketData.recommendation.trend === 'bajando'
                          ? 'bg-err text-errDeep'
                          : 'bg-white/60 text-muted'
                      }`}>
                        {marketData.recommendation.trend === 'subiendo' ? '↑' :
                         marketData.recommendation.trend === 'bajando' ? '↓' : '→'} {marketData.recommendation.trend}
                      </span>
                      <span className="text-xs bg-white/60 text-muted px-2 py-1 rounded-full">
                        confianza {marketData.recommendation.confidence}
                      </span>
                    </div>
                  </div>
                )}

                {/* Wallapop */}
                {marketData.wallapop && (
                  <div className="bg-paper rounded-xl p-4">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
                      Wallapop España
                    </p>
                    <div className="grid grid-cols-3 gap-2 mb-3">
                      {[
                        { label: 'Anuncios', value: String(marketData.wallapop.count) },
                        { label: 'Precio medio', value: `${marketData.wallapop.avgPrice}€` },
                        { label: 'Rango', value: `${marketData.wallapop.minPrice}–${marketData.wallapop.maxPrice}€` },
                      ].map(col => (
                        <div key={col.label} className="text-center">
                          <p className="text-sm font-bold text-ink">{col.value}</p>
                          <p className="text-xs text-muted">{col.label}</p>
                        </div>
                      ))}
                    </div>
                    {marketData.wallapop.sample && marketData.wallapop.sample.length > 0 && (
                      <div className="border-t border-line pt-3 flex flex-col gap-1.5">
                        {marketData.wallapop.sample.map((s, i) => (
                          <div key={i} className="flex justify-between text-xs">
                            <span className="text-muted truncate flex-1 mr-2">{s.title}</span>
                            <span className="font-semibold text-ink flex-shrink-0">{s.price}€</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}

                {/* eBay */}
                {marketData.ebay && (
                  <div className="bg-paper rounded-xl p-4">
                    <p className="text-xs font-semibold text-muted uppercase tracking-wide mb-3">
                      eBay España
                    </p>
                    <div className="grid grid-cols-3 gap-2">
                      {[
                        { label: 'Anuncios', value: String(marketData.ebay.activeCount) },
                        { label: 'Precio medio', value: `${marketData.ebay.activeAvgPrice}€` },
                        { label: 'Rango', value: `${marketData.ebay.activeMinPrice}–${marketData.ebay.activeMaxPrice}€` },
                      ].map(col => (
                        <div key={col.label} className="text-center">
                          <p className="text-sm font-bold text-ink">{col.value}</p>
                          <p className="text-xs text-muted">{col.label}</p>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {!marketData.wallapop && !marketData.ebay && (
                  <p className="text-sm text-muted text-center py-2">
                    No se encontraron resultados en las plataformas.
                  </p>
                )}
              </div>
            )}

            <button
              onClick={() => setShowMarketModal(false)}
              className="w-full text-muted py-3 text-sm no-select mt-4"
            >
              Cerrar
            </button>
          </div>
        </div>
      )}

      {/* Modal aviso precio bajo */}
      {showLowPriceWarning && (
        <div
          className="fixed inset-0 bg-ink/50 flex items-center justify-center z-50 p-4"
          onClick={() => setShowLowPriceWarning(false)}
        >
          <div
            className="bg-white rounded-2xl p-6 w-full max-w-sm border border-line shadow-modal"
            onClick={e => e.stopPropagation()}
          >
            <div className="text-center mb-4">
              <div className="text-3xl mb-2">⚠️</div>
              <h3 className="text-base font-bold text-ink mb-1">Precio inusualmente bajo</h3>
              <p className="text-sm text-muted">
                Estimaste vender este artículo a{' '}
                <span className="font-semibold text-ink">{formatCurrency(item.sellPriceEst)}</span>.
                Estás reportando una venta a{' '}
                <span className="font-semibold text-ink">{formatCurrency(parseFloat(sellPrice) || 0)}</span>.
              </p>
              <p className="text-sm text-muted mt-2">
                ¿Confirmas que lo vendiste realmente por este precio?
              </p>
            </div>
            <div className="flex gap-3">
              <button
                onClick={() => setShowLowPriceWarning(false)}
                className="flex-1 bg-paper border border-line text-ink py-2.5 rounded-xl text-sm no-select"
              >
                Cambiar precio
              </button>
              <button
                onClick={() => {
                  setShowLowPriceWarning(false)
                  const sp  = parseFloat(sellPrice)
                  const ss  = parseFloat(sellShipping) || 0
                  const plt = (sellPlatform as PlatformId) || item.platform
                  executeSell(sp, ss, plt)
                }}
                className="flex-1 bg-ink text-white font-semibold py-2.5 rounded-xl text-sm no-select"
              >
                Sí, confirmar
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
