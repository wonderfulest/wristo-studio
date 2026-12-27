import type { Design } from '@/types/api/design'
import type { ProductReleasePrgVo } from '@/types/api/product'
import { getPrgBuildDisabledReason } from '@/views/designs/designCardActions'

export type InstallBaseline = { taskId?: number; revision?: string }
// The backend upserts a release by product + device. Its ID may stay the
// same, and the signed download URL may change even without a new file.
export function prgRevision(release?: ProductReleasePrgVo) {
  if (!release) return undefined
  return JSON.stringify([release.id, release.updatedAt, release.releaseTime, release.packageMd5, release.version])
}
export type BuildState = 'confirm' | 'waiting' | 'ready' | 'failed' | 'cancelled' | 'cooldown'
const timestamp = (value?: number | string | null) => typeof value === 'number' ? value : Date.parse(value || '')

export function matchingRelease(design: Design, device: string) {
  const release = design.product?.prgRelease
  if (!device || !release?.id || release.isDeleted || release.deviceId !== device || !release.prgUrl) return
  if (release.productId && release.productId !== design.product.id) return
  try {
    if (new URL(release.prgUrl).protocol === 'https:') return release
  } catch { /* A malformed release must not become a download link. */ }
}

export function installBuildState(design: Design, device: string, baseline?: InstallBaseline): BuildState {
  const log = design.product?.prgPackagingLog
  const task = log?.deviceId === device ? log : undefined
  const release = matchingRelease(design, device)
  // Submit returns a boolean; the first few detail responses can still contain
  // the previous completed job. Never promote that job or its file.
  if (baseline && (!task || task.id === baseline.taskId)) return 'waiting'
  if (task) {
    const status = String(task.packagingStatus || '').toLowerCase()
    if (status === 'failed') return 'failed'
    if (status === 'cancelled' || status === 'canceled') return 'cancelled'
    if (status !== 'complete' && status !== 'completed') return 'waiting'
  }
  if (baseline && (!release || prgRevision(release) === baseline.revision)) return 'waiting'
  const updated = timestamp(design.updatedAt)
  const completed = timestamp(release?.completedAt ?? release?.updatedAt)
  const started = timestamp(task?.createdAt)
  if (release && completed >= updated && (!task || (started >= updated && completed >= started))) return 'ready'
  return getPrgBuildDisabledReason(design.product, design.updatedAt, device) === 'cooldown' ? 'cooldown' : 'confirm'
}

type SavePicker = (options: { suggestedName: string; excludeAcceptAllOption: boolean; types: { description: string; accept: Record<string, string[]> }[] }) =>
  Promise<{ name: string; createWritable(): Promise<{ write(data: ArrayBuffer): Promise<void>; close(): Promise<void>; abort(): Promise<void> }> }>

export function canSavePrg(release: ProductReleasePrgVo) {
  return typeof (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker === 'function' && release.packageSize > 0 && /^[a-f\d]{32}$/i.test(release.packageMd5)
}

// The user picks the destination explicitly. Do not open a writable stream
// until the exact release has been verified and is still selected.
export async function savePrgToFolder(release: ProductReleasePrgVo, current: () => boolean) {
  const picker = (window as Window & { showSaveFilePicker?: SavePicker }).showSaveFilePicker
  if (!picker || !canSavePrg(release)) throw new Error('Save picker unavailable')
  const handle = await picker.call(window, {
    excludeAcceptAllOption: true,
    suggestedName: 'W' + String(release.id).slice(-7) + '.prg',
    types: [{ description: 'Garmin PRG', accept: { 'application/octet-stream': ['.prg'] } }]
  })
  if (!current()) return false
  if (!/\.prg$/i.test(handle.name)) throw new Error('Choose a .prg file')
  const response = await fetch(release.prgUrl, { credentials: 'omit', cache: 'no-store' })
  if (!response.ok) throw new Error('PRG download failed')
  const bytes = await response.arrayBuffer()
  const { default: SparkMD5 } = await import('spark-md5')
  if (bytes.byteLength !== release.packageSize || SparkMD5.ArrayBuffer.hash(bytes) !== release.packageMd5.toLowerCase()) {
    throw new Error('PRG checksum mismatch')
  }
  if (!current()) return false
  const writer = await handle.createWritable()
  try {
    await writer.write(bytes)
    if (!current()) { await writer.abort(); return false }
    await writer.close()
    return true
  } catch (error) {
    await writer.abort().catch(() => undefined)
    throw error
  }
}
