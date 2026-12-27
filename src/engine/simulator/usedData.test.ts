import { describe, expect, it } from 'vitest'
import { collectUsedData } from './usedData'

describe('watch face simulator inventory', () => {
  it('merges native data with template, visibility and dynamic images by source', () => {
    const rows = collectUsedData([
      { id: '1', name: 'Pulse', config: { eleType: 'data' }, binding: { key: 'hr', simulated: true } },
      { id: '2', name: 'Pulse', config: { textTemplate: '(ds9) + (ds9)', visibility: { expression: { source: '(tm9) % 2 == 1' } } } },
      { id: '3', name: 'Icon', config: { items: [{ expression: { ast: { type: 'token', tokenId: 'sensor.heartRate' } } }] } },
      { id: '4', name: 'Seconds', config: { eleType: 'time', formatter: 4 } },
    ])
    expect(rows.map(r => r.key)).toEqual(['hr', 'time.second'])
    expect(rows.map(r => [...r.layers.keys()])).toEqual([['1', '2', '3'], ['2', '4']])
  })
  it('includes the editable parent of derived fields and ignores quoted labels', () => {
    const rows = collectUsedData([{ id: 'a', name: 'A', config: { textTemplate: '"(ds9)" + (ds3.1)' } }])
    expect(rows.map(r => r.key)).toEqual(['battery', 'system.battery.stage'])
    expect(collectUsedData([])).toEqual([])
  })
})
