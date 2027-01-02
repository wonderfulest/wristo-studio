import { expect, it } from 'vitest'
import { numericExpression, parseArcFormula } from '@/engine/expression/arcFormula'
import { ringPose, variableAngle } from './handDrive'
import { decodeRotatingHand, encodeRotatingHand } from './rotatingHand.encoder'

const drive = { kind: 'ring', ringId: 'seconds', angleOffset: 0, radialOffset: 0 } as const
const arc = { left: 227, top: 227, radius: 130, startAngle: 270, endAngle: 270,
  counterClockwise: false, progress: 0.25 } as any
it('tracks both directions, moved centers and offsets', () => {
  expect(ringPose(drive, arc, {})).toMatchObject({ left: 357, top: 227 })
  expect(ringPose({ ...drive, radialOffset: 3 }, { ...arc, left: 200, counterClockwise: true }, {})?.left).toBeCloseTo(67)
  expect(ringPose({ ...drive, angleOffset: 90 }, arc, {})?.top).toBeCloseTo(357)
})
it('tracks the formula across a minute boundary and preserves the link', () => {
  const ring = { ...arc, arcFormula: parseArcFormula({start:'270', end:'270 + (tm9) * 6'}, 0) }
  for (const second of [0, 15, 30, 45, 59, 0]) {
    expect(ringPose(drive, ring, {'time.second':second})?.angle).toBe(second * 6)
  }
  const hand = encodeRotatingHand({ id: 'h', handDrive: drive } as any)
  expect(encodeRotatingHand(decodeRotatingHand(hand) as any).handDrive).toEqual(drive)
})
it('handles variable ranges and missing data', () => {
  const variable = {kind:'variable', variable:numericExpression('(tm9)'), min:0, max:60} as const
  const hand = {...arc, endAngle:630, outOfRangeBehavior:'hide'}
  expect(variableAngle(variable, hand, {'time.second':15})).toBe(90)
  expect(variableAngle(variable, hand, {})).toBeNull()
  expect(variableAngle({...variable, max:0}, hand, {'time.second':1})).toBeNull()
})
