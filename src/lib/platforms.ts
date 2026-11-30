import type { BenefitCalc, PlatformConfig, PlatformId } from '../types'

export const PLATFORMS: PlatformConfig[] = [
  {
    id: 'wallapop',
    nameEs: 'Wallapop',
    nameEn: 'Wallapop',
    commissionRate: 10,
    fixedFee: 0,
    color: '#00c2a8',
    country: 'ES',
  },
  {
    id: 'vinted',
    nameEs: 'Vinted',
    nameEn: 'Vinted',
    commissionRate: 5,
    fixedFee: 0.70,
    color: '#09b1ba',
    country: 'EU',
  },
  {
    id: 'ebay',
    nameEs: 'eBay España',
    nameEn: 'eBay Spain',
    commissionRate: 12.9,
    fixedFee: 0,
    color: '#e53238',
    country: 'ES',
  },
  {
    id: 'milanuncios',
    nameEs: 'Milanuncios',
    nameEn: 'Milanuncios',
    commissionRate: 0,
    fixedFee: 0,
    color: '#ff6600',
    country: 'ES',
  },
  {
    id: 'depop',
    nameEs: 'Depop',
    nameEn: 'Depop',
    commissionRate: 10,
    fixedFee: 0,
    color: '#ff2300',
    country: 'EU',
  },
  {
    id: 'facebook',
    nameEs: 'Facebook Marketplace',
    nameEn: 'Facebook Marketplace',
    commissionRate: 0,
    fixedFee: 0,
    color: '#1877f2',
    country: 'EU',
  },
]

export function getPlatform(id: PlatformId): PlatformConfig {
  return PLATFORMS.find(p => p.id === id) ?? PLATFORMS[0]
}

export function calcBenefit(
  sellPrice: number,
  buyPrice: number,
  platformId: PlatformId,
  shipping: number,
  customCommission?: number,
  customFixedFee?: number,
): BenefitCalc {
  const platform = getPlatform(platformId)
  const rate = customCommission ?? platform.commissionRate
  const fixed = customFixedFee ?? platform.fixedFee

  const commission = (sellPrice * rate) / 100
  const fixedFee = fixed
  const totalFees = commission + fixedFee + shipping
  const netProfit = sellPrice - buyPrice - totalFees
  const margin = sellPrice > 0 ? (netProfit / sellPrice) * 100 : 0

  return { commission, fixedFee, totalFees, netProfit, margin }
}

export function formatCurrency(amount: number, currency = 'EUR'): string {
  return new Intl.NumberFormat('es-ES', {
    style: 'currency',
    currency,
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  }).format(amount)
}
