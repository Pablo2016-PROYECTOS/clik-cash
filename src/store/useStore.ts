import { create } from 'zustand'
import { supabase } from '../lib/supabase'
import type { User } from '@supabase/supabase-js'
import type { Item, UserProfile, UserProfilePatch } from '../types'
import { nanoid } from 'nanoid'

// ── Convierte base64 a Blob para subir a Storage ──
function base64ToBlob(base64: string): { blob: Blob; ext: string } {
  const [meta, data] = base64.split(',')
  const mimeType = meta.match(/:(.*?);/)?.[1] ?? 'image/jpeg'
  const binary = atob(data)
  const bytes = new Uint8Array(binary.length)
  for (let i = 0; i < binary.length; i++) bytes[i] = binary.charCodeAt(i)
  return { blob: new Blob([bytes], { type: mimeType }), ext: mimeType.split('/')[1] || 'jpg' }
}

// ── mapeo Postgres (snake_case) ↔ TypeScript (camelCase) ──
function dbToItem(row: Record<string, unknown>): Item {
  return {
    id:            row.id as string,
    name:          row.name as string,
    category:      row.category as Item['category'],
    photoBase64:   (row.photo_base64 as string | null) ?? null,
    photoUrl:      (row.photo_url as string | null) ?? undefined,
    buyPrice:      Number(row.buy_price),
    sellPriceEst:  Number(row.sell_price_est),
    sellPriceReal: row.sell_price_real != null ? Number(row.sell_price_real) : undefined,
    platform:      row.platform as Item['platform'],
    shippingEst:   Number(row.shipping_est),
    shippingReal:  row.shipping_real != null ? Number(row.shipping_real) : undefined,
    status:           row.status as Item['status'],
    notes:            (row.notes as string | null) ?? undefined,
    createdAt:        row.created_at as string,
    soldAt:           (row.sold_at as string | null) ?? undefined,
    successFeePaid:   (row.success_fee_paid as boolean) ?? false,
    successFeeAmount: row.success_fee_amount != null ? Number(row.success_fee_amount) : 0,
  }
}

const DEFAULT_PROFILE: UserProfile = { language: 'es', currency: 'EUR', plan: 'free', aiCredits: 20 }

interface Store {
  user:        User | null
  authReady:   boolean
  items:       Item[]
  profile:     UserProfile

  setUser:     (u: User | null) => void
  setReady:    (v: boolean) => void

  loadAll:     () => Promise<void>
  addItem:     (item: Omit<Item, 'id' | 'createdAt' | 'successFeePaid' | 'successFeeAmount'>) => Promise<Item>
  editItem:    (id: string, patch: Partial<Item>) => Promise<void>
  removeItem:  (id: string) => Promise<void>
  sellItem:    (id: string, price: number, shipping: number, platform?: Item['platform']) => Promise<void>
  updateProfile: (patch: UserProfilePatch) => Promise<void>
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
        ? { language: profileRow.language, currency: profileRow.currency, plan: profileRow.plan, stripeCustomerId: profileRow.stripe_customer_id ?? undefined, aiCredits: profileRow.ai_credits ?? 20 }
        : DEFAULT_PROFILE,
    })
  },

  async addItem(itemData: Omit<Item, 'id' | 'createdAt' | 'successFeePaid' | 'successFeeAmount'>) {
    const { user, items, profile } = get()
    if (!user) throw new Error('No auth')

    // Plan Free: máximo 5 artículos activos simultáneos
    if (profile.plan === 'free') {
      const activeCount = items.filter(i => i.status !== 'sold').length
      if (activeCount >= 5) throw new Error('slot_limit')
    }

    const id = nanoid()

    // Subir foto a Storage (nuevo comportamiento)
    let photoUrl: string | null = null
    if (itemData.photoBase64) {
      try {
        const { blob, ext } = base64ToBlob(itemData.photoBase64)
        const path = `${user.id}/${id}.${ext}`
        const { error: uploadError } = await supabase.storage
          .from('item-photos')
          .upload(path, blob, { upsert: true })
        if (!uploadError) {
          const { data: { publicUrl } } = supabase.storage
            .from('item-photos')
            .getPublicUrl(path)
          photoUrl = publicUrl
        }
      } catch {
        // Si falla el upload, continúa sin foto (no bloquea guardar)
      }
    }

    const row = {
      id,
      user_id:         user.id,
      name:            itemData.name,
      category:        itemData.category,
      photo_url:       photoUrl,
      buy_price:       itemData.buyPrice,
      sell_price_est:  itemData.sellPriceEst,
      platform:        itemData.platform,
      shipping_est:    itemData.shippingEst,
      status:          itemData.status,
      notes:           itemData.notes ?? null,
    }
    const { data, error } = await supabase.from('items').insert(row).select().single()
    if (error) throw error
    // Preservar base64 en memoria para mostrar preview inmediato sin re-fetch
    const newItem = { ...dbToItem(data), photoBase64: itemData.photoBase64 ?? null }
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
    if (patch.notes             !== undefined) dbPatch.notes              = patch.notes
    if (patch.soldAt            !== undefined) dbPatch.sold_at            = patch.soldAt
    if (patch.successFeePaid    !== undefined) dbPatch.success_fee_paid   = patch.successFeePaid
    if (patch.successFeeAmount  !== undefined) dbPatch.success_fee_amount = patch.successFeeAmount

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

  async updateProfile(patch: UserProfilePatch) {
    const { user } = get()
    if (!user) return
    const { data, error } = await supabase
      .from('profiles')
      .update(patch)
      .eq('id', user.id)
      .select()
      .single()
    if (error) throw error
    set({ profile: { language: data.language, currency: data.currency, plan: data.plan, stripeCustomerId: data.stripe_customer_id ?? undefined, aiCredits: data.ai_credits ?? get().profile.aiCredits } })
  },
}))
