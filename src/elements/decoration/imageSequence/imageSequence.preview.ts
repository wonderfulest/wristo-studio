import { watch } from 'vue'
import { useCanvasStore } from '@/stores/canvasStore'
import { useLayerStore } from '@/stores/layerStore'
import { DEFAULT_SEQUENCE_PLAYBACK, sequenceFrameAt } from './imageSequence.model'

type State = { images: HTMLImageElement[]; signature: string; index: number; elapsed: number; last: number; playing: boolean; ambient: boolean; loading: boolean }
const states = new WeakMap<object, State>()
const running = new Set<any>()
let raf = 0
let observedCanvas: any
let stopCanvasWatch: (() => void) | undefined
let detachCanvas: (() => void) | undefined
function draw(element: any, state: State, index: number) {
  const image = state.images[index]
  if (!image) return
  state.index = index
  const width = element.getScaledWidth?.() ?? element.frameWidth ?? element.width
  const height = element.getScaledHeight?.() ?? element.frameHeight ?? element.height
  element.setElement(image)
  element.set({ width: image.naturalWidth, height: image.naturalHeight,
    scaleX: width / image.naturalWidth,
    scaleY: height / image.naturalHeight })
  element.canvas?.requestRenderAll()
}
function schedule() {
  if (!raf && running.size && !document.hidden) raf = requestAnimationFrame(tick)
}
function tick(now: number) {
  raf = 0
  for (const element of running) {
    const state = states.get(element)!
    if (!element.canvas || element.canvas !== observedCanvas || !element.visible || !state.playing || state.ambient || !state.images.length) {
      running.delete(element); state.last = 0; continue
    }
    if (state.last) state.elapsed += now - state.last
    state.last = now
    const p = { ...DEFAULT_SEQUENCE_PLAYBACK, ...element.playback }
    const index = sequenceFrameAt(state.elapsed, state.images.length, p)
    if (index !== state.index) draw(element, state, index)
    if (!p.loop && index === state.images.length - 1) { state.playing = false; running.delete(element) }
  }
  schedule()
}
function observeCanvas() {
  if (stopCanvasWatch) return
  stopCanvasWatch = watch(() => useCanvasStore().canvas, (canvas) => {
    detachCanvas?.()
    running.clear()
    if (raf) cancelAnimationFrame(raf)
    raf = 0
    observedCanvas = canvas
    if (!canvas) return
    const added = ({ target }: any) => { if (target?.eleType === 'imageSequence') queueMicrotask(() => refreshImageSequencePreview(target)) }
    const removed = ({ target }: any) => { running.delete(target); states.delete(target); if (!running.size && raf) { cancelAnimationFrame(raf); raf = 0 } }
    canvas.on('object:added', added)
    canvas.on('object:removed', removed)
    detachCanvas = () => { canvas.off('object:added', added); canvas.off('object:removed', removed) }
    canvas.getObjects().forEach(target => added({ target }))
  }, { immediate: true, flush: 'sync' })
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      if (raf) cancelAnimationFrame(raf)
      raf = 0
      for (const element of running) states.get(element)!.last = 0
    } else schedule()
  })
}
export function refreshImageSequencePreview(element: any): void {
  observeCanvas()
  if (!element?.canvas || element.eleType !== 'imageSequence') return
  const p = { ...DEFAULT_SEQUENCE_PLAYBACK, ...element.playback }
  const signature = JSON.stringify(element.items ?? [])
  let state = states.get(element)
  if (!state || state.signature !== signature) {
    state = { images: [], signature, index: 0, elapsed: 0, last: 0, playing: true, ambient: false, loading: true }
    states.set(element, state)
    running.delete(element)
    const current = state
    Promise.all((element.items ?? []).map((item: any) => new Promise<HTMLImageElement>((resolve, reject) => {
      const image = new Image(); image.crossOrigin = 'anonymous'
      image.onload = () => resolve(image); image.onerror = () => reject(new Error('Unable to load sequence frame'))
      image.src = item.imageUrl
    }))).then(images => {
      if (states.get(element) !== current || !element.canvas) return
      current.images = images as HTMLImageElement[]; current.loading = false
      draw(element, current, 0)
      refreshImageSequencePreview(element)
    }).catch(error => { current.loading = false; console.warn('[ImageSequence]', error) })
  }
  const ambient = useLayerStore().previewMode === 'ambient'
  if (state.ambient && !ambient && p.restartOnWake) { state.elapsed = 0; state.index = 0; state.playing = true }
  state.ambient = ambient
  state.last = 0
  if (ambient) {
    running.delete(element)
    if (p.ambientMode === 'hide') element.set({ visible: false })
    else draw(element, state, p.ambientFrameIndex)
  } else if (element.visible && state.images.length) {
    draw(element, state, sequenceFrameAt(state.elapsed, state.images.length, p))
    if (state.playing) running.add(element)
    else running.delete(element)
  } else running.delete(element)
  if (!running.size && raf) { cancelAnimationFrame(raf); raf = 0 }
  schedule()
}
export function controlImageSequencePreview(element: any, command: 'play' | 'pause' | 'step'): void {
  refreshImageSequencePreview(element)
  const state = states.get(element)
  if (!state) return
  state.playing = command === 'play'
  if (command === 'step') {
    state.index = (state.index + 1) % Math.max(1, state.images.length)
    state.elapsed = state.index * ({ ...DEFAULT_SEQUENCE_PLAYBACK, ...element.playback }).frameDurationMs
    draw(element, state, state.index)
  } else if (command === 'play' && !element.playback?.loop && state.index === state.images.length - 1) state.elapsed = 0
  refreshImageSequencePreview(element)
}
