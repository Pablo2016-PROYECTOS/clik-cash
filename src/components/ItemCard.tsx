import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { calcBenefit, formatCurrency } from '../lib/platforms'
import StatusBadge from './StatusBadge'
import type { Item } from '../types'

interface Props {
  item: Item
  view?: 'grid' | 'list'
}

export default function ItemCard({ item, view = 'grid' }: Props) {
  const { t } = useTranslation()

  const price = item.status === 'sold' ? (item.sellPriceReal ?? item.sellPriceEst) : item.sellPriceEst
  const shipping = item.status === 'sold' ? (item.shippingReal ?? item.shippingEst) : item.shippingEst
  const { netProfit, margin } = calcBenefit(price, item.buyPrice, item.platform, shipping)
  const profitColor = netProfit > 0 ? 'text-deep' : netProfit < 0 ? 'text-errDeep' : 'text-muted'

  if (view === 'list') {
    return (
      <Link
        to={`/item/${item.id}`}
        className="flex items-center gap-3 bg-white rounded-xl p-3 border border-line shadow-card"
      >
        <div className="w-14 h-14 rounded-xl overflow-hidden bg-paper flex-shrink-0">
          {(item.photoUrl ?? item.photoBase64)
            ? <img src={item.photoUrl ?? item.photoBase64!} alt={item.name} className="w-full h-full object-cover" />
            : <div className="w-full h-full flex items-center justify-center text-2xl">📦</div>
          }
        </div>
        <div className="flex-1 min-w-0">
          <p className="text-sm font-semibold text-ink truncate">{item.name}</p>
          <p className="text-xs text-muted">{t(`categorias.${item.category}`)}</p>
          <div className="mt-1">
            <StatusBadge status={item.status} />
          </div>
        </div>
        <div className="text-right flex-shrink-0">
          <p className={`text-sm font-bold ${profitColor}`}>{formatCurrency(netProfit)}</p>
          <p className="text-xs text-muted">{margin.toFixed(0)}%</p>
        </div>
      </Link>
    )
  }

  return (
    <Link
      to={`/item/${item.id}`}
      className="bg-white rounded-2xl border border-line shadow-card overflow-hidden"
    >
      <div className="aspect-square bg-paper">
        {(item.photoUrl ?? item.photoBase64)
          ? <img src={item.photoUrl ?? item.photoBase64!} alt={item.name} className="w-full h-full object-cover" />
          : <div className="w-full h-full flex items-center justify-center text-4xl">📦</div>
        }
      </div>
      <div className="p-3">
        <p className="text-sm font-semibold text-ink truncate mb-2">{item.name}</p>
        <div className="flex items-center justify-between mb-1">
          <StatusBadge status={item.status} />
          <span className={`text-sm font-bold ${profitColor}`}>{formatCurrency(netProfit)}</span>
        </div>
        <div className="flex justify-between text-xs text-muted">
          <span>{formatCurrency(item.buyPrice)}</span>
          <span>{margin.toFixed(0)}%</span>
        </div>
      </div>
    </Link>
  )
}
