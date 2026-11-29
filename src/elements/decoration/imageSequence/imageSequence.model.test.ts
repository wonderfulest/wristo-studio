import { describe, expect, it } from 'vitest'
import { DEFAULT_SEQUENCE_PLAYBACK as playback, naturalFrameOrder, sequenceFrameAt, validateImageSequence } from './imageSequence.model'
import { decodeImageSequence, encodeImageSequence } from './imageSequence.encoder'
import { validateImageSequenceAssets } from './imageSequence.assets'
const config = { eleType: 'imageSequence' as const, id: 'seq', left: 10, top: 20, originX: 'center' as const, originY: 'center' as const, width: 30, height: 40, rotation: 12,
  playback: { ...playback }, items: [{ id: '1', imageUrl: 'one.png', assetId: 12 }, { id: '2', imageUrl: 'two.png' }] }
describe('sequence contract', () => {
  it('roundtrips ordered assets and playback without transient preview fields', () => {
    const runtime = decodeImageSequence(config) as any
    runtime.imageUrl = 'two.png'; runtime.currentFrameIndex = 1
    expect(encodeImageSequence(runtime)).toEqual(config)
  })
  it('allows empty editor drafts only', () => {
    expect(validateImageSequence({ ...config, items: [] }, true)).toEqual([])
    expect(validateImageSequence({ ...config, items: [] })).not.toEqual([])
  })
  it('rejects malformed or unsupported playback and duplicate frames', () => {
    for (const frameDurationMs of [0, 124, 125.5, 60001, NaN]) expect(validateImageSequence({ ...config, playback: { ...playback, frameDurationMs } })).not.toEqual([])
    expect(validateImageSequence({ ...config, items: [config.items[0], config.items[0]] })).not.toEqual([])
    expect(validateImageSequence({ ...config, playback: { ...playback, ambientFrameIndex: 2 } })).not.toEqual([])
    expect(validateImageSequence(config)).toEqual([])
  })
  it('sorts filenames naturally and advances at 125 ms, loops or holds last frame', () => {
    expect(naturalFrameOrder(['f10.png','f2.png','f1.png'].map(name => ({ name }))).map(file => file.name)).toEqual(['f1.png','f2.png','f10.png'])
    expect([0,124,125,250,375].map(time => sequenceFrameAt(time, 3, playback))).toEqual([0,0,1,2,0])
    expect(sequenceFrameAt(10000, 3, { ...playback, loop: false })).toBe(2)
  })
})
function png(width: number, height: number) { const bytes = new Uint8Array(24); bytes.set([137,80,78,71,13,10,26,10]); bytes.set([73,72,68,82],12); const view = new DataView(bytes.buffer); view.setUint32(16,width); view.setUint32(20,height); return new Blob([bytes]) }
it('validates actual PNG format and equal source dimensions', async () => {
  await expect(validateImageSequenceAssets([config], async () => png(30,40))).resolves.toBeUndefined()
  await expect(validateImageSequenceAssets([config], async url => png(url === 'one.png' ? 30 : 31,40))).rejects.toThrow('identical dimensions')
  await expect(validateImageSequenceAssets([config], async () => new Blob(['<svg/>']))).rejects.toThrow('PNG')
})
