import { expect, it } from 'vitest'
import { webcrypto } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import JSZip from 'jszip'
import { createDesign, positions } from './modularDesign'
import { buildModularWatchface, nativeModularDocuments, readModularWatchface } from './nativeModularPackage'
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=', 'base64'))
const arrayBuffer = (bytes: Uint8Array) => bytes.slice().buffer as ArrayBuffer
it('includes the native Apple app IDs for Meridian and checks them on import', async () => {
  const d = createDesign('meridian')
  const ids = ['temperature', 'activity', 'sunrise'] as const
  ids.forEach((id, i) => Object.assign(d.slots[i + 1], { source: 'system', systemId: id }))
  const bytes = await buildModularWatchface(d, png)
  const zip = await JSZip.loadAsync(bytes)
  const meta = JSON.parse(await zip.file('metadata.json')!.async('string'))
  expect(meta.complications_item_ids).toEqual({
    'subdial-left': 1069513131, 'subdial-right': 1208224953, 'subdial-bottom': 1584215960
  })
  expect(await readModularWatchface(arrayBuffer(bytes))).toEqual(d)
  meta.complications_item_ids = {}
  zip.file('metadata.json', JSON.stringify(meta))
  await expect(readModularWatchface(arrayBuffer(await zip.generateAsync({ type: 'uint8array' })))).rejects.toThrow('元数据')
  const manifest = JSON.parse(await zip.file('Wristo/export.json')!.async('string'))
  delete manifest.systemAppItems
  zip.file('Wristo/export.json', JSON.stringify(manifest), { createFolders: false })
  expect(await readModularWatchface(arrayBuffer(await zip.generateAsync({ type: 'uint8array' })))).toEqual(d)
})
it('exports a real ZIP with native documents and preserves all editable slots on reimport', async () => {
  const design = createDesign()
  design.slots[2].kind = 'progress'
  design.slots[2].progress = 0.73
  const bytes = await buildModularWatchface(design, png)
  expect(Array.from(bytes.slice(0, 4))).toEqual([80, 75, 3, 4])
  const zip = await JSZip.loadAsync(bytes, { checkCRC32: true })
  expect(Object.keys(zip.files)).toHaveLength(6)
  expect(await readModularWatchface(arrayBuffer(bytes))).toEqual(design)
  expect(JSON.parse(await zip.file('face.json')!.async('string'))['face type']).toBe('whistler-digital')
})
it('uses Foundation-compatible binary plists with distinct design/slot entity IDs', () => {
  const design = createDesign()
  design.name = '专注 ☀️'
  const docs = nativeModularDocuments(design)
  const python = spawnSync(
    'python3',
    [
      '-c',
      `
import sys,json,plistlib,base64
face=json.load(sys.stdin)
out=[]
for key,c in face['complications'].items():
 if key=='date': continue
 archive=plistlib.loads(base64.b64decode(c['descriptor']['intent']))
 objects=archive['$objects']; root=objects[archive['$top']['root'].data]
 def resolve(uid):
  value=objects[uid.data]
  if isinstance(value,dict) and 'NS.keys' in value:
   return {resolve(k):resolve(v) for k,v in zip(value['NS.keys'],value['NS.objects'])}
  return value
 params=resolve(root['serializedParameters'])
 assert resolve(root['appIntentIdentifier'])=='ModularIntent'
 assert resolve(root['launchId'])=='io.wristo.garmin.watchkitapp'
 assert resolve(root['extensionBundleId'])=='io.wristo.garmin.watchkitapp.widgets'
 out.append(params['selection']['identifier'])
print(json.dumps(out))
`
    ],
    { input: JSON.stringify(docs.face), encoding: 'utf8' }
  )
  expect(python.status, python.stderr).toBe(0)
  expect(JSON.parse(python.stdout)).toEqual(positions.map((p) => `${design.id.toUpperCase()}:${p}`))
})
it('rejects missing configurations, invalid previews and tampered slot bindings', async () => {
  const design = createDesign()
  await expect(buildModularWatchface(design, new Uint8Array(24))).rejects.toThrow()
  const zip = await JSZip.loadAsync(await buildModularWatchface(design, png))
  const face = JSON.parse(await zip.file('face.json')!.async('string'))
  face.complications.center.descriptor.intent = face.complications['top left'].descriptor.intent
  zip.file('face.json', JSON.stringify(face))
  await expect(readModularWatchface(arrayBuffer(await zip.generateAsync({ type: 'uint8array' })))).rejects.toThrow('绑定')
  zip.remove('Wristo/design.json')
  await expect(readModularWatchface(arrayBuffer(await zip.generateAsync({ type: 'uint8array' })))).rejects.toThrow()
})

it('round trips mixed native/custom/off slots and omits disabled metadata', async () => {
  const d = createDesign()
  d.slots[0].source = 'system'
  d.slots[0].systemId = 'battery'
  d.slots[1].source = 'system'
  d.slots[1].systemId = 'weather'
  d.slots[3].source = 'off'
  d.showDate = false
  const docs = nativeModularDocuments(d)
  expect(docs.face.complications['top left']).toEqual({ app: 'battery' })
  expect((docs.face.complications.center as any).descriptor.kind).toBe('com.apple.weather.widget.conditions')
  expect(docs.face.complications['bottom left']).toMatchObject({
    app: 'io.wristo.garmin.watchkitapp',
    descriptor: { kind: 'WristoModular', extensionBundleIdentifier: 'io.wristo.garmin.watchkitapp.widgets' }
  })
  expect(docs.face.complications).not.toHaveProperty('bottom center')
  expect(docs.face.complications).not.toHaveProperty('date')
  expect(docs.metadata.complications_bundle_ids).not.toHaveProperty('bottom-center')
  expect(await readModularWatchface(arrayBuffer(await buildModularWatchface(d, png)))).toEqual(d)
  const zip = await JSZip.loadAsync(await buildModularWatchface(d, png))
  const metadata = docs.metadata
  metadata.complications_bundle_ids['top-left'] = 'com.example.wrong'
  zip.file('metadata.json', JSON.stringify(metadata))
  await expect(readModularWatchface(arrayBuffer(await zip.generateAsync({ type: 'uint8array' })))).rejects.toThrow('元数据')
})

it('preserves every catalog binding and rejects placing it in an unsupported family', async () => {
  const { systemComplications, supportsPosition, nativeSystemComplication } = await import('./systemComplications')
  for (const item of systemComplications) {
    for (const position of positions) {
      const d = createDesign()
      const slot = d.slots.find((s) => s.position === position)!
      slot.source = 'system'
      slot.systemId = item.id
      if (!supportsPosition(item, position)) {
        expect(() => nativeModularDocuments(d)).toThrow('不支持此位置')
        continue
      }
      const docs = nativeModularDocuments(d)
      const key = position.replace(/([A-Z])/g, ' $1').toLowerCase()
      expect(docs.face.complications[key]).toEqual(nativeSystemComplication(item.id, position === 'center' ? 'rectangular' : 'circular').binding)
      expect(await readModularWatchface(arrayBuffer(await buildModularWatchface(d, png)))).toEqual(d)
    }
  }
})
