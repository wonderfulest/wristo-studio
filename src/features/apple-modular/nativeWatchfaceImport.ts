import JSZip from 'jszip'

export interface NativeWatchface {
  name: string
  bytes: ArrayBuffer
  face: Record<string, unknown>
  metadata: Record<string, unknown>
  preview?: Uint8Array
}
const limit = 50_000_000
/** Read Apple's archive without requiring or interpreting vendor-specific extensions. */
export async function readNativeWatchface(file: File): Promise<NativeWatchface> {
  if (!/\.watchface$/i.test(file.name)) throw new Error('请选择 .watchface 文件')
  if (!file.size || file.size > limit) throw new Error('表盘文件必须小于 50 MB')
  const bytes = await file.arrayBuffer()
  const zip = await JSZip.loadAsync(bytes)
  const entries = Object.values(zip.files)
  let total = 0
  if (entries.length > 1000) throw new Error('表盘资源数量过多')
  for (const entry of entries) {
    const size = (entry as unknown as { _data?: { uncompressedSize?: number } })._data?.uncompressedSize ?? (entry.dir ? 0 : NaN)
    if (!Number.isFinite(size) || size < 0 || size > limit) throw new Error('表盘资源大小无效')
    total += size
    if (total > limit) throw new Error('表盘解压后超过 50 MB')
    const original = (entry as unknown as { unsafeOriginalName?: string }).unsafeOriginalName || entry.name
    if (original.startsWith('/') || original.split(/[\\/]/).includes('..')) throw new Error('表盘资源路径无效')
  }
  const faceFile = zip.file('face.json'), metadataFile = zip.file('metadata.json')
  if (!faceFile || !metadataFile) throw new Error('文件缺少 Apple Watch 表盘配置')
  await JSZip.loadAsync(bytes, { checkCRC32: true })
  const face = JSON.parse(await faceFile.async('string'))
  const metadata = JSON.parse(await metadataFile.async('string'))
  if (!face || typeof face !== 'object' || typeof face['face type'] !== 'string' || !face['face type'] || !Number.isFinite(face.version) || !metadata || typeof metadata !== 'object' || Array.isArray(metadata)) throw new Error('Apple Watch 表盘配置无效')
  const previewFile = zip.file('snapshot.png') || zip.file('no_borders_snapshot.png')
  const preview = previewFile ? await previewFile.async('uint8array') : undefined
  if (preview && ![137,80,78,71,13,10,26,10].every((v,i) => preview[i] === v)) throw new Error('表盘预览图片无效')
  return { name: file.name.replace(/\.watchface$/i, ''), bytes, face, metadata, preview }
}
function database(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('wristo-native-watchfaces', 1)
    request.onupgradeneeded = () => request.result.createObjectStore('files')
    request.onsuccess = () => resolve(request.result)
    request.onerror = () => reject(new Error('无法打开本地表盘存储'))
  })
}
export async function saveNativeWatchface(owner: string, file: File): Promise<string> {
  const db = await database(), id = crypto.randomUUID()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('files', 'readwrite')
      transaction.objectStore('files').put(file, `${owner}:${id}`)
      transaction.oncomplete = () => resolve()
      transaction.onabort = transaction.onerror = () => reject(new Error('本地存储空间不足，无法保存表盘'))
    })
    return id
  } finally { db.close() }
}
export async function loadNativeWatchface(owner: string, id: string): Promise<File> {
  const db = await database()
  try {
    return await new Promise<File>((resolve, reject) => {
      const request = db.transaction('files').objectStore('files').get(`${owner}:${id}`)
      request.onsuccess = () => request.result instanceof Blob ? resolve(new File([request.result], request.result instanceof File ? request.result.name : 'Imported.watchface')) : reject(new Error('未找到本机导入的表盘，请重新导入'))
      request.onerror = () => reject(new Error('读取表盘失败'))
    })
  } finally { db.close() }
}

/** Keep edits separate so the original archive always remains recoverable. */
export async function saveNativeDraft(owner: string, id: string, edits: unknown): Promise<void> {
  const db = await database()
  try {
    await new Promise<void>((resolve, reject) => {
      const transaction = db.transaction('files', 'readwrite')
      transaction.objectStore('files').put(JSON.parse(JSON.stringify(edits)), `${owner}:${id}:edits`)
      transaction.oncomplete = () => resolve()
      transaction.onabort = transaction.onerror = () => reject(new Error('保存本地修改失败'))
    })
  } finally { db.close() }
}
export async function loadNativeDraft(owner: string, id: string): Promise<unknown> {
  const db = await database()
  try {
    return await new Promise((resolve, reject) => {
      const request = db.transaction('files').objectStore('files').get(`${owner}:${id}:edits`)
      request.onsuccess = () => resolve(request.result)
      request.onerror = () => reject(new Error('读取本地修改失败'))
    })
  } finally { db.close() }
}

export async function listNativeFiles(owner: string) {
  const db = await database()
  const prefix = owner + ':'
  try {
    return await new Promise<Array<{id:string; name:string}>>((resolve, reject) => {
      const files: Array<{id:string; name:string}> = []
      const request = db.transaction('files').objectStore('files').openCursor(IDBKeyRange.bound(prefix, prefix + '\uffff'))
      request.onerror = () => reject(request.error)
      request.onsuccess = () => {
        const cursor = request.result
        if (!cursor) return resolve(files)
        const id = String(cursor.key).slice(prefix.length)
        if (!id.includes(':') && cursor.value instanceof File) files.push({ id, name: cursor.value.name })
        cursor.continue()
      }
    })
  } finally { db.close() }
}
