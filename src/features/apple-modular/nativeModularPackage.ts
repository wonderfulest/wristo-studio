import { photoAppearance } from './photoAppearance'
import JSZip from 'jszip'
import { appleTemplate } from './appleTemplates'
import { nativeTemplateFace, photoResources } from './nativeTemplateFaces'
import { nativeSystemComplication } from './systemComplications'
import { binaryPlist, PlistUID as UID } from './binaryPlist'
import { labels, validateDesign, type ModularDesign, type Position } from './modularDesign'

export const watchBundle = 'io.wristo.garmin.watchkitapp'
export const widgetExtension = watchBundle + '.widgets'
const legacyBundle = 'com.wristo.iwatch.watchkitapp'
export const nativePositions: Partial<Record<Position, string>> = { topLeft: 'top left', center: 'center', bottomLeft: 'bottom left', bottomCenter: 'bottom center', bottomRight: 'bottom right' }

/** Schema sourced from a system share on iOS/watchOS 26.5 (2026-12-06).
 * Entity value shape is taken from WidgetKit's generated recommendations for ModularIntent.
 * This is a development export, not a claim of real-device compatibility.
 */
function modularIntent(design: ModularDesign, position: Position, bundle: string, extension: string): Uint8Array {
  const objects: any[] = [
    '$null',
    {},
    bundle,
    extension,
    'ModularIntent',
    {},
    { $classname: 'NSDictionary', $classes: ['NSDictionary', 'NSObject'] },
    { $classname: 'INAppIntent', $classes: ['INAppIntent', 'INIntent', 'NSObject'] }
  ]
  function archive(value: string | Record<string, any>): UID {
    const id = objects.length
    if (typeof value === 'string') objects.push(value)
    else {
      const object: any = { 'NS.keys': [], 'NS.objects': [], $class: new UID(6) }
      objects.push(object)
      for (const [key, child] of Object.entries(value)) {
        object['NS.keys'].push(archive(key))
        object['NS.objects'].push(archive(child))
      }
    }
    return new UID(id)
  }
  objects[1] = { launchId: new UID(2), serializedParameters: new UID(5), appIntentIdentifier: new UID(4), linkAction: new UID(0), $class: new UID(7), extensionBundleId: new UID(3) }
  objects[5] = {
    'NS.keys': [archive('selection')],
    'NS.objects': [archive({ title: { key: `${design.name} · ${labels[position]}` }, subtitle: {}, identifier: `${design.id.toUpperCase()}:${position}` })],
    $class: new UID(6)
  }
  return binaryPlist({ $version: 100000, $archiver: 'NSKeyedArchiver', $top: { root: new UID(1) }, $objects: objects })
}
function base64(bytes: Uint8Array): string {
  return btoa(Array.from(bytes, (b) => String.fromCharCode(b)).join(''))
}
// Verified from native shares, including 图文 (0c9835cb51fd) and 模块
// (959a3414fe9d). Never infer App Store IDs from a label or widget name.
const systemAppItems: Record<string, number> = {
  'com.apple.ActivityMonitorApp': 1208224953,
  'com.apple.weather.watchapp': 1069513131,
  'com.apple.NanoWorldClock': 1584215960,
  'com.apple.NanoCalendar': 1108185179,
  'com.apple.NanoReminders': 1108187841,
  'com.apple.private.NanoTimer': 1459550020
}
export function nativeModularDocuments(design: ModularDesign) {
  return documents(design, watchBundle, widgetExtension)
}
function documents(design: ModularDesign, bundle: string, extension: string, includeSystemItems = true) {
  design = validateDesign(design)
  const hasDate = design.template === 'modular' && design.showDate
  const complications: Record<string, unknown> = hasDate ? { date: { app: 'date', 'date style': 'weekday and day' } } : {}
  const bundleIDs: Record<string, string> = hasDate ? { date: 'com.apple.nanotimekit.internal' } : {}
  const itemIDs: Record<string, number> = {}
  const names: Record<string, string> = hasDate ? { date: 'Date' } : {}
  for (const { position, native: key, family } of appleTemplate(design.template).slots) {
    const slot = design.slots.find((s) => s.position === position)!
    if (slot.source === 'off') continue
    if (slot.source === 'system') {
      const item = nativeSystemComplication(slot.systemId!, key === 'bezel' ? 'bezel' : family)
      complications[key] = item.binding
      bundleIDs[key.replace(/ /g, '-')] = item.bundleID
      names[key.replace(/ /g, '-')] = slot.systemId!
      const itemID = item.itemID ?? (includeSystemItems ? systemAppItems[item.bundleID] : undefined)
      if (itemID) itemIDs[key.replace(/ /g, '-')] = itemID
      continue
    }
    complications[key] = {
      app: bundle,
      extension: bundle,
      type: 56,
      descriptor: { kind: 'WristoModular', containerBundleIdentifier: bundle, extensionBundleIdentifier: extension, intent: base64(modularIntent(design, position, bundle, extension)) }
    }
    bundleIDs[key.replace(/ /g, '-')] = bundle
    names[key.replace(/ /g, '-')] = `Wristo Studio · ${labels[position]}`
  }
  if (design.template === 'photos') {
    const appearance = photoAppearance(design)
    for (const key of ['top', 'bottom'] as const) {
      const id = appearance[key]
      if (id === 'none') continue
      if (id === 'heart') throw new Error('请替换照片表盘中的旧心率预览选项')
      const item = nativeSystemComplication(id, 'inline')
      complications[key] = item.binding
      bundleIDs[key] = item.bundleID
      names[key] = id
      const itemID = item.itemID ?? (includeSystemItems ? systemAppItems[item.bundleID] : undefined)
      if (itemID) itemIDs[key] = itemID
    }
  }
  return {
    face: { ...nativeTemplateFace(design.template), complications },
    metadata: { device_size: design.template === 'meridian' ? 5 : 8, complications_bundle_ids: bundleIDs, complications_item_ids: itemIDs, complication_sample_templates: {}, complications_names: names, version: 2 }
  }
}
export async function buildModularWatchface(design: ModularDesign, previewPNG: Uint8Array): Promise<Uint8Array> {
  design = validateDesign(design)
  if (design.template === 'x-large' && design.slots.some(slot => slot.source === 'wristo'))
    throw new Error('X-Large 不支持 Wristo 自定义组件，请改选系统组件或关闭此位置。')
  const { face, metadata } = nativeModularDocuments(design)
  if (previewPNG.length < 24 || previewPNG.length > 5_000_000 || ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => previewPNG[i] === b)) throw new Error('表盘预览不是有效 PNG')
  const zip = new JSZip()
  for (const [path, bytes] of photoResources(design)) zip.file(path, bytes, { createFolders: false })
  zip.file('face.json', JSON.stringify(face))
  zip.file('metadata.json', JSON.stringify(metadata))
  zip.file('snapshot.png', previewPNG)
  zip.file('no_borders_snapshot.png', previewPNG)
  zip.file('Wristo/design.json', JSON.stringify(design), { createFolders: false })
  zip.file(
    'Wristo/export.json',
    JSON.stringify({
      format: 'wristo-modular-export',
      version: 2,
      design: 'Wristo/design.json',
      preview: 'local-render',
      systemAppItems: 1,
      ...(design.template === 'photos' ? { photoComplications: 1 } : {}),
      validation: { structure: 'checked', systemImport: 'not_run', physicalWatch: 'not_run' },
      nativeTemplate: {
        source: design.template === 'modular-compact' || design.template === 'modular-duo' ? 'watchOS runtime schema; import unverified' : 'Apple system share schema',
        system: 'watchOS 26.5',
        faceType: face['face type']
      }
    }),
    { createFolders: false }
  )
  return zip.generateAsync({ type: 'uint8array', compression: 'STORE' })
}
export async function readModularWatchface(bytes: ArrayBuffer): Promise<ModularDesign> {
  if (bytes.byteLength > 20_000_000) throw new Error('表盘文件过大')
  const zip = await JSZip.loadAsync(bytes)
  const entries = Object.values(zip.files)
  const allowed = ['face.json', 'metadata.json', 'snapshot.png', 'no_borders_snapshot.png', 'Wristo/design.json', 'Wristo/export.json']
  if (entries.length > 17 || entries.some((f) => !allowed.includes(f.name) && !/^Resources\/(Images\.plist|photo-\d{2}\.jpg)$/.test(f.name))) throw new Error('不是受支持的 Wristo Modular 包')
  let total = 0
  for (const entry of entries) {
    const size = (entry as any)._data?.uncompressedSize
    if (!Number.isFinite(size) || size < 0 || size > 6_100_000) throw new Error('表盘资源大小无效')
    total += size
  }
  if (total > 20_000_000) throw new Error('表盘解压后过大')
  const file = zip.file('Wristo/design.json')
  if (!file || (file as any)._data?.uncompressedSize > 6_100_000) throw new Error('文件不含有效的 Wristo Modular 设计')
  await JSZip.loadAsync(bytes, { checkCRC32: true })
  const raw = await file.async('string')
  const design = validateDesign(JSON.parse(raw))
  const resources = photoResources(design)
  const expectedEntries = [...allowed, ...resources.map(([path]) => path)]
  if (entries.length !== expectedEntries.length || entries.some((f) => !expectedEntries.includes(f.name))) throw new Error('表盘资源清单不匹配')
  for (const [path, expectedBytes] of resources) {
    const actualBytes = await zip.file(path)!.async('uint8array')
    if (actualBytes.length !== expectedBytes.length || actualBytes.some((v, i) => v !== expectedBytes[i])) throw new Error('照片资源与设计不一致')
  }
  const actual = JSON.parse(await zip.file('face.json')!.async('string'))
  const manifest = JSON.parse(await zip.file('Wristo/export.json')!.async('string'))
  const legacyPhotos = design.template === 'photos' && manifest.photoComplications === undefined
  // Older Photos packages contained preview-only choices and no native complications.
  const nativeDesign = legacyPhotos ? { ...design, photoAppearance: { ...photoAppearance(design), top: 'none' as const, bottom: 'none' as const } } : design
  // Older exports remain editable. A new save always uses the unified watch target.
  const legacy = Object.values(actual.complications ?? {}).some((slot: any) => slot?.app === legacyBundle)
  if (manifest.systemAppItems !== undefined && manifest.systemAppItems !== 1) throw new Error('系统组件元数据版本不支持')
  const { face: expected, metadata: expectedMetadata } = documents(
    nativeDesign, legacy ? legacyBundle : watchBundle, legacy ? legacyBundle + '.countdown' : widgetExtension, manifest.systemAppItems === 1
  )
  if (actual['face type'] !== expected['face type'] || actual.version !== 4) throw new Error('表盘模板不匹配')
  const same = (a: unknown, b: unknown): boolean => {
    if (a === b) return true
    if (!a || !b || typeof a !== 'object' || typeof b !== 'object') return false
    const left = a as Record<string, unknown>,
      right = b as Record<string, unknown>
    return Object.keys(left).length === Object.keys(right).length && Object.keys(left).every((key) => Object.prototype.hasOwnProperty.call(right, key) && same(left[key], right[key]))
  }
  if (!same(actual, expected)) throw new Error('表盘槽位绑定与设计不一致')
  const metadata = JSON.parse(await zip.file('metadata.json')!.async('string'))
  for (const key of ['complications_bundle_ids', 'complications_item_ids'] as const) {
    if (!same(metadata[key], expectedMetadata[key])) throw new Error('表盘应用元数据与绑定不一致')
  }
  return design
}
