// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { reactive } from 'vue'
import { beforeEach, afterEach, it, expect, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ load: vi.fn(), read: vi.fn(), loadDraft: vi.fn(), saveDraft: vi.fn(), export: vi.fn(), route: null as any, leave: null as any }))
vi.mock('vue-router', () => ({ useRoute: () => mocks.route, onBeforeRouteLeave: (fn: any) => { mocks.leave = fn }, onBeforeRouteUpdate: vi.fn() }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ userInfo: { id: 7 } }) }))
vi.mock('./nativeWatchfaceImport', () => ({ loadNativeWatchface: mocks.load, readNativeWatchface: mocks.read, loadNativeDraft: mocks.loadDraft, saveNativeDraft: mocks.saveDraft }))
vi.mock('./nativeWatchfaceEditing', async () => ({ ...await vi.importActual<any>('./nativeWatchfaceEditing'), exportNativeWatchface: mocks.export }))
import NativeWatchfaceView from './NativeWatchfaceView.vue'
let wrapper: any
const source = { name: '原生表盘', bytes: new ArrayBuffer(0), face: { 'face type': 'whistler-digital', version: 4, complications: { 'top left': { app: 'battery', opaque: 'preserve' }, 'bottom left': { app: 'third.party' } } }, metadata: {} }
async function setup() {
  wrapper = mount(NativeWatchfaceView, { global: { stubs: { RouterLink: { template: '<a><slot/></a>' }, ElButton: { props: ['disabled'], template: '<button :disabled="disabled"><slot/></button>' }, ComplicationBadge: true } } })
  await flushPromises()
  return wrapper
}
function button(text: string) { return wrapper.findAll('button').find((b: any) => b.text() === text)! }
beforeEach(() => {
  vi.clearAllMocks()
  mocks.route = reactive({ query: { native: 'native-id' } })
  mocks.load.mockResolvedValue({}); mocks.read.mockResolvedValue(source); mocks.loadDraft.mockResolvedValue(undefined); mocks.saveDraft.mockResolvedValue(undefined); mocks.export.mockResolvedValue(new Uint8Array([1,2,3]))
  vi.stubGlobal('URL', { createObjectURL: vi.fn(() => 'blob:test'), revokeObjectURL: vi.fn() })
  vi.spyOn(HTMLAnchorElement.prototype, 'click').mockImplementation(() => {})
})
afterEach(() => { wrapper?.unmount(); vi.restoreAllMocks(); vi.unstubAllGlobals() })
it('maps imported slots and saves editable selections, then restores them on reload', async () => {
  await setup()
  expect(wrapper.text()).toContain('电池')
  const select = wrapper.get('select[aria-label="复杂功能"]')
  await select.setValue('activity')
  expect(wrapper.text()).toContain('已修改 1 个位置')
  await button('保存到本机').trigger('click'); await flushPromises()
  expect(mocks.saveDraft).toHaveBeenCalledWith('7', 'native-id', expect.objectContaining({ selections: expect.objectContaining({ 'top left': 'activity' }) }))
  const draft = mocks.saveDraft.mock.calls[0][2]
  expect(button('保存到本机').attributes('disabled')).toBeDefined()
  wrapper.unmount(); mocks.loadDraft.mockResolvedValue(draft)
  await setup()
  expect(wrapper.get('select').element.value).toBe('activity')
  expect(wrapper.text()).toContain('已修改 1 个位置')
})
it('supports undo, redo, exact restore and exports the edited selection', async () => {
  await setup(); await wrapper.get('select').setValue('activity')
  await button('撤销').trigger('click'); expect(wrapper.get('select').element.value).toBe('original')
  await button('重做').trigger('click'); expect(wrapper.get('select').element.value).toBe('activity')
  await button('导出 .watchface').trigger('click'); await flushPromises()
  expect(mocks.export).toHaveBeenCalledWith(source, expect.objectContaining({ selections: expect.objectContaining({ 'top left': 'activity' }) }))
  await button('恢复此位置的原始配置').trigger('click')
  expect(wrapper.get('select').element.value).toBe('original')
  expect(wrapper.text()).toContain('配置与原始表盘一致')
})
it('keeps unknown components explicit and prompts before losing unsaved changes', async () => {
  await setup()
  await wrapper.findAll('.slot').find((b: any) => b.text().includes('third.party')).trigger('click')
  expect(wrapper.text()).toContain('原始绑定和参数会保留')
  await wrapper.get('select').setValue('off')
  const confirm = vi.spyOn(window, 'confirm').mockReturnValue(false)
  expect(mocks.leave()).toBe(false); expect(confirm).toHaveBeenCalledOnce()
  await button('保存到本机').trigger('click'); await flushPromises()
  expect(mocks.leave()).toBe(true)
})
it('reports save failures without marking changes saved', async () => {
  await setup(); await wrapper.get('select').setValue('activity')
  mocks.saveDraft.mockRejectedValue(new Error('磁盘空间不足'))
  await button('保存到本机').trigger('click'); await flushPromises()
  expect(wrapper.get('[role="alert"]').text()).toContain('磁盘空间不足')
  expect(button('保存到本机').attributes('disabled')).toBeUndefined()
})
