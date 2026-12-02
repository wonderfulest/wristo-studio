import { describe, expect, it } from 'vitest'
import { garminPriceTiers, normalizeGarminPrice } from './garminPriceTiers'

describe('Garmin USD tiers', () => {
  it('contains exactly the supplied 78 tiers', () => {
    expect(garminPriceTiers).toHaveLength(78)
    expect(new Set(garminPriceTiers).size).toBe(78)
    expect(garminPriceTiers.slice(0, 5)).toEqual([2, 2.25, 2.5, 2.75, 3])
    expect(garminPriceTiers.slice(32, 35)).toEqual([10, 11, 12])
    expect(garminPriceTiers.slice(-6)).toEqual([50, 60, 70, 80, 90, 100])
  })
  it('preserves a valid price and defaults unsupported prices to $2', () => {
    expect(normalizeGarminPrice(100)).toBe(100)
    expect(normalizeGarminPrice(2.39)).toBe(2)
    expect(normalizeGarminPrice(undefined)).toBe(2)
  })
})
