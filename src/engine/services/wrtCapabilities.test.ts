import { describe,it,expect } from 'vitest'
import { hasGoalProgressImages,validateWrtCapabilities } from './wrtCapabilities'
const config={elements:[{eleType:'dynamicImage',selectionMode:'goalProgress',goalProperty:'goal_1'}]}
describe('WRT goal-image version gate',()=>{
 it('requires v3 with the supported feature declaration',()=>{
  expect(hasGoalProgressImages(config)).toBe(true)
  expect(validateWrtCapabilities({version:2},config)).not.toEqual([])
  expect(validateWrtCapabilities({version:3},config)).not.toEqual([])
  expect(validateWrtCapabilities({version:3,requiredFeatures:['future-feature']},config)).not.toEqual([])
  expect(validateWrtCapabilities({version:3,requiredFeatures:['goal-progress-images-v1']},config)).toEqual([])
 })
 it('retains old expression packages without raising their version',()=>{
  expect(hasGoalProgressImages({elements:[{eleType:'dynamicImage',selectionMode:'expression',goalProperty:'goal_1'}]})).toBe(false)
  expect(validateWrtCapabilities({version:2},{elements:[]})).toEqual([])
 })
})
it('requires explicit bitmap data support without affecting ordinary data', () => {
 const bitmap = { elements: [{ eleType: 'data', fontRenderType: 'bitmap' }] }
 expect(validateWrtCapabilities({ version: 2 }, bitmap)).not.toEqual([])
 expect(validateWrtCapabilities({ version: 3, requiredFeatures: ['bitmap-data-v1'] }, bitmap)).toEqual([])
 expect(validateWrtCapabilities({ version: 2 }, { elements: [{ eleType: 'data' }] })).toEqual([])
})

it('requires driven hand support and a valid progress arc reference', () => {
  const hand = { eleType: 'rotatingHand', id: 'hand', handDrive: { kind: 'ring', ringId: 'arc' } }
  const project = { elements: [hand, { eleType: 'goalArc', id: 'arc' }] }
  const manifest = { version: 3, requiredFeatures: ['rotating-hand-drive-v1'] }
  expect(validateWrtCapabilities(manifest, project)).toEqual([])
  expect(validateWrtCapabilities({ version: 2 }, project)).not.toEqual([])
  expect(validateWrtCapabilities(manifest, { elements: [hand] })).not.toEqual([])
})
