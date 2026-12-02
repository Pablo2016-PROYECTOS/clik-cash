import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { User } from '@supabase/supabase-js'
import type { Item, UserProfile } from '../types'
import { nanoid } from 'nanoid'

// ── mapeo Postgres (snake_case) ↔ TypeScript (camelCase) ──
function dbToItem(row: Record<string, unknown>): Item {
  return {
    id:            row.id as string,
    name:          row.name as string,
    category:      row.category as Item['category'],
    photoBase64:   (row.photo_base64 as string | null) ?? null,
    buyPrice:      Number(row.buy_price),
    sellPriceEst:  Number(row.sell_price_est),
    sellPriceReal: row.sell_price_real != null ? Number(row.sell_price_real) : undefined,
    platform:      row.platform as Item['platform'],
    shippingEst:   Number(row.shipping_est),
    shippingReal:  row.shipping_real != null ? Number(row.shipping_real) : undefined,
    status:        row.status as Item['status'],
    notes:         (row.notes as string | null) ?? undefined,
    createdAt:     row.created_at as string,
    soldAt:        (row.sold_at as string | null) ?? undefined,
  }
}

const DEFAULT_PROFILE: UserProfile = { language: 'es', currency: 'EUR', plan: 'free' }

interface Store {
  user:        User | null
  authReady:   boolean
  items:       Item[]
  profile:     UserProfile

  setUser:     (u: User | null) => void
  setReady:    (v: boolean) => void

  loadAll:     () => Promise<void>
  addItem:     (item: Omit<Item, 'id' | 'createdAt'>) => Promise<Item>
  editItem:    (id: string, patch: Partial<Item>) => Promise<void>
  removeItem:  (id: string) => Promise<void>
  sellItem:    (id: string, price: number, shipping: number, platform?: Item['platform']) => Promise<void>
  updateProfile: (patch: Partial<UserProfile>) => Promise<void>
}

export const useStore = create<Store>((set, get) => ({
  user:      null,
  authReady: false,
  items:     [],
  profile:   DEFAULT_PROFILE,

  setUser:  (user)  => set({ user }),
  setReady: (v)     => set({ authReady: v }),

  async loadAll() {
    const { user } = get()
    if (!user) return

    const [{ data: itemRows }, { data: profileRow }] = await Promise.all([
      supabase.from('items').select('*').eq('user_id', user.id).order('created_at', { ascending: false }),
      supabase.from('profiles').select('*').eq('id', user.id).single(),
    ])

    set({
      items:   (itemRows ?? []).map(dbToItem),
      profile: profileRow
        ? { language: profileRow.language, currency: profileRow.currency, plan: profileRow.plan, stripeCustomerId: profileRow.stripe_customer_id ?? undefined }
        : DEFAULT_PROFILE,
    })
  },

  async addItem(itemData) {
    const { user } = get()
    if (!user) throw new Error('No auth')
    const id = nanoid()
    const row = {
      id,
      user_id:         user.id,
      name:            itemData.name,
      category:        itemData.category,
      photo_base64:    itemData.photoBase64 ?? null,
      buy_price:       itemData.buyPrice,
      sell_price_est:  itemData.sellPriceEst,
      platform:        itemData.platform,
      shipping_est:    itemData.shippingEst,
      status:          itemData.status,
      notes:           itemData.notes ?? null,
    }
    const { data, error } = await supabase.from('items').insert(row).select().single()
    if (error) throw error
    const newItem = dbToItem(data)
    set(s => ({ items: [newItem, ...s.items] }))
    return newItem
  },

  async editItem(id, patch) {
    const dbPatch: Record<string, unknown> = {}
    if (patch.name           !== undefined) dbPatch.name            = patch.name
    if (patch.category       !== undefined) dbPatch.category        = patch.category
    if (patch.photoBase64    !== undefined) dbPatch.photo_base64    = patch.photoBase64
    if (patch.buyPrice       !== undefined) dbPatch.buy_price       = patch.buyPrice
    if (patch.sellPriceEst   !== undefined) dbPatch.sell_price_est  = patch.sellPriceEst
    if (patch.sellPriceReal  !== undefined) dbPatch.sell_price_real = patch.sellPriceReal
    if (patch.platform       !== undefined) dbPatch.platform        = patch.platform
    if (patch.shippingEst    !== undefined) dbPatch.shipping_est    = patch.shippingEst
    if (patch.shippingReal   !== undefined) dbPatch.shipping_real   = patch.shippingReal
    if (patch.status         !== undefined) dbPatch.status          = patch.status
    if (patch.notes          !== undefined) dbPatch.notes           = patch.notes
    if (patch.soldAt         !== undefined) dbPatch.sold_at         = patch.soldAt

    const { data, error } = await supabase.from('items').update(dbPatch).eq('id', id).select().single()
    if (error) throw error
    const updated = dbToItem(data)
    set(s => ({ items: s.items.map(i => i.id === id ? updated : i) }))
  },

  async removeItem(id) {
    const { error } = await supabase.from('items').delete().eq('id', id)
    if (error) throw error
    set(s => ({ items: s.items.filter(i => i.id !== id) }))
  },

  async sellItem(id, price, shipping, platform) {
    const patch: Partial<Item> = {
      status:        'sold',
      sellPriceReal: price,
      shippingReal:  shipping,
      soldAt:        new Date().toISOString(),
      ...(platform ? { platform } : {}),
    }
    await get().editItem(id, patch)
  },

  async updateProfile(patch) {
    const { user } = get()
    if (!user) return
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select()
      .single()
    if (error) throw error
    set({ profile: { language: data.language, currency: data.currency, plan: data.plan, stripeCustomerId: data.stripe_customer_id ?? undefined } })
  },
}))
