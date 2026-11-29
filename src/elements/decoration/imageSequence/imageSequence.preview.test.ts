import { expect, it, vi } from 'vitest'
import { shallowReactive } from 'vue'
const mocks = vi.hoisted(() => ({ store: null as any, layer: { previewMode: 'active' } }))
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => mocks.store }))
vi.mock('@/stores/layerStore', () => ({ useLayerStore: () => mocks.layer }))
import { controlImageSequencePreview, refreshImageSequencePreview } from './imageSequence.preview'
import { DEFAULT_SEQUENCE_PLAYBACK } from './imageSequence.model'
it('shares one RAF, supports play/pause/step and ambient/wake, and cleans up hidden/removed canvases', async () => {
  const frames = new Map<number, FrameRequestCallback>(); let id = 0
  vi.stubGlobal('requestAnimationFrame', (callback: FrameRequestCallback) => { frames.set(++id, callback); return id })
  vi.stubGlobal('cancelAnimationFrame', (key: number) => frames.delete(key))
  vi.stubGlobal('document', { hidden: false, addEventListener: vi.fn() })
  vi.stubGlobal('Image', class { naturalWidth = 10; naturalHeight = 10; onload?: () => void; set src(_value: string) { queueMicrotask(() => this.onload?.()) } })
  const handlers: Record<string, Function> = {}
  const canvas: any = { on: (name: string, fn: Function) => { handlers[name] = fn }, off: vi.fn(), getObjects: () => [], requestRenderAll: vi.fn() }
  mocks.store = shallowReactive({ canvas })
  const make = () => ({ canvas, visible: true, eleType: 'imageSequence', width: 10, height: 10, frameWidth: 20, frameHeight: 20,
    playback: { ...DEFAULT_SEQUENCE_PLAYBACK }, items: [{ id:'a', imageUrl:'a.png' }, { id:'b', imageUrl:'b.png' }],
    set(patch: any) { Object.assign(this, patch) }, setElement: vi.fn() })
  const a = make(), b = make()
  refreshImageSequencePreview(a); refreshImageSequencePreview(b)
  await new Promise(resolve => setTimeout(resolve, 0))
  expect(frames.size).toBe(1)
  const tick = (time: number) => { const [key, callback] = [...frames][0]; frames.delete(key); callback(time) }
  tick(1000); tick(1125)
  expect(a.setElement.mock.calls.at(-1)![0]).not.toBe(a.setElement.mock.calls[0][0])
  // Live Fabric resize must survive the next animation frame before modified fires.
  ;(a as any).getScaledWidth = () => 35
  ;(a as any).getScaledHeight = () => 45
  tick(1250)
  expect(a).toMatchObject({ scaleX: 3.5, scaleY: 4.5 })
  const second = a.setElement.mock.calls.at(-1)![0]
  controlImageSequencePreview(a, 'pause'); const calls = a.setElement.mock.calls.length
  tick(1375); expect(a.setElement).toHaveBeenCalledTimes(calls)
  controlImageSequencePreview(a, 'step'); expect(a.setElement.mock.calls.at(-1)![0]).not.toBe(second)
  mocks.layer.previewMode = 'ambient'; refreshImageSequencePreview(a); refreshImageSequencePreview(b)
  expect(frames.size).toBe(0)
  mocks.layer.previewMode = 'active'; refreshImageSequencePreview(a); refreshImageSequencePreview(b)
  expect(frames.size).toBe(1)
  a.visible = false; b.visible = false; tick(1500); expect(frames.size).toBe(0)
  a.visible = true; refreshImageSequencePreview(a); expect(frames.size).toBe(1)
  handlers['object:removed']({ target: a }); expect(frames.size).toBe(0)
  b.visible = true; refreshImageSequencePreview(b); expect(frames.size).toBe(1)
  mocks.store.canvas = null; expect(frames.size).toBe(0); expect(canvas.off).toHaveBeenCalled()
  vi.unstubAllGlobals()
})
