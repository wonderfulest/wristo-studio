import { describe, expect, it } from 'vitest'
import { normalizeDisplayStates } from './displayStates'
import { TimeFormatConstants as Time } from '@/config/elements/options/timeFormats'

describe('element ambient defaults', () => {
  it.each([Time.HH_MM, Time.HH, Time.MM, Time.HH_COLON, Time.COLON_MM, Time.H10, Time.H, Time.M10, Time.M, Time.COLON])('shows hour/minute format %s', formatter => {
    expect(normalizeDisplayStates(undefined, { eleType: 'time', formatter })).toEqual({ active: true, ambient: true })
  })
  it.each([Time.HH_MM_SS, Time.SS, Time.A, Time.a, Time.HOUR_FORMAT])('hides other time format %s', formatter => {
    expect(normalizeDisplayStates(undefined, { eleType: 'time', formatter })).toEqual({ active: true, ambient: false })
  })
  it.each(['date', 'hourHand', 'minuteHand'])('shows %s', eleType => {
    expect(normalizeDisplayStates(undefined, { eleType }).ambient).toBe(true)
  })
  it.each(['secondHand', 'centerCap', 'image', 'background', 'data', 'icon', 'text', 'rectangle', 'dynamicImage', 'imageSequence'])('hides %s', eleType => {
    expect(normalizeDisplayStates(undefined, { eleType })).toEqual({ active: true, ambient: false })
  })
  it('keeps explicit settings and fills only missing fields', () => {
    expect(normalizeDisplayStates({ ambient: true }, { eleType: 'image' })).toEqual({ active: true, ambient: true })
    expect(normalizeDisplayStates({ active: false, ambient: false }, { eleType: 'date' })).toEqual({ active: false, ambient: false })
    expect(normalizeDisplayStates({ active: false }, { eleType: 'date' })).toEqual({ active: false, ambient: true })
  })
})
