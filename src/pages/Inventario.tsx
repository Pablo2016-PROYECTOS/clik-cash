import { useState, useEffect } from 'react'
import { useTranslation } from 'react-i18next'
import { useStore } from '../store/useStore'
import ItemCard from '../components/ItemCard'
import type { ItemStatus } from '../types'

type Filter = 'all' | ItemStatus

export default function Inventario() {
  const { t } = useTranslation()
  const { items, loadAll } = useStore()
  const [filter, setFilter] = useState<Filter>('all')
  const [search, setSearch] = useState('')
  const [view, setView] = useState<'grid' | 'list'>('grid')

  useEffect(() => { loadAll() }, [loadAll])

  const filtered = items.filter(item => {
    const matchesFilter = filter === 'all' || item.status === filter
    const matchesSearch = item.name.toLowerCase().includes(search.toLowerCase()) ||
      t(`categories.${item.category}`).toLowerCase().includes(search.toLowerCase())
    return matchesFilter && matchesSearch
  })

  const filters: { key: Filter; label: string }[] = [
    { key: 'all',       label: t('inventory.filterAll') },
    { key: 'available', label: t('inventory.filterAvailable') },
    { key: 'reserved',  label: t('inventory.filterReserved') },
    { key: 'sold',      label: t('inventory.filterSold') },
  ]

  return (
    <div className="flex flex-col h-full pb-20">
      {/* Cabecera */}
      <div className="p-4 pb-0">
        <div className="flex items-center justify-between mb-3 pt-2">
          <h1 className="text-lg font-bold text-white">{t('inventory.title')}</h1>
          <div className="flex gap-2">
            <button onClick={() => setView('grid')} className={`text-lg p-1 ${view === 'grid' ? 'text-gold-500' : 'text-carbon-400'}`}>⊞</button>
            <button onClick={() => setView('list')} className={`text-lg p-1 ${view === 'list' ? 'text-gold-500' : 'text-carbon-400'}`}>☰</button>
          </div>
        </div>

        {/* Buscador */}
        <input
          type="search"
          placeholder={t('inventory.search')}
          value={search}
          onChange={e => setSearch(e.target.value)}
          className="w-full bg-carbon-800 border border-carbon-600 rounded-xl px-4 py-2.5 text-sm text-white placeholder-carbon-400 outline-none focus:border-gold-500 mb-3"
        />

        {/* Filtros */}
        <div className="flex gap-2 overflow-x-auto hide-scrollbar pb-1">
          {filters.map(f => (
            <button
              key={f.key}
              onClick={() => setFilter(f.key)}
              className={`flex-shrink-0 text-xs px-3 py-1.5 rounded-full border transition-colors no-select ${
                filter === f.key
                  ? 'bg-gold-500 text-carbon-900 border-gold-500 font-semibold'
                  : 'bg-transparent text-carbon-300 border-carbon-600 hover:border-carbon-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
      </div>

      {/* Lista */}
      <div className="flex-1 overflow-y-auto p-4 pt-3">
        {filtered.length === 0 ? (
          <p className="text-sm text-carbon-400 text-center py-10">
            {items.length === 0 ? t('inventory.emptyAll') : t('inventory.empty')}
          </p>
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
