// @vitest-environment jsdom
import { flushPromises } from '@vue/test-utils'
import { effectScope, nextTick, reactive } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
import { useEditorInstall } from './useEditorInstall'

const mocks = vi.hoisted(() => ({
  get: vi.fn(), submit: vi.fn(), access: vi.fn(), download: vi.fn(), gate: vi.fn(),
  success: vi.fn(), error: vi.fn(), changed: vi.fn(), version: vi.fn(), user: null as any,
}))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))
vi.mock('@/stores/historyStore', () => ({ useHistoryStore: () => ({ hasUnsavedChanges: mocks.changed }) }))
vi.mock('@/stores/message', () => ({ useMessageStore: () => mocks }))
vi.mock('@/composables/useStudioMembershipGate', () => ({ useStudioMembershipGate: () => ({ requireExport: mocks.gate }) }))
vi.mock('@/api/wristo/design', () => ({ designApi: { getDesignByUid: mocks.get, submitPrgPackageTask: mocks.submit } }))
vi.mock('@/api/wristo/designUnlocks', () => ({ designUnlocksApi: { status: mocks.access } }))
vi.mock('@/utils/packageDownload', () => ({ downloadPackageFile: mocks.download }))
vi.mock('@/engine/services/designSaveVersion', () => ({ getDesignSaveVersion: mocks.version }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

const response = (product: object = {}, options = {}) => ({
  code: 0, data: { designUid: 'face', user: { id: 1 }, version: 4, updatedAt: 100, name: 'Orbit', product: { id: 5, ...product }, ...options }
})
const log = { id: 13, deviceId: 'venu3', createdAt: 110, packagingStatus: 'pending' }
const ready = {
  prgPackagingLog: { ...log, packagingStatus: 'complete' },
  prgRelease: { id: 11, deviceId: 'venu3', prgUrl: 'https://example.org/file.prg', updatedAt: 130 }
}
let scope: ReturnType<typeof effectScope>
beforeEach(() => {
  vi.useFakeTimers()
  vi.resetAllMocks()
  mocks.user = reactive({ userInfo: { id: 1 }, editorDevice: { deviceId: 'venu3' }, isStudioConsumer: false })
  mocks.get.mockResolvedValue(response())
  mocks.submit.mockResolvedValue({ code: 0, data: true })
  mocks.gate.mockReturnValue(true)
  mocks.version.mockReturnValue(4)
  scope = effectScope()
})
afterEach(() => { scope.stop(); vi.useRealTimers() })
function setup() {
  const props = reactive({ modelValue: true, designUid: 'face', save: vi.fn().mockResolvedValue(true) })
  return { props, ...scope.run(() => useEditorInstall(props))! }
}
it('saves edits once, builds once, polls in the background and hands off the matching release', async () => {
  mocks.changed.mockReturnValue(true)
  const s = setup()
  await flushPromises()
  expect(s.phase.value).toBe('confirm')
  s.props.save.mockImplementation(async () => { mocks.changed.mockReturnValue(false); return true })
  mocks.get.mockResolvedValueOnce(response()).mockResolvedValueOnce(response({ prgPackagingLog: log }))
  await Promise.all([s.build(), s.build()])
  expect(s.props.save).toHaveBeenCalledOnce()
  expect(mocks.submit).toHaveBeenCalledOnce()
  expect(mocks.submit).toHaveBeenCalledWith('face', 'venu3')
  expect(s.phase.value).toBe('waiting')
  s.props.modelValue = false; await nextTick()
  mocks.get.mockResolvedValue(response(ready))
  await vi.advanceTimersByTimeAsync(4000)
  expect(s.phase.value).toBe('ready')
  expect(mocks.success).toHaveBeenCalledOnce()
  s.props.modelValue = true; await flushPromises()
  await s.download(false)
  expect(mocks.download).toHaveBeenCalledWith(ready.prgRelease.prgUrl, 'Orbit', 'prg', 5)
  expect(s.phase.value).toBe('transfer')
  expect(vi.getTimerCount()).toBe(0)
})
it('blocks submission after failed save, failed membership checks and missing devices', async () => {
  mocks.changed.mockReturnValue(true)
  const s = setup(); await flushPromises()
  s.props.save.mockResolvedValue(false)
  await s.build()
  expect(s.error.value).toBe('install.notSaved')
  mocks.gate.mockReturnValue(false)
  await s.build()
  expect(s.props.save).toHaveBeenCalledOnce()
  mocks.user.editorDevice = null
  await s.build()
  expect(s.phase.value).toBe('device')
  expect(mocks.submit).not.toHaveBeenCalled()
})
it('checks consumer access before exposing a package', async () => {
  mocks.user.isStudioConsumer = true
  mocks.get.mockResolvedValue(response(ready))
  mocks.access.mockResolvedValue({ code: 0, data: { canInstall: false } })
  const s = setup(); await flushPromises()
  expect(s.phase.value).toBe('locked')
  await s.download(false); await s.build()
  expect(mocks.download).not.toHaveBeenCalled()
  expect(mocks.submit).not.toHaveBeenCalled()
})
it('rejects old responses after device change and stops polling on unmount', async () => {
  let resolve!: (result: unknown) => void
  mocks.get.mockImplementationOnce(() => new Promise(done => { resolve = done }))
  const s = setup()
  mocks.get.mockResolvedValue(response({ prgPackagingLog: { ...log, deviceId: 'fr965' } }))
  mocks.user.editorDevice.deviceId = 'fr965'
  await flushPromises()
  resolve(response(ready)); await flushPromises()
  expect(s.phase.value).toBe('waiting')
  expect(s.release.value).toBeUndefined()
  scope.stop()
  await vi.advanceTimersByTimeAsync(10000)
  expect(mocks.get).toHaveBeenCalledTimes(2)
})
it('rejects a stale server version and refuses a ready file after new local edits', async () => {
  mocks.get.mockResolvedValueOnce(response(ready, { version: 5 })).mockResolvedValue(response(ready))
  const s = setup(); await flushPromises()
  expect(s.error.value).toBe('install.version')
  s.refresh(); await flushPromises()
  expect(s.phase.value).toBe('ready')
  mocks.changed.mockReturnValue(true)
  await s.download(false); await flushPromises()
  expect(mocks.download).not.toHaveBeenCalled()
  expect(s.phase.value).toBe('confirm')
})
it('recovers after a transient polling error without submitting again', async () => {
  mocks.get.mockResolvedValueOnce(response({ prgPackagingLog: log })).mockRejectedValueOnce(Error('offline')).mockResolvedValue(response(ready))
  const s = setup(); await flushPromises()
  await vi.advanceTimersByTimeAsync(8000)
  expect(s.phase.value).toBe('ready')
  expect(mocks.submit).not.toHaveBeenCalled()
})
it('continues polling across quick dialog toggles and accepts an in-place PRG update', async () => {
  const previous = {
    prgRelease: { ...ready.prgRelease, updatedAt: 80 },
    prgPackagingLog: { ...ready.prgPackagingLog, id: 10, createdAt: 70 }
  }
  mocks.get.mockResolvedValue(response(previous))
  const s = setup()
  await flushPromises()
  await s.build()
  expect(s.phase.value).toBe('waiting')
  s.props.modelValue = false
  await nextTick()
  s.props.modelValue = true
  await nextTick()
  s.props.modelValue = false
  await nextTick()
  mocks.get.mockResolvedValueOnce(response({ ...ready, prgRelease: previous.prgRelease })).mockResolvedValue(response(ready))
  await vi.advanceTimersByTimeAsync(4000)
  expect(s.phase.value).toBe('waiting')
  await vi.advanceTimersByTimeAsync(4000)
  expect(s.phase.value).toBe('ready')
  expect(mocks.submit).toHaveBeenCalledOnce()
  expect(mocks.success).toHaveBeenCalledOnce()
})
it('does not offer a download for a non-owner or a newer cloud revision', async () => {
  mocks.get.mockResolvedValue(response(ready, { user: { id: 2 } }))
  const s = setup()
  await flushPromises()
  expect(s.error.value).toBe('auth.forbidden')
  await s.download(false)
  expect(mocks.download).not.toHaveBeenCalled()
  expect(mocks.submit).not.toHaveBeenCalled()
})
