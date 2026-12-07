import { describe, it, expect } from 'vitest'
import JSZip from 'jszip'
import { readNativeWatchface } from './nativeWatchfaceImport'
async function fixture(type = 'california') {
  const zip = new JSZip()
  zip.file('face.json', JSON.stringify({ 'face type': type, version: 4, customization: { color: 'cream' }, complications: { custom: { app: 'third.party' } } }))
  zip.file('metadata.json', JSON.stringify({ version: 2 }))
  zip.file('Resources/unknown.bin', new Uint8Array([1,2,3]))
  return zip
}
async function file(zip: JSZip) {
  const bytes = await zip.generateAsync({ type: 'uint8array' })
  // jsdom File does not implement arrayBuffer.
  return { name: 'Native.watchface', size: bytes.length, arrayBuffer: async () => bytes.buffer } as File
}
describe('native Apple Watch import', () => {
  it('accepts native archives without Wristo data and preserves every original byte', async () => {
    const input = await file(await fixture())
    const result = await readNativeWatchface(input)
    expect(result.face['face type']).toBe('california')
    expect(new Uint8Array(result.bytes)).toEqual(new Uint8Array(await input.arrayBuffer()))
    const zip = await JSZip.loadAsync(result.bytes)
    expect(await zip.file('Resources/unknown.bin')!.async('uint8array')).toEqual(new Uint8Array([1,2,3]))
  })
  it('accepts future face types without silently converting templates', async () => {
    expect((await readNativeWatchface(await file(await fixture('future-face')))).face['face type']).toBe('future-face')
  })
  it('rejects missing native documents', async () => {
    const zip = await fixture(); zip.remove('metadata.json')
    await expect(readNativeWatchface(await file(zip))).rejects.toThrow('配置')
  })
  it('rejects unsafe resource paths', async () => {
    const zip = await fixture(); zip.file('../escape', 'bad')
    await expect(readNativeWatchface(await file(zip))).rejects.toThrow('路径')
  })
  it('rejects wrong extensions and oversized archives before reading', async () => {
    await expect(readNativeWatchface({ name: 'bad.zip', size: 1 } as File)).rejects.toThrow('.watchface')
    await expect(readNativeWatchface({ name: 'bad.watchface', size: 50_000_001 } as File)).rejects.toThrow('50 MB')
  })
})
