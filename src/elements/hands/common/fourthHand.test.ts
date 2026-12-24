import { expect, it } from 'vitest'
import { fourthAngle } from './fourthHand'
it('handles UTC rollover, fractional offsets, local minutes, progress and off', () => {
  const date = new Date('2026-01-01T23:30Z')
  expect(fourthAngle(0, date)).toBe(352.5)
  expect(fourthAngle(0, date, {city: 17, offsetMinutes: 345})).toBe(78.75)
  expect(fourthAngle(1, new Date(2026, 0, 1, 12, 30))).toBe(187.5)
  expect(fourthAngle(2, date, {}, 0)).toBe(210)
  expect(fourthAngle(3, date, {}, 123)).toBe(510)
  expect(fourthAngle(3, date)).toBeNull()
  expect(fourthAngle(5, new Date(2026, 0, 1))).toBe(0)
  expect(fourthAngle(5, new Date(2026, 0, 31))).toBeCloseTo(30 * 360 / 31)
  expect(fourthAngle(6, new Date(2026, 0, 4))).toBeCloseTo(6 * 360 / 7)
  expect(fourthAngle(6, new Date(2026, 0, 5))).toBe(0)
  expect(fourthAngle(4, date)).toBeNull()
})
