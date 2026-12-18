import { expect, it } from 'vitest'
import { garminPriceTiers, normalizeGarminPrice } from './garminPriceTiers'

it('offers exactly nine single-face prices', () => {
  expect(garminPriceTiers).toEqual([0.99, 1.49, 1.99, 2.49, 2.99, 3.49, 3.99, 4.99, 5.99])
  for (const price of garminPriceTiers) expect(normalizeGarminPrice(price)).toBe(price)
})
it('uses nearest cents, breaks ties down and defaults missing prices to 1.99', () => {
  for (const price of [undefined, null, NaN, 0]) expect(normalizeGarminPrice(price)).toBe(1.99)
  expect(normalizeGarminPrice(2.39)).toBe(2.49)
  expect(normalizeGarminPrice(2.24)).toBe(1.99)
  expect(normalizeGarminPrice(4.49)).toBe(3.99)
  expect(normalizeGarminPrice(20)).toBe(5.99)
})
