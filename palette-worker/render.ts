import { pauseSimulatedClock, setSimulatedTime } from '@/engine/simulator/simulatedClock'
import { waitForBitmapPreviews } from '@/composables/useGarminSystemFont'
import { useDataCatalogStore, validateDataCatalog } from '@/stores/dataCatalogStore'
import { createPinia, setActivePinia } from 'pinia'
import { ref } from 'vue'
import { Canvas, FabricImage } from 'fabric'
import { useBaseStore } from '@/stores/baseStore'
import { loadPlugins } from '@/engine/plugins'
import { useDesignLoader } from '@/views/design/useDesignLoader'
import { VISUAL_THEME_COLOR_BINDINGS } from '@/engine/services/visualThemeElementFields'
import { applyVisualThemeElementPatch } from '@/engine/services/visualThemeElementUpdater'
import { restoreDesignAssetBundle } from '@/engine/services/designAssetBundleService'
import '@/assets/iconfont/iconfont.css'

function encode(bytes: Uint8Array) {
  let text = ''
  for (let i = 0; i < bytes.length; i += 8192) text += String.fromCharCode(...bytes.subarray(i, i + 8192))
  return btoa(text)
}

// Each mask consists of little-endian (rgbOffset:uint32, length:uint16, coverage:length).
function spans(base: Uint8Array, white: Uint8Array) {
  const bytes: number[] = []
  let header = 0, length = 0
  // Store channel coverage separately for subpixel text antialiasing.
  for (let i = 0; i < base.length; i++) {
    const delta = white[i]-base[i]
    if (delta < -2) throw Error('Non-monotonic layer at '+i)
    if (delta <= 0) { length = 0; continue }
    if (!length || length === 65535) {
      const p = i
      header = bytes.length
      bytes.push(p & 255, p >> 8 & 255, p >> 16, 0, 0, 0)
      length = 0
    }
    bytes.push(delta)
    length++
    bytes[header+4] = length & 255
    bytes[header+5] = length >> 8
  }
  return encode(Uint8Array.from(bytes))
}

async function render({ config, keys, assetBundleUrl, catalog }: any) {
  setActivePinia(createPinia())
  // Hand timers keep firing during mask extraction. All passes must share one pose.
  pauseSimulatedClock()
  const pose = new Date()
  pose.setHours(10, 10, 30, 0)
  setSimulatedTime(pose)
  loadPlugins()
  if (catalog) useDataCatalogStore().snapshot = validateDataCatalog(catalog)
  const canvas = new Canvas('dial', { width:454, height:454, enableRetinaScaling:false })
  useBaseStore().setCanvas(canvas as any)
  const loader = useDesignLoader({canvasRef:ref(null), waitCanvasReady:async () => {},
    translate:key => key, redirectToDesigns:() => { throw Error('Invalid design') }})
  const restored = await restoreDesignAssetBundle(config, {assetBundleUrl})
  if (!await loader.applyRuntimeDesignConfig(structuredClone(restored), 0)) throw Error('Load failed')
  await document.fonts.ready
  const fields = new Map<string, [string, number][]>()
  const tickMasks = new Map<string, CanvasRenderingContext2D>()
  const ids = new Set<string>()
  for (const element of config.elements) {
    if (element.id == null || ids.has(String(element.id))) throw Error('Ambiguous element ID')
    ids.add(String(element.id))
    if (element.displayStates?.active === false) continue
    // Studio preserves dial artwork. Garmin uses only the alpha of explicitly bound ticks.
    if ((element.eleType === 'tick12' || element.eleType === 'tick60') && keys.includes(element.fillProperty)) {
      const live = canvas.getObjects().find((obj:any) => String(obj.id) === String(element.id))
      if (!(live instanceof FabricImage)) throw Error('Missing tick mask')
      const mask = document.createElement('canvas')
      mask.width = live.width
      mask.height = live.height
      const tint = mask.getContext('2d')!
      tint.drawImage(live.getElement(), 0, 0, mask.width, mask.height)
      tint.globalCompositeOperation = 'source-in'
      live.setElement(mask)
      tickMasks.set(String(element.id), tint)
    }
    const bindings: [string, number][] = []
    for (const [field, property] of VISUAL_THEME_COLOR_BINDINGS) {
      const slot = keys.indexOf(element[property])
      if (slot >= 0) bindings.push([field, slot])
    }
    if (bindings.length) fields.set(String(element.id), bindings)
  }
  const out = document.createElement('canvas')
  out.width = out.height = 454
  const ctx = out.getContext('2d', {willReadFrequently:true})!
  async function frame(active: number) {
    for (const [id, bindings] of fields) {
      const live = canvas.getObjects().find((obj:any) => String(obj.id) === id)
      if (!live) throw Error('Missing bound element')
      const patch = Object.fromEntries(bindings.map(([field,slot]) => [field, slot === active ? '#ffffff' : '#000000']))
      const tint = tickMasks.get(id)
      if (tint) {
        tint.fillStyle = patch.fill
        tint.fillRect(0, 0, tint.canvas.width, tint.canvas.height)
        live.dirty = true
      } else {
        await applyVisualThemeElementPatch(live, patch, {persist:false})
      }
    }
    await waitForBitmapPreviews()
    await document.fonts.ready
    await new Promise(resolve => requestAnimationFrame(resolve))
    canvas.renderAll()
    ctx.fillStyle = 'black'
    ctx.fillRect(0,0,454,454)
    // Fabric export omits editor selection handles even if a plugin selected an object.
    ctx.drawImage(canvas.toCanvasElement(),0,0)
    const pixels = ctx.getImageData(0,0,454,454).data
    const rgb = new Uint8Array(454*454*3)
    for (let i=0,j=0; i<pixels.length; i+=4) {
      rgb[j++] = pixels[i]; rgb[j++] = pixels[i+1]; rgb[j++] = pixels[i+2]
    }
    return rgb
  }
  const base = await frame(-1)
  const layers = keys.map(() => '')
  for (const slot of new Set([...fields.values()].flat().map(pair => pair[1]))) {
    layers[slot] = spans(base, await frame(slot))
  }
  if (encode(await frame(-1)) !== encode(base)) throw Error('Unstable preview')
  return {base:encode(base), layers}
}
Object.assign(window, {renderPalette:render})
