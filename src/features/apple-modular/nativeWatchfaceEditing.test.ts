import { describe, it, expect } from 'vitest'
import JSZip from 'jszip'
import { readNativeWatchface } from './nativeWatchfaceImport'
import { nativeSystemComplication } from './systemComplications'
import { createNativeEdits, nativeSlots, identifyNativeComplication, exportNativeWatchface, nativeEditedDocuments } from './nativeWatchfaceEditing'
async function fixture(facePatch = {}, metadataPatch = {}) {
  const zip = new JSZip()
  zip.file('face.json', JSON.stringify({ version: 4, 'face type': 'whistler-digital', customization: { color: 'mint', future: { untouched: true } }, unknown: [1, 2], complications: {
    'top left': { ...nativeSystemComplication('date').binding, preferences: { calendar: 'user-specific' } },
    center: { ...nativeSystemComplication('weather').binding, future: { units: 'user' } },
    'bottom left': { app: 'third.party', descriptor: { kind: 'future.kind', intent: 'keep-me' } },
    'bottom right': { app: 'battery', custom: 123 },
    'future position': { app: 'vendor.app', version: 9 },
    date: { app: 'date', 'date style': 'weekday and day' }
  }, ...facePatch }))
  zip.file('metadata.json', JSON.stringify({ version: 2, device_size: 5, future: { preserve: true }, complications_bundle_ids: { 'bottom-right': 'old.battery', 'bottom-left': 'third.party', 'future-position': 'vendor.app' }, complications_item_ids: { 'bottom-right': 99, 'bottom-left': 44 }, complications_names: { 'bottom-right': '电池', 'bottom-left': '第三方原生组件' }, complication_sample_templates: { 'bottom-right': { old: true }, 'bottom-left': { opaque: [9] } }, ...metadataPatch }))
  zip.file('Resources/custom/photo.heic', new Uint8Array([0, 9, 8, 255]))
  zip.file('Vendor/config.plist', new Uint8Array([1, 2, 3]))
  const bytes = await zip.generateAsync({ type: 'arraybuffer' })
  return readNativeWatchface({ name: 'Native.watchface', size: bytes.byteLength, arrayBuffer: async () => bytes } as File)
}
describe('editable native watchface round trip', () => {
  it('maps known provider identities and slot families without requiring Wristo metadata', async () => {
    const source = await fixture(), slots = nativeSlots(source)
    expect(slots.find(s => s.key === 'center')).toMatchObject({ originalSystemId: 'weather', family: 'rectangular' })
    expect(slots.find(s => s.key === 'bottom right')!.options).toContain('activity')
    expect(slots.find(s => s.key === 'center')!.options).not.toContain('battery')
    expect(slots.find(s => s.key === 'bottom left')).toMatchObject({ originalName: '第三方原生组件', originalSystemId: undefined })
    expect(slots.find(s => s.key === 'future position')!.options).toEqual([])
  })
  it('preserves all bytes on no-op, including reselecting the same known component', async () => {
    const source = await fixture(), edits = createNativeEdits(source)
    edits.selections['top left'] = 'date'
    edits.selections['bottom right'] = 'battery'
    expect(await exportNativeWatchface(source, edits)).toEqual(new Uint8Array(source.bytes))
  })
  it('updates a supported component and its metadata while preserving other bindings, parameters and resources', async () => {
    const source = await fixture(), edits = createNativeEdits(source)
    edits.selections['bottom right'] = 'activity'
    const bytes = await exportNativeWatchface(source, edits)
    const out = await JSZip.loadAsync(bytes), original = await JSZip.loadAsync(source.bytes)
    const face = JSON.parse(await out.file('face.json')!.async('string'))
    const metadata = JSON.parse(await out.file('metadata.json')!.async('string'))
    expect(face.complications['bottom right']).toEqual(nativeSystemComplication('activity').binding)
    expect(face.complications['top left']).toEqual((source.face.complications as any)['top left'])
    expect(face.complications['bottom left']).toEqual((source.face.complications as any)['bottom left'])
    expect(face.customization).toEqual(source.face.customization)
    expect(face.unknown).toEqual([1, 2])
    expect(metadata.complications_bundle_ids['bottom-right']).toBe(nativeSystemComplication('activity').bundleID)
    expect(metadata.complications_item_ids['bottom-right']).toBeUndefined()
    expect(metadata.complication_sample_templates['bottom-right']).toBeUndefined()
    expect(metadata.complication_sample_templates['bottom-left']).toEqual({ opaque: [9] })
    expect(metadata.future).toEqual({ preserve: true })
    expect(metadata.device_size).toBe(5)
    expect(Object.keys(out.files)).toEqual(Object.keys(original.files))
    for (const path of Object.keys(original.files).filter(path => !['face.json', 'metadata.json'].includes(path))) {
      expect(await out.files[path].async('uint8array')).toEqual(await original.files[path].async('uint8array'))
    }
    const reread = await readNativeWatchface({ name: 'Edited.watchface', size: bytes.length, arrayBuffer: async () => bytes.buffer } as File)
    expect(nativeSlots(reread).find(s => s.key === 'bottom right')!.originalSystemId).toBe('activity')
  })
  it('allows replacing an unknown binding in a confirmed slot and restoring the exact original', async () => {
    const source = await fixture(), edits = createNativeEdits(source)
    edits.selections['bottom left'] = 'battery'
    expect((nativeEditedDocuments(source, edits).face.complications as any)['bottom left']).toEqual({ app: 'battery' })
    edits.selections['bottom left'] = 'original'
    expect(await exportNativeWatchface(source, edits)).toEqual(new Uint8Array(source.bytes))
  })
  it('turns off only the requested slot and clears its stale metadata', async () => {
    const source = await fixture(), edits = createNativeEdits(source)
    edits.selections['bottom right'] = 'off'
    const { face, metadata } = nativeEditedDocuments(source, edits)
    expect((face.complications as any)['bottom right']).toBeUndefined()
    expect((metadata.complications_bundle_ids as any)['bottom-right']).toBe('com.apple.nanotimekit.off')
    expect((metadata.complications_item_ids as any)['bottom-right']).toBeUndefined()
    expect((metadata.complications_item_ids as any)['bottom-left']).toBe(44)
    expect((source.face.complications as any)['bottom right']).toEqual({ app: 'battery', custom: 123 })
  })
  it('rejects incompatible families, nonexistent slots and unsafe names', async () => {
    const source = await fixture(), edits = createNativeEdits(source)
    edits.selections.center = 'battery'
    await expect(exportNativeWatchface(source, edits)).rejects.toThrow('不支持此位置')
    edits.selections.center = 'original'; edits.selections.fake = 'off'
    await expect(exportNativeWatchface(source, edits)).rejects.toThrow('不支持此位置')
    delete edits.selections.fake; edits.name = '../invalid'
    await expect(exportNativeWatchface(source, edits)).rejects.toThrow('名称')
  })
  it('does not infer a family from a known provider in an unknown template', async () => {
    const source = await fixture({ 'face type': 'future-template' })
    expect(nativeSlots(source).find(s => s.key === 'bottom right')).toMatchObject({ originalSystemId: 'battery', options: [] })
  })
  it('does not mistake another widget from the same app for a supported component', () => {
    const binding: any = nativeSystemComplication('weather').binding
    binding.descriptor.kind = 'other.widget'
    expect(identifyNativeComplication(binding)).toBeUndefined()
  })
})

it('maps Photos inline slots and preserves photo resources when editing them', async () => {
  const source = await fixture({ 'face type': 'bundle', 'bundle id': 'com.apple.NTKParmesanFaceBundle', complications: {} })
  const slots = nativeSlots(source), edits = createNativeEdits(source)
  expect(slots.find(s => s.key === 'top')).toMatchObject({ family: 'inline' })
  expect(slots.find(s => s.key === 'top')!.options).toContain('date')
  edits.selections.top = 'date'
  const out = await JSZip.loadAsync(await exportNativeWatchface(source, edits))
  const face = JSON.parse(await out.file('face.json')!.async('string'))
  expect(face.complications.top).toEqual(nativeSystemComplication('date', 'inline').binding)
  expect(await out.file('Resources/custom/photo.heic')!.async('uint8array')).toEqual(new Uint8Array([0, 9, 8, 255]))
})
