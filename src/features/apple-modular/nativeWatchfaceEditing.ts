import JSZip from 'jszip'
import { appleTemplates, labels } from './appleTemplates'
import { nativeTemplateFace } from './nativeTemplateFaces'
import { nativeSystemComplication, nativeComplicationBindings, supportsFamily, type ComplicationFamily, systemComplications, type SystemComplicationID } from './systemComplications'
import type { NativeWatchface } from './nativeWatchfaceImport'

export type NativeSelection = 'original' | 'off' | SystemComplicationID
export interface NativeSlot {
  key: string
  label: string
  family?: ComplicationFamily
  originalSystemId?: SystemComplicationID
  originalName: string
  hasBinding: boolean
  dateOnly: boolean
  options: SystemComplicationID[]
}
export interface NativeEdits {
  version: 1
  name: string
  selections: Record<string, NativeSelection>
}
const record = (value: unknown): Record<string, unknown> => value && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {}
const owns = (value: object, key: string) => Object.prototype.hasOwnProperty.call(value, key)
const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value))

/** Match provider identity, while preserving all original intent/preferences on unchanged slots. */
export function identifyNativeComplication(value: unknown): SystemComplicationID | undefined {
  const binding = record(value), descriptor = record(binding.descriptor)
  return systemComplications.find(item => nativeComplicationBindings(item.id).some(candidate => {
    const expected = candidate.binding, expectedDescriptor = record(expected.descriptor)
    if (binding.app !== expected.app) return false
    if (expected.descriptor) return ['kind', 'containerBundleIdentifier', 'extensionBundleIdentifier'].every(key => descriptor[key] === expectedDescriptor[key]) && binding.type === expected.type && binding.extension === expected.extension
    return !binding.descriptor && binding.type === expected.type && binding.extension === expected.extension
  }))?.id
}
export function nativeSlots(source: NativeWatchface): NativeSlot[] {
  const face = source.face, bindings = record(face.complications)
  const template = face.version === 4 ? appleTemplates.find(t => {
    const native = nativeTemplateFace(t.id)
    if (native['face type'] !== face['face type'] || native['bundle id'] !== face['bundle id']) return false
    if (t.id === 'modular-white' || t.id === 'modular-black') return t.id === (record(face.customization).color === 'white' ? 'modular-white' : 'modular-black')
    return true
  }) : undefined
  const definitions = template?.slots || []
  const keys = new Set([...definitions.map(s => s.native), ...Object.keys(bindings)])
  if (template?.id === 'modular') keys.add('date')
  if (template?.id === 'photos') { keys.add('top'); keys.add('bottom') }
  return Array.from(keys, key => {
    const definition = definitions.find(s => s.native === key)
    const originalSystemId = identifyNativeComplication(bindings[key])
    const item = systemComplications.find(s => s.id === originalSystemId)
    // A known provider in an unknown layout can be displayed but cannot establish a slot's family.
    const family: ComplicationFamily | undefined = template?.id === 'photos' && (key === 'top' || key === 'bottom') ? 'inline' : definition?.native === 'bezel' ? 'bezel' : definition?.family
    const original = record(bindings[key])
    const hasBinding = owns(bindings, key) && original.app !== 'off' && bindings[key] != null
    const dateOnly = key === 'date' && template?.id === 'modular'
    const name = record(source.metadata.complications_names)[key.replace(/ /g, '-')] ?? record(source.metadata.complications_names)[key]
    return {
      key, family, originalSystemId, hasBinding, dateOnly,
      label: dateOnly ? '系统日期' : definition ? labels[definition.position] : key === 'top' ? '顶部' : key === 'bottom' ? '底部' : key,
      originalName: !hasBinding ? '关闭' : item?.name || (typeof name === 'string' ? name : typeof original.app === 'string' ? original.app : '未识别配置'),
      options: dateOnly ? [] : systemComplications.filter(s => supportsFamily(s, family)).map(s => s.id)
    }
  })
}
export function createNativeEdits(source: NativeWatchface): NativeEdits {
  return { version: 1, name: source.name, selections: Object.fromEntries(nativeSlots(source).map(slot => [slot.key, 'original'])) }
}
export function validateNativeEdits(source: NativeWatchface, value: unknown): NativeEdits {
  const edits = value as NativeEdits
  if (!edits || edits.version !== 1 || typeof edits.name !== 'string' || !edits.name.trim() || edits.name.length > 200 || /[\\/\u0000-\u001f]/.test(edits.name)) throw new Error('表盘名称无效')
  if (!edits.selections || typeof edits.selections !== 'object' || Array.isArray(edits.selections)) throw new Error('复杂功能修改无效')
  const slots = nativeSlots(source)
  for (const [key, selection] of Object.entries(edits.selections)) {
    const slot = slots.find(s => s.key === key)
    if (!slot || !(selection === 'original' || selection === 'off' || slot.options.includes(selection))) throw new Error('复杂功能不支持此位置')
  }
  return edits
}
export function changedNativeSlots(source: NativeWatchface, edits: NativeEdits): NativeSlot[] {
  return nativeSlots(source).filter(slot => {
    const selected = edits.selections[slot.key] || 'original'
    return selected !== 'original' && !(selected === 'off' && !slot.hasBinding) && selected !== slot.originalSystemId
  })
}
export function nativeEditedDocuments(source: NativeWatchface, edits: NativeEdits) {
  validateNativeEdits(source, edits)
  const face = clone(source.face), metadata = clone(source.metadata)
  const changed = changedNativeSlots(source, edits)
  if (!changed.length) return { face, metadata, changed }
  const complications = { ...record(face.complications) }
  face.complications = complications
  for (const slot of changed) {
    const selection = edits.selections[slot.key]
    const key = slot.key.replace(/ /g, '-')
    const item = selection === 'off' ? undefined : nativeSystemComplication(selection as SystemComplicationID, slot.family)
    if (item) complications[slot.key] = item.binding
    else delete complications[slot.key]
    // Only touch entries belonging to the edited slot. Unknown metadata survives unchanged.
    for (const field of ['complications_bundle_ids', 'complications_item_ids', 'complications_names', 'complication_sample_templates']) {
      const map = { ...record(metadata[field]) }
      delete map[key]; delete map[slot.key]
      if (field === 'complications_bundle_ids') map[key] = item?.bundleID || 'com.apple.nanotimekit.off'
      if (field === 'complications_names') map[key] = item ? systemComplications.find(s => s.id === selection)!.name : '关闭'
      if (field === 'complications_item_ids' && item?.itemID != null) map[key] = item.itemID
      if (owns(metadata, field) || Object.keys(map).length) metadata[field] = map
    }
  }
  return { face, metadata, changed }
}
export async function exportNativeWatchface(source: NativeWatchface, edits: NativeEdits): Promise<Uint8Array> {
  const { face, metadata, changed } = nativeEditedDocuments(source, edits)
  if (!changed.length) return new Uint8Array(source.bytes.slice(0))
  const zip = await JSZip.loadAsync(source.bytes)
  zip.file('face.json', JSON.stringify(face))
  zip.file('metadata.json', JSON.stringify(metadata))
  // Keep native image/resource/extension files byte-for-byte; do not regenerate unknown schemas.
  return zip.generateAsync({ type: 'uint8array', compression: 'DEFLATE' })
}
