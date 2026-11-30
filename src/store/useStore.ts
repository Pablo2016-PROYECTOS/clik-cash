import { create } from 'zustand'
import * as db from '../lib/storage'
import type { Item, UserProfile } from '../types'

interface Store {
  items: Item[]
  profile: UserProfile
  loadAll: () => void
  addItem: (item: Omit<Item, 'id' | 'createdAt'>) => Item
  editItem: (id: string, patch: Partial<Item>) => void
  removeItem: (id: string) => void
  sellItem: (id: string, sellPriceReal: number, shippingReal: number, platform?: Item['platform']) => void
  updateProfile: (patch: Partial<UserProfile>) => void
}

export const useStore = create<Store>((set) => ({
  items: [],
  profile: db.getProfile(),

  loadAll() {
    set({ items: db.getItems(), profile: db.getProfile() })
  },

  addItem(itemData) {
    const newItem = db.saveItem(itemData)
    set(s => ({ items: [newItem, ...s.items] }))
    return newItem
  },

  editItem(id, patch) {
    db.updateItem(id, patch)
    set(s => ({ items: s.items.map(i => i.id === id ? { ...i, ...patch } : i) }))
  },

  removeItem(id) {
    db.deleteItem(id)
    set(s => ({ items: s.items.filter(i => i.id !== id) }))
  },

  sellItem(id, sellPriceReal, shippingReal, platform) {
    const updated = db.markSold(id, sellPriceReal, shippingReal, platform)
    if (!updated) return
    set(s => ({ items: s.items.map(i => i.id === id ? updated : i) }))
  },

  updateProfile(patch) {
    const updated = db.saveProfile(patch)
    set({ profile: updated })
  },
}))
