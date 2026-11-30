import { useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { calcBenefit, formatCurrency, getPlatform } from '../lib/platforms'
import ItemCard from '../components/ItemCard'
import GraficoPlatformas from '../components/GraficoPlatformas'

function MetricCard({ label, value, sub, accent }: { label: string; value: string; sub?: string; accent?: boolean }) {
  return (
    <div className="bg-carbon-800 rounded-xl border border-carbon-600 p-4">
      <p className="text-xs text-carbon-400 mb-1">{label}</p>
      <p className={`text-xl font-bold ${accent ? 'text-gold-500' : 'text-white'}`}>{value}</p>
      {sub && <p className="text-xs text-carbon-400 mt-0.5">{sub}</p>}
    </div>
  )
}

export default function Dashboard() {
  const { t } = useTranslation()
  const { items, loadAll } = useStore()

  useEffect(() => { loadAll() }, [loadAll])

  const totalInvested = items.reduce((s, i) => s + i.buyPrice, 0)
  const sold = items.filter(i => i.status === 'sold')
  const active = items.filter(i => i.status !== 'sold')

  const totalBilled = sold.reduce((s, i) => s + (i.sellPriceReal ?? i.sellPriceEst), 0)
  const totalProfit = sold.reduce((s, i) => {
    const price = i.sellPriceReal ?? i.sellPriceEst
    const ship = i.shippingReal ?? i.shippingEst
    return s + calcBenefit(price, i.buyPrice, i.platform, ship).netProfit
  }, 0)

  const profitColor = totalProfit > 0 ? 'text-profit' : totalProfit < 0 ? 'text-loss' : 'text-white'

  // Mejor plataforma
  const byPlatform: Record<string, number> = {}
  for (const item of sold) {
    const price = item.sellPriceReal ?? item.sellPriceEst
    const ship  = item.shippingReal ?? item.shippingEst
    const { netProfit } = calcBenefit(price, item.buyPrice, item.platform, ship)
    byPlatform[item.platform] = (byPlatform[item.platform] ?? 0) + netProfit
  }
  const topPlatformId = Object.entries(byPlatform).sort((a, b) => b[1] - a[1])[0]?.[0]
  const topPlatform = topPlatformId ? getPlatform(topPlatformId as never).nameEs : '—'

  const recent = items.slice(0, 5)

  return (
    <div className="flex flex-col gap-4 p-4 pb-24">
      {/* Cabecera */}
      <div className="flex items-center justify-between pt-2">
        <div>
          <h1 className="text-xl font-bold text-white">ClikCash</h1>
          <p className="text-xs text-gold-500">{t('app.tagline')}</p>
        </div>
        <Link to="/anadir" className="bg-gold-500 text-carbon-900 font-semibold text-sm px-4 py-2 rounded-full hover:bg-gold-400 transition-colors no-select">
          + {t('nav.add')}
        </Link>
      </div>

      {/* Métricas principales */}
      <div className="grid grid-cols-2 gap-3">
        <MetricCard label={t('dashboard.invested')} value={formatCurrency(totalInvested)} />
        <MetricCard label={t('dashboard.billed')}   value={formatCurrency(totalBilled)} />
        <div className="bg-carbon-800 rounded-xl border border-carbon-600 p-4 col-span-2">
          <p className="text-xs text-carbon-400 mb-1">{t('dashboard.profit')}</p>
          <p className={`text-3xl font-bold ${profitColor}`}>{formatCurrency(totalProfit)}</p>
        </div>
      </div>

      {/* Stats secundarias */}
      <div className="grid grid-cols-3 gap-3">
        <MetricCard label={t('dashboard.activeItems')} value={String(active.length)} />
        <MetricCard label={t('dashboard.soldItems')}   value={String(sold.length)} />
        <MetricCard label={t('dashboard.topPlatform')} value={topPlatform} />
      </div>

      {/* Gráfico */}
      <GraficoPlatformas items={items} />

      {/* Artículos recientes */}
      <div>
        <div className="flex items-center justify-between mb-3">
          <p className="text-sm font-semibold text-white">{t('dashboard.recentItems')}</p>
          <Link to="/inventario" className="text-xs text-gold-500">Ver todo →</Link>
        </div>
        {items.length === 0
          ? <p className="text-sm text-carbon-400 text-center py-6">{t('dashboard.noItems')}</p>
          : <div className="flex flex-col gap-2">
              {recent.map(item => <ItemCard key={item.id} item={item} view="list" />)}
            </div>
        }
      </div>
    </div>
  )
}
