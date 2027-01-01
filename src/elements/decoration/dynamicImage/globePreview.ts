import { shallowRef, watch } from 'vue'
import { drawGlobe, type Position } from './gpsGlobe'

// Session-only. Neither coordinates nor the composited preview belong in the WRT.
export const previewPosition = shallowRef<Position | null>(null)
export const gpsStatus = shallowRef<'off' | 'waiting' | 'active' | 'failed'>('off')
let handle: number | undefined
let generation = 0
export function stopGps() {
  generation++
  if (handle !== undefined) navigator.geolocation.clearWatch(handle)
  handle = undefined
  previewPosition.value = null
  gpsStatus.value = 'off'
}
export function startGps() {
  stopGps()
  const current = generation
  gpsStatus.value = 'waiting'
  const fail = () => {
    if (current === generation) {
      stopGps()
      gpsStatus.value = 'failed'
    }
  }
  if (!navigator.geolocation) return fail()
  try {
    handle = navigator.geolocation.watchPosition(
      ({ coords }) => {
        if (current !== generation) return
        previewPosition.value = [coords.latitude, coords.longitude]
        gpsStatus.value = 'active'
      },
      (error) => {
        if (error.code === 1 || !previewPosition.value) fail()
      },
      { maximumAge: 60000, timeout: 15000 }
    )
  } catch {
    fail()
  }
}

const bound = new WeakSet<object>()
export function bindGlobe(image: any) {
  if (bound.has(image)) return
  bound.add(image)
  const original = image._render
  const caching = image.objectCaching
  image.objectCaching = false
  let frame: HTMLCanvasElement | undefined
  let request = 0
  // Fabric exports render into a different canvas. Only draw GPS on the live editor.
  image._render = function (ctx: CanvasRenderingContext2D) {
    if (frame && this.gpsGlobe && ctx.canvas === this.canvas?.lowerCanvasEl) {
      ctx.drawImage(frame, -this.width / 2, -this.height / 2, this.width, this.height)
    } else original.call(this, ctx)
  }
  const refresh = async () => {
    const id = ++request
    const pos = previewPosition.value
    if (!image.gpsGlobe || !pos) frame = undefined
    else {
      try {
        const result = await drawGlobe(pos)
        if (id !== request) return
        frame = result
      } catch {
        if (id !== request) return
        frame = undefined
      }
    }
    image.canvas?.requestRenderAll()
  }
  const unwatch = watch(previewPosition, refresh, { immediate: true, flush: 'sync' })
  const timer = setInterval(refresh, 60000)
  const dispose = image.on('removed', () => {
    ++request
    clearInterval(timer)
    unwatch()
    dispose()
    image._render = original
    image.objectCaching = caching
    bound.delete(image)
  })
}
