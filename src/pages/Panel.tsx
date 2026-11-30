import { useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import { calcBenefit, formatCurrency, getPlatform } from '../lib/platforms'
import GraficoPlatformas from '../components/GraficoPlatformas'

function MetricCard({ label, value, accent }: { label: string; value: string; accent?: boolean }) {
  return (
    <div className={`rounded-xl p-4 border border-line shadow-card ${accent ? 'bg-salvia' : 'bg-white'}`}>
      <p className={`text-xs mb-1 ${accent ? 'text-deep/60 font-semibold uppercase tracking-wide' : 'text-muted'}`}>{label}</p>
      <p className={`text-xl font-bold ${accent ? 'text-deep' : 'text-ink'}`}>{value}</p>
    </div>
  )
}

export default function Panel() {
  const { t } = useTranslation()
  const { items, loadAll } = useStore()

  useEffect(() => { loadAll() }, [loadAll])

  const sold = items.filter(i => i.status === 'sold')

  const totalInvested = items.reduce((s, i) => s + i.buyPrice, 0)
  const totalBilled   = sold.reduce((s, i) => s + (i.sellPriceReal ?? i.sellPriceEst), 0)

  const profits = sold.map(i => {
    const price = i.sellPriceReal ?? i.sellPriceEst
    const ship  = i.shippingReal  ?? i.shippingEst
    return calcBenefit(price, i.buyPrice, i.platform, ship)
  })
  const totalProfit  = profits.reduce((s, p) => s + p.netProfit, 0)
  const avgMargin    = profits.length > 0
    ? profits.reduce((s, p) => s + p.margin, 0) / profits.length
    : 0

  // Top plataformas por beneficio
  const byPlatform: Record<string, { profit: number; count: number }> = {}
  for (let i = 0; i < sold.length; i++) {
    const item = sold[i]
    const price = item.sellPriceReal ?? item.sellPriceEst
    const ship  = item.shippingReal  ?? item.shippingEst
    const { netProfit } = calcBenefit(price, item.buyPrice, item.platform, ship)
    const p = byPlatform[item.platform] ?? { profit: 0, count: 0 }
    byPlatform[item.platform] = { profit: p.profit + netProfit, count: p.count + 1 }
  }

  const platformRows = Object.entries(byPlatform)
    .map(([id, data]) => ({ ...data, platform: getPlatform(id as never) }))
    .sort((a, b) => b.profit - a.profit)

  return (
    <div className="p-4 pt-6 flex flex-col gap-5">
      <h1 className="text-xl font-bold text-ink">{t('panel.titulo')}</h1>

      {/* Métricas clave */}
      <div className="grid grid-cols-2 gap-3">
        <MetricCard label={t('panel.totalInvertido')} value={formatCurrency(totalInvested)} />
        <MetricCard label={t('panel.totalFacturado')} value={formatCurrency(totalBilled)} />
        <div className={`rounded-xl p-4 border shadow-card col-span-2 ${totalProfit >= 0 ? 'bg-salvia border-salvia' : 'bg-err border-err'}`}>
          <p className="text-xs font-semibold uppercase tracking-wide text-deep/60 mb-1">{t('panel.beneficioNeto')}</p>
          <p className={`text-3xl font-bold ${totalProfit >= 0 ? 'text-deep' : 'text-errDeep'}`}>
            {formatCurrency(totalProfit)}
          </p>
          <p className={`text-xs mt-1 ${totalProfit >= 0 ? 'text-deep/50' : 'text-errDeep/60'}`}>
            {sold.length} {t('panel.articulosVendidos')} · {t('panel.margenMedio')}: {avgMargin.toFixed(1)}%
          </p>
        </div>
      </div>

      {/* Gráfico */}
      <GraficoPlatformas items={items} />

      {/* Tabla por plataforma */}
      {platformRows.length > 0 && (
        <div>
          <p className="text-sm font-semibold text-ink mb-3">{t('panel.porPlataforma')}</p>
          <div className="bg-white rounded-xl border border-line shadow-card divide-y divide-line">
            {platformRows.map(row => (
              <div key={row.platform.id} className="flex items-center justify-between px-4 py-3">
                <div className="flex items-center gap-3">
                  <span className="w-2.5 h-2.5 rounded-full flex-shrink-0" style={{ background: row.platform.color }} />
                  <div>
                    <p className="text-sm font-medium text-ink">{row.platform.nameEs}</p>
                    <p className="text-xs text-muted">{row.count} {t('panel.articulosVendidos')}</p>
                  </div>
                </div>
                <p className={`text-sm font-semibold ${row.profit >= 0 ? 'text-deep' : 'text-errDeep'}`}>
                  {formatCurrency(row.profit)}
                </p>
              </div>
            ))}
          </div>
        </div>
      )}

      {sold.length === 0 && (
        <div className="bg-white rounded-xl p-6 text-center border border-line shadow-card">
          <p className="text-muted text-sm">{t('panel.sinDatos')}</p>
        </div>
      )}
    </div>
  )
}
