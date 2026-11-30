import { useState, useEffect } from 'react'
import { Link } from 'react-router-dom'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import ItemCard from '../components/ItemCard'
import type { ItemStatus } from '../types'

type Filter = 'all' | ItemStatus

export default function Articulos() {
  const { t } = useTranslation()
  const { items, loadAll } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  useEffect(() => { loadAll() }, [loadAll])

  const filtered = items.filter(item => {
    const matchesFilter = filter === 'all' || item.status === filter
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  const counts = {
    all:       items.length,
    available: items.filter(i => i.status === 'available').length,
    reserved:  items.filter(i => i.status === 'reserved').length,
    sold:      items.filter(i => i.status === 'sold').length,
  }

  const filters: { key: Filter; label: string; count: number }[] = [
    { key: 'all',       label: t('articulos.todos'),     count: counts.all },
    { key: 'available', label: t('articulos.guardado'),  count: counts.available },
    { key: 'reserved',  label: t('articulos.publicado'), count: counts.reserved },
    { key: 'sold',      label: t('articulos.vendido'),   count: counts.sold },
  ]

  return (
    <div className="flex flex-col h-full">
      {/* Cabecera */}
      <div className="p-4 pt-6 pb-0">
        <div className="flex items-center justify-between mb-3">
          <h1 className="text-xl font-bold text-ink">{t('articulos.titulo')}</h1>
          <div className="flex gap-1">
            <button
              onClick={() => setView('grid')}
              className={`p-2 rounded-lg transition-colors no-select ${view === 'grid' ? 'bg-salvia text-deep' : 'text-muted'}`}
            >
              <GridSvg />
            </button>
            <button
              onClick={() => setView('list')}
              className={`p-2 rounded-lg transition-colors no-select ${view === 'list' ? 'bg-salvia text-deep' : 'text-muted'}`}
            >
              <ListSvg />
            </button>
          </div>
        </div>

        {/* Buscador */}
        <input
          type="search"
          placeholder={t('articulos.buscar')}
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-white border border-line rounded-xl px-4 py-2.5 text-sm text-ink placeholder-muted outline-none focus:border-deep/40 shadow-card mb-3"
        />

        {/* Filtros */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-3">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-full border transition-colors no-select flex items-center gap-1.5 ${
                filter === f.key
                  ? 'bg-ink text-white border-ink font-semibold'
                  : 'bg-white text-muted border-line'
              }`}
            >
              {f.label}
              {f.count > 0 && (
                <span className={`text-[10px] rounded-full px-1.5 py-0.5 font-medium ${
                  filter === f.key ? 'bg-white/20 text-white' : 'bg-salvia text-deep'
                }`}>{f.count}</span>
              )}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto px-4 pb-4">
        {filtered.length === 0 ? (
          <div className="flex flex-col items-center py-12">
            <p className="text-muted text-sm text-center mb-4">
              {items.length === 0 ? t('articulos.vacioTodo') : t('articulos.vacio')}
            </p>
            {items.length === 0 && (
              <Link
                to="/escanear"
                className="bg-ink text-white text-sm font-semibold px-5 py-2.5 rounded-full no-select"
              >
                + {t('escanear.nuevo')}
              </Link>
            )}
          </div>
        ) : view === 'grid' ? (
          <div className="grid grid-cols-2 gap-3">
            {filtered.map(item => <ItemCard key={item.id} item={item} view="grid" />)}
          </div>
        ) : (
          <div className="flex flex-col gap-2">
            {filtered.map(item => <ItemCard key={item.id} item={item} view="list" />)}
          </div>
        )}
      </div>
    </div>
  )
}

function GridSvg() {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="currentColor">
      <rect x="0" y="0" width="6" height="6" rx="1" />
      <rect x="10" y="0" width="6" height="6" rx="1" />
      <rect x="0" y="10" width="6" height="6" rx="1" />
      <rect x="10" y="10" width="6" height="6" rx="1" />
    </svg>
  )
}

function ListSvg() {
  return (
    <svg viewBox="0 0 16 16" className="w-4 h-4" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round">
      <line x1="2" y1="4" x2="14" y2="4" />
      <line x1="2" y1="8" x2="14" y2="8" />
      <line x1="2" y1="12" x2="14" y2="12" />
    </svg>
  )
}
