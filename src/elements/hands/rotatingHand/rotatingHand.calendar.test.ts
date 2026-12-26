import { describe, expect, it } from 'vitest'
import { calendarAngle, toRotatingHandRenderAngle } from './rotatingHand.math'
import { encodeRotatingHand, decodeRotatingHand } from './rotatingHand.encoder'
import { setSimulatedTime, getSimulatedNow } from '@/engine/simulator/simulatedClock'

describe('local calendar hands', () => {
  it('matches every tick including Sunday, December, leap day and the 31st', () => {
    for (let i = 0; i < 31; i++) {
      const date = new Date(2024, 0, 1 + i)
      expect(toRotatingHandRenderAngle(calendarAngle('date', date, 270, false))).toBeCloseTo(i * 360 / 31)
      expect(toRotatingHandRenderAngle(calendarAngle('weekday', date, 270, false))).toBeCloseTo(((i + 1) % 7) * 360 / 7)
    }
    for (let i = 0; i < 12; i++) {
      expect(toRotatingHandRenderAngle(calendarAngle('month', new Date(2024, i, 1), 300, false))).toBe((i + 1) * 30 % 360)
    }
    expect(calendarAngle('date', new Date(2024, 1, 29), 0, true)).toBeCloseTo(360 * 3 / 31)
  })

  it('restores the source and computes a fresh angle on import', () => {
    const now = getSimulatedNow()
    try {
      const config = encodeRotatingHand({ calendarSource: 'month', startAngle: 300, centerX: 228, centerY: 329 } as any)
      setSimulatedTime(new Date(2026, 11, 31, 23, 59))
      expect(decodeRotatingHand(config)).toMatchObject({ calendarSource: 'month', angle: 0, top: 329 })
      setSimulatedTime(new Date(2027, 0, 1))
      expect(decodeRotatingHand(config)).toMatchObject({ angle: 30 })
    } finally {
      setSimulatedTime(now)
    }
  })
})
