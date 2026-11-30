import { useTranslation } from 'react-i18next'
import { calcBenefit, formatCurrency } from '../lib/platforms'
import type { PlatformId } from '../types'

interface Props {
  buyPrice: number
  sellPrice: number
  platform: PlatformId
  shipping: number
}

export default function Calculadora({ buyPrice, sellPrice, platform, shipping }: Props) {
  const { t } = useTranslation()
  const { commission, fixedFee, netProfit, margin } = calcBenefit(sellPrice, buyPrice, platform, shipping)

  const profitable = netProfit > 0
  const profitColor = profitable ? 'text-deep' : netProfit < 0 ? 'text-errDeep' : 'text-muted'

  const rows = [
    { label: t('item.precioVentaEst').replace(' (€)', ''), value: formatCurrency(sellPrice) },
    { label: `− ${t('item.precioCompra').replace(' (€)', '')}`, value: formatCurrency(buyPrice) },
    { label: `− ${t('item.comision')}`, value: formatCurrency(commission + fixedFee) },
    { label: `− ${t('item.envioEst').replace(' (€)', '')}`, value: formatCurrency(shipping) },
  ]

  return (
    <div className={`rounded-xl border p-4 ${profitable ? 'bg-salvia/40 border-salviaMedia' : 'bg-err/40 border-err'}`}>
      <p className="text-xs font-semibold uppercase tracking-wide text-muted mb-3">{t('item.desglose')}</p>
      <div className="space-y-2">
        {rows.map(row => (
          <div key={row.label} className="flex justify-between text-sm">
            <span className="text-muted">{row.label}</span>
            <span className="text-ink font-medium">{row.value}</span>
          </div>
        ))}
        <div className="border-t border-line/50 pt-2 flex justify-between items-baseline">
          <span className="font-semibold text-ink">{t('item.beneficioNeto')}</span>
          <span className={`font-bold text-xl ${profitColor}`}>{formatCurrency(netProfit)}</span>
        </div>
        <div className="flex justify-between text-sm">
          <span className="text-muted">{t('item.margen')}</span>
          <span className={`font-semibold ${profitColor}`}>{margin.toFixed(1)}%</span>
        </div>
      </div>
    </div>
  )
}
