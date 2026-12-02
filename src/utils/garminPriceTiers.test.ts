import { describe, expect, it } from 'vitest'
import { garminPriceTiers, normalizeGarminPrice } from './garminPriceTiers'

// Wonderful pricingModels response, 2026-12-02 (USD).
const officialTiers = [1.99, 2.25, 2.49, 2.75, 2.99, 3.25, 3.49, 3.75, 3.99, 4.25, 4.49, 4.75, 4.99, 5.25, 5.49, 5.75, 5.99, 6.25, 6.49, 6.75, 6.99, 7.25, 7.49, 7.75, 7.99, 8.25, 8.49, 8.75, 8.99, 9.25, 9.49, 9.75, 9.99, 10.99, 11.99, 12.99, 13.99, 14.99, 15.99, 16.99, 17.99, 18.99, 19.99, 20.99, 21.99, 22.99, 23.99, 24.99, 25.99, 26.99, 27.99, 28.99, 29.99, 30.99, 31.99, 32.99, 33.99, 34.99, 35.99, 36.99, 37.99, 38.99, 39.99, 40.99, 41.99, 42.99, 43.99, 44.99, 45.99, 46.99, 47.99, 48.99, 49.99, 59.99, 69.99, 79.99, 89.99, 99.99]

describe('shared Garmin and WPay USD tiers', () => {
  it('offers exactly the prices accepted by Garmin', () => {
    expect(garminPriceTiers).toEqual(officialTiers)
  })
  it('preserves supported prices and defaults new unsupported selections to $1.99', () => {
    for (const price of officialTiers) expect(normalizeGarminPrice(price)).toBe(price)
    for (const price of [19, 100, 2.39, undefined, null, NaN]) expect(normalizeGarminPrice(price)).toBe(1.99)
  })
})
