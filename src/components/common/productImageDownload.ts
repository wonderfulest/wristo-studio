import JSZip from 'jszip'
import type { ImageFormatSize } from '@/types/api/image'
import type { ProductImageItem } from '@/types/product'

export type ProductImageDownloadMode = 'thumbnail' | 'original' | 'all'

export interface ProductImageDownloadEntry {
  url: string
  path: string
}

export interface ProductImageArchiveResult {
  blob: Blob | null
  downloaded: number
  failed: number
}

const extensionFrom = (url: string, mime = ''): string | null => {
  if (!url.trim()) return null
  let pathname: string
  try {
    pathname = new URL(url, 'http://localhost').pathname
  } catch {
    return null
  }
  const extension = pathname.match(/\.([a-z0-9]+)$/i)?.[1]
  if (extension) return extension.toLowerCase()
  return mime.split('/')[1]?.replace('jpeg', 'jpg') || 'bin'
}

const normalizedFolder = (item: ProductImageItem): 'product' | 'social' =>
  item.type === 'product' ? 'product' : 'social'

const originalSource = (item: ProductImageItem): ImageFormatSize | null => {
  const url = item.downloadUrl || item.image?.url || item.imageUrl
  return url ? { url, mime: item.image?.mime } : null
}

const thumbnailSource = (item: ProductImageItem): ImageFormatSize | null => {
  const thumbnail = item.image?.formats?.thumbnail
  if (thumbnail?.url) return thumbnail
  const url = item.previewUrl || item.image?.previewUrl || item.imageUrl
  return url ? { url } : null
}

const planDownloads = (
  items: ProductImageItem[],
  mode: ProductImageDownloadMode,
) => {
  const entries: ProductImageDownloadEntry[] = []
  let failed = 0
  items.forEach((item, index) => {
    const folder = normalizedFolder(item)
    const prefix = `${String(index + 1).padStart(2, '0')}-${item.id}`
    const sources: Array<[string, ImageFormatSize]> = []

    if (mode === 'thumbnail') {
      const source = thumbnailSource(item)
      if (source) sources.push(['thumbnail', source])
    } else {
      const source = originalSource(item)
      if (source) sources.push(['original', source])
      if (mode === 'all') {
        for (const [name, value] of Object.entries(item.image?.formats || {})) {
          if (value?.url) sources.push([name, value])
        }
      }
    }

    const seenUrls = new Set<string>()
    if (sources.length === 0) failed++
    for (const [name, source] of sources) {
      if (seenUrls.has(source.url)) continue
      seenUrls.add(source.url)
      const extension = extensionFrom(source.url, source.mime)
      if (!extension) {
        failed++
        continue
      }
      const path = mode === 'all'
        ? `${folder}/${prefix}/${name}.${extension}`
        : `${folder}/${prefix}-${name}.${extension}`
      entries.push({ url: source.url, path })
    }
  })
  return { entries, failed }
}

export const createProductImageDownloadEntries = (
  items: ProductImageItem[],
  mode: ProductImageDownloadMode,
): ProductImageDownloadEntry[] => planDownloads(items, mode).entries

const fetchImage = async ({ url }: ProductImageDownloadEntry): Promise<ArrayBuffer | null> => {
  const controller = new AbortController()
  const timeout = setTimeout(() => controller.abort(), 30_000)
  try {
    const response = await fetch(url, { signal: controller.signal })
    if (!response.ok) return null
    const data = await response.arrayBuffer()
    return data.byteLength ? data : null
  } catch {
    return null
  } finally {
    clearTimeout(timeout)
  }
}

export const buildProductImageArchive = async (
  items: ProductImageItem[],
  mode: ProductImageDownloadMode,
): Promise<ProductImageArchiveResult> => {
  const zip = new JSZip()
  const { entries, failed } = planDownloads(items, mode)
  let downloaded = 0
  const batchSize = 4
  for (let offset = 0; offset < entries.length; offset += batchSize) {
    const batch = entries.slice(offset, offset + batchSize)
    const files = await Promise.all(batch.map(fetchImage))
    files.forEach((data, index) => {
      if (!data) return
      zip.file(batch[index].path, data)
      downloaded++
    })
  }

  return {
    blob: downloaded > 0 ? await zip.generateAsync({ type: 'blob' }) : null,
    downloaded,
    failed: failed + entries.length - downloaded,
  }
}

export const saveProductImageArchive = (blob: Blob, appId: number): void => {
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `${appId}-product-images.zip`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  window.setTimeout(() => URL.revokeObjectURL(url), 1000)
}
