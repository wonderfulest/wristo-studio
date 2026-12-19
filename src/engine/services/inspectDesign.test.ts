import { expect, it } from 'vitest'
import { inspectDesign } from './inspectDesign'

it('accepts current and legacy elements and rejects malformed data', () => {
  expect(
    inspectDesign(
      JSON.stringify({
        elements: [
          { id: 'a', type: 'time', x: 0 },
          { id: 'b', eleType: 'data', left: 0 }
        ]
      })
    )
  ).toEqual([])
  expect(inspectDesign('{')).toHaveLength(1)
  expect(inspectDesign({ elements: [{ id: 'a', eleType: 'data' }, { id: 'a', fontSize: -1 }, null] })).toHaveLength(5)
})
it('rejects blank coordinates and invalid opacity without rejecting transparent layers', () => {
  expect(
    inspectDesign({
      elements: [
        { id: 'a', eleType: 'rectangle', left: ' ', opacity: 1.5 },
        { id: 'b', eleType: 'text', opacity: 0 }
      ]
    })
  ).toEqual(['a · Invalid left', 'a · Invalid opacity'])
})
