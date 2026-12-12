import { describe, expect, it } from 'vitest'
import { handSet, roles } from './handSet'

describe('hand sets', () => {
  const source = roles.map((eleType, assetId) => ({ eleType, assetId, imageUrl: eleType, centerX: 123 }))
  it('matches by role and excludes calibration and center caps', () => {
    expect(handSet([{ eleType: 'centerCap' }, ...source.slice().reverse()])).toEqual(
      roles.map((eleType, assetId) => ({ eleType, assetId, imageUrl: eleType })),
    )
  })
  it('rejects incomplete and ambiguous combinations', () => {
    expect(handSet(source.slice(1))).toBeNull()
    expect(handSet([...source, source[0]])).toBeNull()
    expect(handSet([...source.slice(0, 2), { eleType: 'secondHand' }])).toBeNull()
  })
})
