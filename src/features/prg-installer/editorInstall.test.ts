// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import type { Design } from '@/types/api/design'
import { installBuildState, matchingRelease, prgRevision, savePrgToFolder } from './editorInstall'

const file = {
  deviceId: 'venu3', id: 45, updatedAt: 140, prgUrl: 'https://example.org/venu3.prg',
  packageSize: 3, packageMd5: '900150983cd24fb0d6963f7d28e17f72'
}
const job = { id: 22, deviceId: 'venu3', createdAt: 120, packagingStatus: 'complete' }
const design = (task = {}, release = {}) => ({
  updatedAt: 100, product: { prgPackagingLog: { ...job, ...task }, prgRelease: { ...file, ...release } }
} as Design)

describe('installable releases', () => {
  it('requires the current device, a secure URL and a fresh build', () => {
    expect(installBuildState(design(), 'venu3')).toBe('ready')
    expect(installBuildState(design(), 'other')).toBe('confirm')
    expect(installBuildState(design({ createdAt: 80 }), 'venu3')).not.toBe('ready')
    expect(installBuildState(design({}, { updatedAt: 70 }), 'venu3')).not.toBe('ready')
    expect(matchingRelease(design({}, { prgUrl: 'javascript:invalid' }), 'venu3')).toBeUndefined()
    expect(matchingRelease(design({}, { deviceId: '' }), 'venu3')).toBeUndefined()
    expect(matchingRelease(design({}, { isDeleted: 1 }), 'venu3')).toBeUndefined()
    expect(matchingRelease(design({}, { productId: 99 }), 'venu3')).toBeUndefined()
  })
  it.each(['init', 'pending', 'processing', 'cancel_requested'])('never offers a previous download during %s', status => {
    expect(installBuildState(design({ packagingStatus: status }), 'venu3')).toBe('waiting')
  })
  it('waits for both a new task and a new file, including when the first poll returns an older task', () => {
    const baseline = { taskId: job.id, revision: prgRevision(design().product.prgRelease) }
    expect(installBuildState(design(), 'venu3', baseline)).toBe('waiting')
    expect(installBuildState(design({ id: 23 }), 'venu3', baseline)).toBe('waiting')
    expect(installBuildState(design({ id: 23 }, { id: 46 }), 'venu3', baseline)).toBe('ready')
    expect(installBuildState(design({ id: 23 }, { updatedAt: 161 }), 'venu3', baseline)).toBe('ready')
    expect(installBuildState(design({ id: 23 }, { prgUrl: file.prgUrl + '?signed=2', completedAt: 161 }), 'venu3', baseline)).toBe('waiting')
    expect(installBuildState(design({ createdAt: 162 }, { updatedAt: 161 }), 'venu3')).not.toBe('ready')
    expect(installBuildState(design({ id: 23, packagingStatus: 'failed' }), 'venu3', baseline)).toBe('failed')
    expect(installBuildState(design({ id: 23, packagingStatus: 'cancelled' }), 'venu3', baseline)).toBe('cancelled')
  })
})

describe('USB save through the browser picker', () => {
  afterEach(() => { vi.unstubAllGlobals() })
  function setup(data: string, name = 'example.prg') {
    const writer = { write: vi.fn(), close: vi.fn(), abort: vi.fn() }
    const createWritable = vi.fn().mockResolvedValue(writer)
    vi.stubGlobal('showSaveFilePicker', vi.fn().mockResolvedValue({ name, createWritable }))
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => new TextEncoder().encode(data).buffer }))
    return { writer, createWritable }
  }
  it('checks the release before writing to the user-selected path', async () => {
    const { writer } = setup('abc')
    expect(await savePrgToFolder(design().product.prgRelease!, () => true)).toBe(true)
    expect(writer.write).toHaveBeenCalledOnce()
    expect(writer.close).toHaveBeenCalledOnce()
  })
  it('refuses a destination without the Garmin extension before any writes', async () => {
    const { createWritable } = setup('abc', 'notes.txt')
    await expect(savePrgToFolder(design().product.prgRelease!, () => true)).rejects.toThrow('.prg')
    expect(createWritable).not.toHaveBeenCalled()
  })
  it('does not write a corrupted response or a file for a device that has changed', async () => {
    const { createWritable } = setup('xyz')
    await expect(savePrgToFolder(design().product.prgRelease!, () => true)).rejects.toThrow('checksum')
    expect(await savePrgToFolder(design().product.prgRelease!, () => false)).toBe(false)
    expect(createWritable).not.toHaveBeenCalled()
  })
})
