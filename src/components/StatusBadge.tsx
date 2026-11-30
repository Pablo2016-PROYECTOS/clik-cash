import { useTranslation } from 'react-i18next'
import type { ItemStatus } from '../types'

const styles: Record<ItemStatus, string> = {
  available: 'bg-paper text-muted border border-line',
  reserved:  'bg-melocoton text-ink border border-melocoton/50',
  sold:      'bg-salvia text-deep border border-salviaMedia',
}

export default function StatusBadge({ status }: { status: ItemStatus }) {
  const { t } = useTranslation()
  return (
    <span className={`text-xs font-medium px-2 py-0.5 rounded-full ${styles[status]}`}>
      {t(`status.${status}`)}
    </span>
  )
}
