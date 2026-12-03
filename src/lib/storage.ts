// Capa de datos: localStorage como backend inicial.
// Cuando se configure Supabase, esta capa se reemplaza sin tocar los componentes.

import { nanoid } from 'nanoid'
import type { Item, UserProfile } from '../types'

const KEYS = {
  items: 'clikcash_items',
  profile: 'clikcash_profile',
}

function read<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key)
    return raw ? (JSON.parse(raw) as T) : fallback
  } catch {
    return fallback
  }
}

function write<T>(key: string, value: T): void {
  localStorage.setItem(key, JSON.stringify(value))
}

// --- Items ---

export function getItems(): Item[] {
  return read<Item[]>(KEYS.items, [])
}

export function getItem(id: string): Item | undefined {
  return getItems().find(i => i.id === id)
}

export function saveItem(item: Omit<Item, 'id' | 'createdAt'>): Item {
  const items = getItems()
  const newItem: Item = { ...item, id: nanoid(), createdAt: new Date().toISOString() }
  write(KEYS.items, [newItem, ...items])
  return newItem
}

export function updateItem(id: string, patch: Partial<Item>): Item | null {
  const items = getItems()
  const idx = items.findIndex(i => i.id === id)
  if (idx === -1) return null
  items[idx] = { ...items[idx], ...patch }
  write(KEYS.items, items)
  return items[idx]
}

export function deleteItem(id: string): void {
  write(KEYS.items, getItems().filter(i => i.id !== id))
}

export function markSold(
  id: string,
  sellPriceReal: number,
  shippingReal: number,
  platform?: Item['platform'],
): Item | null {
  return updateItem(id, {
    status: 'sold',
    sellPriceReal,
    shippingReal,
    ...(platform ? { platform } : {}),
    soldAt: new Date().toISOString(),
  })
}

// --- Perfil ---

const DEFAULT_PROFILE: UserProfile = {
  language: 'es',
  currency: 'EUR',
  plan: 'free',
  aiCredits: 20,
}

export function getProfile(): UserProfile {
  return read<UserProfile>(KEYS.profile, DEFAULT_PROFILE)
}

export function saveProfile(patch: Partial<UserProfile>): UserProfile {
  const current = getProfile()
  const updated = { ...current, ...patch }
  write(KEYS.profile, updated)
  return updated
}

// --- Exportar datos ---

export function exportJSON(): void {
  const data = { items: getItems(), profile: getProfile(), exportedAt: new Date().toISOString() }
  const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `clikcash-export-${new Date().toISOString().slice(0, 10)}.json`
  document.body.appendChild(a)
  a.click()
  document.body.removeChild(a)
  URL.revokeObjectURL(url)
}

export function clearAll(): void {
  localStorage.removeItem(KEYS.items)
  localStorage.removeItem(KEYS.profile)
}
