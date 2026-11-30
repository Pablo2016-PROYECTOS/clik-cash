import { BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell } from 'recharts'
import { useTranslation } from 'react-i18next'
import { getPlatform, calcBenefit } from '../lib/platforms'
import type { Item } from '../types'

interface Props { items: Item[] }

export default function GraficoPlatformas({ items }: Props) {
  const { t } = useTranslation()

  const sold = items.filter(i => i.status === 'sold')
  if (sold.length === 0) {
    return (
      <div className="bg-white rounded-xl border border-line p-4 text-center shadow-card">
        <p className="text-sm text-muted">{t('panel.sinDatos')}</p>
      </div>
    )
  }

  const byPlatform: Record<string, { profit: number; color: string; name: string }> = {}
  for (const item of sold) {
    const platform = getPlatform(item.platform)
    if (!byPlatform[item.platform]) {
      byPlatform[item.platform] = { profit: 0, color: platform.color, name: platform.nameEs }
    }
    const sellPrice = item.sellPriceReal ?? item.sellPriceEst
    const shipping  = item.shippingReal  ?? item.shippingEst
    byPlatform[item.platform].profit += calcBenefit(sellPrice, item.buyPrice, item.platform, shipping).netProfit
  }

  const data = Object.values(byPlatform)
    .map(d => ({ name: d.name, profit: parseFloat(d.profit.toFixed(2)), color: d.color }))
    .sort((a, b) => b.profit - a.profit)

  return (
    <div className="bg-white rounded-xl border border-line p-4 shadow-card">
      <p className="text-sm font-semibold text-ink mb-3">{t('panel.porPlataforma')}</p>
      <ResponsiveContainer width="100%" height={160}>
        <BarChart data={data} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
          <XAxis dataKey="name" tick={{ fill: '#5C6660', fontSize: 11 }} axisLine={false} tickLine={false} />
          <YAxis tick={{ fill: '#5C6660', fontSize: 11 }} axisLine={false} tickLine={false} />
          <Tooltip
            contentStyle={{
              background: '#fff',
              border: '1px solid rgba(30,42,35,0.10)',
              borderRadius: 10,
              color: '#1E2A23',
              fontSize: 12,
            }}
            formatter={(v: unknown) => [`€${Number(v).toFixed(2)}`, 'Beneficio']}
          />
          <Bar dataKey="profit" radius={[6, 6, 0, 0]}>
            {data.map((entry, i) => (
              <Cell key={i} fill={entry.color} />
            ))}
          </Bar>
        </BarChart>
      </ResponsiveContainer>
    </div>
  )
}
