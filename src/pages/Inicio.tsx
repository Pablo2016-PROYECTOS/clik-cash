import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { calcBenefit, formatCurrency, getPlatform } from '../lib/platforms'
import ItemCard from '../components/ItemCard'

export default function Inicio() {
  const { t } = useTranslation()
  const { items, loadAll } = useStore()

  useEffect(() => { loadAll() }, [loadAll])

  const sold = items.filter(i => i.status === 'sold')
  const active = items.filter(i => i.status !== 'sold')

  const totalInvested = items.reduce((s, i) => s + i.buyPrice, 0)
  const totalBilled   = sold.reduce((s, i) => s + (i.sellPriceReal ?? i.sellPriceEst), 0)
  const totalProfit   = sold.reduce((s, i) => {
    const price = i.sellPriceReal ?? i.sellPriceEst
    const ship  = i.shippingReal  ?? i.shippingEst
    return s + calcBenefit(price, i.buyPrice, i.platform, ship).netProfit
  }, 0)

  const byPlatform: Record<string, number> = {}
  for (const item of sold) {
    const price = item.sellPriceReal ?? item.sellPriceEst
    const ship  = item.shippingReal  ?? item.shippingEst
    const { netProfit } = calcBenefit(price, item.buyPrice, item.platform, ship)
    byPlatform[item.platform] = (byPlatform[item.platform] ?? 0) + netProfit
  }
  const topId = Object.entries(byPlatform).sort((a, b) => b[1] - a[1])[0]?.[0]
  const topPlatform = topId ? getPlatform(topId as never).nameEs : '—'

  const profitable = totalProfit >= 0
  const recent = items.slice(0, 5)

  return (
    <div className="p-4 pt-6 flex flex-col gap-5">
      {/* Cabecera */}
      <div className="flex items-center justify-between">
        <div>
          <p className="text-sm text-muted">{t('inicio.saludo')}</p>
          <h1 className="text-xl font-bold text-ink">ClikCash</h1>
        </div>
        <Link
          to="/escanear"
          className="bg-ink text-white text-sm font-semibold px-4 py-2 rounded-full no-select"
        >
          + {t('escanear.nuevo')}
        </Link>
      </div>

      {/* Beneficio destacado */}
      <div className={`rounded-2xl p-5 ${profitable ? 'bg-salvia' : 'bg-err'}`}>
        <p className="text-xs font-semibold uppercase tracking-wide text-deep/60 mb-1">
          {t('inicio.beneficio')}
        </p>
        <p className={`text-4xl font-bold ${profitable ? 'text-deep' : 'text-errDeep'}`}>
          {formatCurrency(totalProfit)}
        </p>
        <p className="text-xs text-deep/50 mt-2">
          {sold.length} {t('panel.articulosVendidos')}
        </p>
      </div>

      {/* Métricas secundarias */}
      <div className="grid grid-cols-2 gap-3">
        <div className="bg-white rounded-xl p-4 shadow-card border border-line">
          <p className="text-xs text-muted mb-1">{t('inicio.invertido')}</p>
          <p className="text-lg font-bold text-ink">{formatCurrency(totalInvested)}</p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-card border border-line">
          <p className="text-xs text-muted mb-1">{t('inicio.facturado')}</p>
          <p className="text-lg font-bold text-ink">{formatCurrency(totalBilled)}</p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-card border border-line">
          <p className="text-xs text-muted mb-1">{t('inicio.activos')}</p>
          <p className="text-2xl font-bold text-ink">{active.length}</p>
        </div>
        <div className="bg-white rounded-xl p-4 shadow-card border border-line">
          <p className="text-xs text-muted mb-1">{t('inicio.mejorPlataforma')}</p>
          <p className="text-sm font-bold text-ink truncate">{topPlatform}</p>
        </div>
      </div>

      {/* Últimos artículos */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-ink">{t('inicio.ultimosArticulos')}</p>
          <Link to="/articulos" className="text-xs text-deep font-semibold">
            Ver todo →
          </Link>
        </div>
        {items.length === 0 ? (
          <div className="bg-white rounded-xl p-6 text-center border border-line shadow-card">
            <p className="text-muted text-sm mb-3">{t('inicio.sinArticulos')}</p>
            <Link
              to="/escanear"
              className="inline-block bg-ink text-white text-sm font-semibold px-4 py-2 rounded-full no-select"
            >
              {t('escanear.nuevo')}
            </Link>
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {recent.map(item => <ItemCard key={item.id} item={item} view="list" />)}
          </div>
        )}
      </div>
    </div>
  )
}
