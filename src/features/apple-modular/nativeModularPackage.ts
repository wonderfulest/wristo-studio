import JSZip from 'jszip'
import { binaryPlist, PlistUID as UID } from './binaryPlist'
import { labels, positions, validateDesign, type ModularDesign, type Position } from './modularDesign'

export const watchBundle = 'com.wristo.iwatch.watchkitapp'
export const widgetExtension = watchBundle + '.countdown'
export const nativePositions: Record<Position, string> = { topLeft: 'top left', center: 'center', bottomLeft: 'bottom left', bottomCenter: 'bottom center', bottomRight: 'bottom right' }

/** Schema sourced from a system share on iOS/watchOS 26.5 (2026-12-06).
 * Entity value shape is taken from WidgetKit's generated recommendations for ModularIntent.
 * This is a development export, not a claim of real-device compatibility.
 */
export function modularIntent(design: ModularDesign, position: Position): Uint8Array {
  const objects: any[] = [
    '$null',
    {},
    watchBundle,
    widgetExtension,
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
export function nativeModularDocuments(design: ModularDesign) {
  validateDesign(design)
  const complications: Record<string, unknown> = { date: { app: 'date', 'date style': 'weekday and day' } }
  const bundleIDs: Record<string, string> = { date: 'com.apple.nanotimekit.internal' }
  const names: Record<string, string> = { date: 'Date' }
  for (const position of positions) {
    const key = nativePositions[position]
    complications[key] = {
      app: watchBundle,
      extension: watchBundle,
      type: 56,
      descriptor: { kind: 'WristoModular', containerBundleIdentifier: watchBundle, extensionBundleIdentifier: widgetExtension, intent: base64(modularIntent(design, position)) }
    }
    bundleIDs[key.replace(/ /g, '-')] = watchBundle
    names[key.replace(/ /g, '-')] = `Wristo Studio · ${labels[position]}`
  }
  return {
    face: {
      customization: { color: 'multicolor', numerals: 'style 1', background: 'style 1' },
      'analytics id': 'whistler-digital',
      complications,
      'face type': 'whistler-digital',
      forMigration: false,
      version: 4
    },
    metadata: { device_size: 8, complications_bundle_ids: bundleIDs, complications_item_ids: {}, complication_sample_templates: {}, complications_names: names, version: 2 }
  }
}
export async function buildModularWatchface(design: ModularDesign, previewPNG: Uint8Array): Promise<Uint8Array> {
  const { face, metadata } = nativeModularDocuments(design)
  if (previewPNG.length < 24 || previewPNG.length > 5_000_000 || ![137, 80, 78, 71, 13, 10, 26, 10].every((b, i) => previewPNG[i] === b)) throw new Error('表盘预览不是有效 PNG')
  const zip = new JSZip()
  zip.file('face.json', JSON.stringify(face))
  zip.file('metadata.json', JSON.stringify(metadata))
  zip.file('snapshot.png', previewPNG)
  zip.file('no_borders_snapshot.png', previewPNG)
  zip.file('Wristo/design.json', JSON.stringify(design), { createFolders: false })
  zip.file(
    'Wristo/export.json',
    JSON.stringify({
      format: 'wristo-modular-export',
      version: 1,
      design: 'Wristo/design.json',
      preview: 'local-render',
      validation: { structure: 'checked', systemImport: 'not_run', physicalWatch: 'not_run' },
      nativeTemplate: { source: 'Apple system share', system: 'watchOS 26.5', faceType: 'whistler-digital' }
    }),
    { createFolders: false }
  )
  return zip.generateAsync({ type: 'uint8array', compression: 'STORE' })
}
export async function readModularWatchface(bytes: ArrayBuffer): Promise<ModularDesign> {
  if (bytes.byteLength > 12_000_000) throw new Error('表盘文件过大')
  const zip = await JSZip.loadAsync(bytes)
  const entries = Object.values(zip.files)
  const allowed = ['face.json', 'metadata.json', 'snapshot.png', 'no_borders_snapshot.png', 'Wristo/design.json', 'Wristo/export.json']
  if (entries.length !== allowed.length || entries.some((f) => !allowed.includes(f.name))) throw new Error('不是受支持的 Wristo Modular 包')
  let total = 0
  for (const entry of entries) {
    const size = (entry as any)._data?.uncompressedSize
    if (!Number.isFinite(size) || size < 0 || size > 5_000_000) throw new Error('表盘资源大小无效')
    total += size
  }
  if (total > 12_000_000) throw new Error('表盘解压后过大')
  const file = zip.file('Wristo/design.json')
  if (!file || (file as any)._data?.uncompressedSize > 16384) throw new Error('文件不含有效的 Wristo Modular 设计')
  await JSZip.loadAsync(bytes, { checkCRC32: true })
  const raw = await file.async('string')
  const design = validateDesign(JSON.parse(raw))
  const actual = JSON.parse(await zip.file('face.json')!.async('string'))
  const expected = nativeModularDocuments(design).face
  if (actual['face type'] !== expected['face type'] || actual.version !== 4) throw new Error('表盘模板不匹配')
  for (const position of positions) {
    const key = nativePositions[position]
    const binding = actual.complications?.[key]
    const target = expected.complications[key] as any
    if (binding?.app !== watchBundle || binding?.descriptor?.kind !== 'WristoModular' || binding?.descriptor?.intent !== target.descriptor.intent) throw new Error('表盘槽位绑定与设计不一致')
  }
  return design
}
