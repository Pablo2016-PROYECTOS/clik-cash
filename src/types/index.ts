export type ItemStatus = 'available' | 'reserved' | 'sold'

export type PlatformId = 'wallapop' | 'vinted' | 'ebay' | 'milanuncios' | 'depop' | 'facebook'

export type Category = 'ropa' | 'electronica' | 'hogar' | 'juguetes' | 'deporte' | 'libros' | 'otro'

export type Currency = 'EUR' | 'USD' | 'GBP'

export type Plan = 'free' | 'pro' | 'business'

export interface AiSuggestion {
  name: string
  category: Category
  priceMin: number
  priceMax: number
  platform: PlatformId
  reasoning: string
}

export interface Item {
  id: string
  name: string
  category: Category
  photoBase64: string | null  // legacy: artículos antiguos guardados en DB
  photoUrl?: string           // nuevo: artículos subidos a Supabase Storage
  buyPrice: number
  sellPriceEst: number
  sellPriceReal?: number
  platform: PlatformId
  shippingEst: number
  shippingReal?: number
  status: ItemStatus
  aiSuggestion?: AiSuggestion
  notes?: string
  createdAt: string
  soldAt?: string
  successFeePaid: boolean     // comisión de venta pagada a ClikCash
  successFeeAmount: number    // importe cobrado (€)
}

export interface UserProfile {
  language: 'es' | 'en'
  currency: Currency
  plan: Plan
  stripeCustomerId?: string
  aiCredits: number    // créditos de IA disponibles (solo relevante en plan free)
}

// Solo estos campos puede actualizar el usuario desde el cliente.
// plan y stripeCustomerId son de solo lectura para el usuario (los gestiona el webhook de Stripe).
export type UserProfilePatch = Partial<Pick<UserProfile, 'language' | 'currency'>>

export interface PlatformConfig {
  id: PlatformId
  nameEs: string
  nameEn: string
  commissionRate: number  // porcentaje 0-100
  fixedFee: number        // tarifa fija en EUR
  color: string           // color hex para gráficos
  country: string
}

export interface BenefitCalc {
  commission: number
  fixedFee: number
  totalFees: number
  netProfit: number
  margin: number  // porcentaje
}

export interface ListingResult {
  wallapop:    { title: string; description: string }
  vinted:      { title: string; description: string; hashtags: string[] }
  ebay:        { title: string; description: string }
  milanuncios: { title: string; description: string }
}

export interface MarketScanResult {
  query: string
  wallapop: {
    count: number
    avgPrice: number
    minPrice: number
    maxPrice: number
    sample?: Array<{ title: string; price: number }>
  } | null
  ebay: {
    activeCount: number
    activeAvgPrice: number
    activeMinPrice: number
    activeMaxPrice: number
  } | null
  recommendation: {
    optimalPrice: number
    bestPlatform: string
    reasoning: string
    trend: 'subiendo' | 'estable' | 'bajando'
    confidence: 'alta' | 'media' | 'baja'
  } | null
}
