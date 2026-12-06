import { expect, it } from 'vitest'
import { webcrypto } from 'node:crypto'
import { spawnSync } from 'node:child_process'
import JSZip from 'jszip'
import { createDesign, positions } from './modularDesign'
import { buildModularWatchface, nativeModularDocuments, readModularWatchface } from './nativeModularPackage'
Object.defineProperty(globalThis, 'crypto', { value: webcrypto, configurable: true })
const png = Uint8Array.from(Buffer.from('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+aZ1sAAAAASUVORK5CYII=', 'base64'))
const arrayBuffer = (bytes: Uint8Array) => bytes.slice().buffer as ArrayBuffer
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
