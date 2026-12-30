import { expect, it } from 'vitest'
import { webcrypto } from 'node:crypto'
import JSZip from 'jszip'
import { spawnSync } from 'node:child_process'
import { appleTemplate, appleTemplates, meridianTicks } from './appleTemplates'
import { createDesign, decodeDesign, exportDesign, validateDesign } from './modularDesign'
import { buildModularWatchface, nativeModularDocuments, readModularWatchface } from './nativeModularPackage'
import { photoResources } from './nativeTemplateFaces'
import { supportsPosition, systemComplication } from './systemComplications'
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=', 'base64'))
const photo = () => ({ id: crypto.randomUUID(), data: 'data:image/jpeg;base64,/9j/2Q==' })
it('offers exactly the eight requested layouts with distinct slot counts', () => {
  expect(appleTemplates.map((t) => t.slots.length)).toEqual([0, 1, 5, 3, 8, 8, 4, 3])
  for (const template of appleTemplates) {
    const design = createDesign(template.id)
    expect(decodeDesign(exportDesign(design)).slots).toEqual(design.slots)
    if (template.slots.length) {
      design.slots[0].position = 'lower'
      if (template.id !== 'modular-duo') expect(() => validateDesign(design)).toThrow()
    }
  }
})
it('shows the full-screen light Meridian face and keeps all four subdials inside its hour markers', () => {
  const face = appleTemplate('meridian')
  expect(face.light).toBe(true)
  expect(meridianTicks).toHaveLength(72)
  expect(meridianTicks.filter(tick => tick.hour)).toHaveLength(12)
  expect(meridianTicks[0].y1).toBeLessThan(10)
  expect(meridianTicks[15].x1).toBeGreaterThan(298)
  for (const { box: [x, y, w, h] } of face.slots) {
    expect(w).toBe(h)
    expect(Math.hypot(x + w / 2 - 154, y + h / 2 - 184)).toBeCloseTo(82)
  }
})
it('round trips all native template packages with the correct native slots', async () => {
  for (const template of appleTemplates) {
    const design = createDesign(template.id)
    if (template.id === 'photos') design.photos = [photo(), photo()]
    const bytes = await buildModularWatchface(design, png)
    expect(await readModularWatchface(bytes.slice().buffer as ArrayBuffer)).toEqual(design)
    const face = nativeModularDocuments(design).face
    expect(Object.keys(face.complications)).toEqual([...(template.id === 'modular' ? ['date'] : template.id === 'photos' ? ['top'] : []), ...template.slots.map((s) => s.native)])
  }
})
it('validates families by template rather than assuming center always means rectangular', () => {
  const weather = systemComplication('weather')!
  expect(supportsPosition(weather, 'upper', 'modular-duo')).toBe(true)
  expect(supportsPosition(weather, 'lower', 'modular-duo')).toBe(true)
  expect(supportsPosition(weather, 'center', 'x-large')).toBe(true)
  expect(supportsPosition(weather, 'center', 'modular-compact')).toBe(true)
  const design = createDesign('modular-duo')
  design.slots[1].source = 'system'
  design.slots[1].systemId = 'weather'
  expect(validateDesign(design)).toEqual(design)
})
it('starts X-Large with an Apple complication instead of an unsupported custom family', () => {
  const design = createDesign('x-large')
  expect(design.slots[0].source).toBe('system')
  expect(nativeModularDocuments(design).metadata.complications_bundle_ids.center).toMatch(/^com\.apple\./)
})
it('rejects obsolete Photos, wrong slot counts, foreign photo data and oversized photo lists', () => {
  expect(() => validateDesign({ ...createDesign(), template: 'photos-legacy' })).toThrow()
  expect(() => validateDesign({ ...createDesign('meridian'), slots: createDesign().slots })).toThrow()
  expect(() => validateDesign({ ...createDesign(), photos: [] })).toThrow()
  expect(() => validateDesign({ ...createDesign('photos'), photos: Array.from({ length: 11 }, photo) })).toThrow()
  expect(() => validateDesign({ ...createDesign('photos'), photos: [{ ...photo(), data: 'data:image/svg+xml;base64,AAAA' }] })).toThrow()
})
it('writes a Photos v2 manifest readable by Foundation and rejects tampered photos', async () => {
  const design = createDesign('photos')
  design.photos = [photo(), photo()]
  const resources = photoResources(design)
  const python = spawnSync('python3', ['-c', 'import sys,plistlib,json; print(json.dumps(plistlib.loads(sys.stdin.buffer.read())))'], { input: resources[2][1] })
  expect(python.status, python.stderr.toString()).toBe(0)
  const manifest = JSON.parse(python.stdout.toString())
  expect(manifest.version).toBe(2)
  expect(manifest.imageList[0].layouts[1].userEdited).toBe(false)
  expect(manifest.imageList[1].layouts[1].baseImageName).toBe('photo-02.jpg')
  const zip = await JSZip.loadAsync(await buildModularWatchface(design, png))
  zip.file('Resources/photo-01.jpg', new Uint8Array([1, 2, 3]), { createFolders: false })
  await expect(readModularWatchface((await zip.generateAsync({ type: 'uint8array' })).buffer as ArrayBuffer)).rejects.toThrow('照片资源')
  design.photos = []
  await expect(buildModularWatchface(design, png)).rejects.toThrow('至少一张')
})
