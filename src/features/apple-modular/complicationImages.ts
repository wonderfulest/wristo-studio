import images from './complicationImages.json'
import type { ComplicationFamily } from './systemComplications'
const catalog = images as Record<string, Partial<Record<'round' | 'rectangle' | 'xlarge', { file: string; sha256: string }>>>
export function complicationImageUrl(id: string | undefined, family: ComplicationFamily | undefined): string | undefined {
  const shape = family === 'rectangular' ? 'rectangle' : family === 'extraLarge' ? 'xlarge' : family === 'circular' || family === 'corner' || family === 'bezel' ? 'round' : undefined
  const asset = id && shape ? catalog[id]?.[shape] : undefined
  return asset ? `https://cdn.wristo.io/img/native-complications/${asset.file}?v=${asset.sha256.slice(0, 12)}` : undefined
}
/** CORS-enabled loading prevents saved previews from tainting the canvas. Never block export on a missing image. */
export function loadComplicationImage(url: string): Promise<HTMLImageElement | undefined> {
  return new Promise((resolve) => {
    const image = new Image()
    const finish = (value?: HTMLImageElement) => {
      clearTimeout(timer)
      image.onload = null
      image.onerror = null
      resolve(value)
    }
    const timer = setTimeout(() => finish(), 5000)
    image.crossOrigin = 'anonymous'
    image.onload = () => finish(image)
    image.onerror = () => finish()
    image.src = url
  })
}
