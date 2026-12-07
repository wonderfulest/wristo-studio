import { it, expect } from 'vitest'
import { webcrypto } from 'node:crypto'
import JSZip from 'jszip'
import { appleTemplates } from './appleTemplates'
import { createDesign, decodeDesign, exportDesign } from './modularDesign'
import { buildModularWatchface, nativeModularDocuments, readModularWatchface } from './nativeModularPackage'
import { systemComplications, supportsPosition } from './systemComplications'
import { identifyNativeComplication } from './nativeWatchfaceEditing'
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=', 'base64'))
it('round trips every offered selection through every template slot and native package', async () => {
  for (const template of appleTemplates.filter((t) => t.id !== 'photos')) {
    for (const definition of template.slots) {
      const available = systemComplications.filter((item) => supportsPosition(item, definition.position, template.id))
      expect(available.length, `${template.id}/${definition.native}`).toBeGreaterThan(0)
      for (const item of available) {
        const design = createDesign(template.id)
        for (const slot of design.slots) slot.source = 'off'
        const slot = design.slots.find((s) => s.position === definition.position)!
        slot.source = 'system'
        slot.systemId = item.id
        const restored = decodeDesign(exportDesign(design))
        expect(restored.slots).toEqual(design.slots)
        const bytes = await buildModularWatchface(restored, png)
        const zip = await JSZip.loadAsync(bytes)
        const face = JSON.parse(await zip.file('face.json')!.async('string'))
        expect(identifyNativeComplication(face.complications[definition.native])).toBe(item.id)
        expect(await readModularWatchface(bytes.slice().buffer as ArrayBuffer)).toEqual(restored)
      }
    }
  }
})
it('exports independent Photos selections and omits disabled positions', async () => {
  const design = createDesign('photos')
  design.photos = [{ id: crypto.randomUUID(), data: 'data:image/jpeg;base64,/9j/2Q==' }]
  design.photoAppearance = { color: '#ffffff', font: 'modern', top: 'date', bottom: 'air-quality' }
  const documents = nativeModularDocuments(design)
  expect(identifyNativeComplication(documents.face.complications.top)).toBe('date')
  expect(identifyNativeComplication(documents.face.complications.bottom)).toBe('air-quality')
  const bytes = await buildModularWatchface(design, png)
  expect(await readModularWatchface(bytes.slice().buffer as ArrayBuffer)).toEqual(design)
  design.photoAppearance.bottom = 'none'
  expect(nativeModularDocuments(design).face.complications).not.toHaveProperty('bottom')
  design.photoAppearance.bottom = 'heart'
  expect(() => nativeModularDocuments(design)).toThrow('旧心率')
})
it('rejects circular-only providers in corners and extra-large slots', () => {
  const vitals = systemComplications.find((item) => item.id === 'vitals')!
  expect(supportsPosition(vitals, 'center', 'x-large')).toBe(false)
  expect(supportsPosition(vitals, 'topLeft', 'modular-black')).toBe(false)
})

it('reads older Photos packages without inventing native bindings for preview-only choices', async () => {
  const design = createDesign('photos')
  design.photos = [{ id: crypto.randomUUID(), data: 'data:image/jpeg;base64,/9j/2Q==' }]
  const zip = await JSZip.loadAsync(await buildModularWatchface(design, png))
  const manifest = JSON.parse(await zip.file('Wristo/export.json')!.async('string'))
  delete manifest.photoComplications
  zip.file('Wristo/export.json', JSON.stringify(manifest), { createFolders: false })
  const face = JSON.parse(await zip.file('face.json')!.async('string'))
  face.complications = {}
  zip.file('face.json', JSON.stringify(face))
  const metadata = JSON.parse(await zip.file('metadata.json')!.async('string'))
  metadata.complications_bundle_ids = {}; metadata.complications_names = {}
  zip.file('metadata.json', JSON.stringify(metadata))
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  expect(await readModularWatchface(bytes.slice().buffer as ArrayBuffer)).toEqual(design)
})
