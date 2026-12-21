import instance from '@/config/axios'
import type { ApiResponse } from '@/types/api/api'
import SparkMD5 from 'spark-md5'

interface Destination { url: string; headers: Record<string, string> }
interface Ticket { id: string; s3: Destination; oss?: Destination }
export interface PromoResult { dualUpload?: boolean; url?: string; chinaStatus?: 'pending' | 'ready' }
export type Stage = 'encoding' | 'uploading' | 'checking'

async function post<T>(url: string, data: unknown): Promise<T> {
  const result = await instance.request<never, ApiResponse<T>>({ url, method: 'post', data, timeout: 180000 })
  if (result.code !== 0 || !result.data) throw new Error(result.msg)
  return result.data
}

export async function encodePromo(file: File) {
  const [{ FFmpeg }, core, wasm] = await Promise.all([
    import('@ffmpeg/ffmpeg'), import('../../../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.js?url'),
    import('../../../node_modules/@ffmpeg/core/dist/esm/ffmpeg-core.wasm?url'),
  ])
  const ff = new FFmpeg()
  try {
    await ff.load({ coreURL: new URL(core.default, location.href).href, wasmURL: new URL(wasm.default, location.href).href })
    await ff.writeFile('input.mov', new Uint8Array(await file.arrayBuffer()))
    const status = await ff.exec([
      '-v', 'error', '-format_whitelist', 'mov', '-i', 'input.mov', '-map', '0:v:0', '-map', '0:a:0?',
      '-map_metadata', '-1', '-map_chapters', '-1',
      '-vf', "scale=w='min(1920,iw)':h='min(1920,ih)':force_original_aspect_ratio=decrease:force_divisible_by=2,setsar=1",
      '-r', '30', '-c:v', 'libx264', '-preset', 'veryfast', '-crf', '23', '-pix_fmt', 'yuv420p',
      '-c:a', 'aac', '-b:a', '128k', '-movflags', '+faststart', 'promo.mp4',
    ], 300000)
    if (status !== 0) throw new Error()
    const output = await ff.readFile('promo.mp4')
    if (typeof output === 'string' || !output.length || output.length > 50 * 1024 * 1024) throw new Error()
    return new Blob([new Uint8Array(output)], { type: 'video/mp4' })
  } finally {
    ff.terminate()
  }
}

// Do not use the authenticated API interceptor on either storage origin.
async function put(destination: Destination, body: Blob) {
  for (let attempt = 0; attempt < 3; attempt++) {
    const controller = new AbortController()
    const timer = setTimeout(() => controller.abort(), 180000)
    try {
      const response = await fetch(destination.url, {
        method: 'PUT', credentials: 'omit', redirect: 'error', headers: destination.headers,
        body, signal: controller.signal,
      })
      if (response.ok) return true
      if (response.status >= 400 && response.status < 500) return false
    } catch {
      // Reuse the same temporary key after a connection loss.
    } finally {
      clearTimeout(timer)
    }
    if (attempt < 2) await new Promise(resolve => setTimeout(resolve, (attempt + 1) * 750))
  }
  return false
}

export async function dualUpload(endpoint: string, body: Blob, stage: (value: Stage) => void) {
  stage('uploading')
  const md5 = SparkMD5.ArrayBuffer.hash(await body.arrayBuffer())
  const ticket = await post<Ticket>(endpoint + '/prepare', { size: body.size, md5 })
  const [s3, ossUploaded] = await Promise.all([put(ticket.s3, body), ticket.oss ? put(ticket.oss, body) : false])
  if (!s3) throw new Error()
  stage('checking')
  return post<PromoResult>(endpoint + '/finish', { id: ticket.id, ossUploaded })
}
