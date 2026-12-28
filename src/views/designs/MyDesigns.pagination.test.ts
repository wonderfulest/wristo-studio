// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { nextTick } from 'vue'
import { ElMessageBox } from 'element-plus'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ remove: vi.fn(), success: vi.fn(), get: vi.fn(), refresh: vi.fn(), error: vi.fn(), user: null as any }))
vi.mock('@/api/wristo/design', () => ({ designApi: { getDesignCards: mocks.get, deleteDesign: mocks.remove } }))
vi.mock('@/stores/user', async () => {
  const { reactive } = await import('vue')
  mocks.user = reactive({ userInfo: { id: 7, roles: [], device: { deviceId: 'venu3' } }, isAdminUser: true, refreshUserInfo: mocks.refresh })
  return { useUserStore: () => mocks.user }
})
vi.mock('@/stores/message', () => ({ useMessageStore: () => ({ error: mocks.error, success: mocks.success }) }))
vi.mock('@/utils/errorMessage', () => ({ showErrorOnce: mocks.error }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
vi.mock('@/components/common/DeviceDisplay.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/users/DesignerSelect.vue', () => ({ default: { name: 'DesignerSelect', template: '<div />' } }))
vi.mock('./DesignCard.vue', () => ({ default: { name: 'DesignCard', props: ['design'], template: '<div class="test-card">{{ design.name }}</div>' } }))
import MyDesigns from './MyDesigns.vue'
let wrapper: ReturnType<typeof mount>
let resize: ResizeObserverCallback
let width = 900
const response = (name: string, count = 8) => ({ code: 0, data: { total: 99, list: Array.from({ length: count }, (_, id) => ({ id, name, designUid: `d${id}`, designStatus: 'draft' })) } })
beforeEach(() => {
  vi.clearAllMocks(); mocks.user.isAdminUser = true; mocks.user.userInfo.roles = []; width = 900; mocks.user.userInfo.device.deviceId = 'venu3'
  localStorage.clear(); localStorage.setItem('wristo-studio:design-view-mode', 'grid')
  vi.spyOn(HTMLElement.prototype, 'getBoundingClientRect').mockImplementation(() => ({ width } as DOMRect))
  vi.stubGlobal('ResizeObserver', class { constructor(cb: ResizeObserverCallback) { resize = cb } observe() {} disconnect() {} })
  mocks.get.mockResolvedValue(response('Face')); mocks.refresh.mockResolvedValue(undefined)
})
afterEach(() => { wrapper?.unmount(); vi.restoreAllMocks(); vi.unstubAllGlobals(); vi.useRealTimers() })
async function setup() {
  wrapper = mount(MyDesigns, { global: { stubs: {
    Icon: true, RouterLink: true, ElInput: true, ElDatePicker: true, ElSelect: true, ElOption: true, ElButton: true, ElSegmented: true, ElSwitch: true, ElCheckbox: true, ElInputNumber: true,
    ElDialog: true, ElPagination: { name: 'ElPagination', props: ['pageSize', 'currentPage', 'pageSizes'], template: '<div />' },
  } } })
  await flushPromises()
}
describe('My Designs request coordination', () => {
  it('supports admin selection in both views and clears it when paging or editing filters', async () => {
    mocks.get.mockResolvedValue({ code: 0, data: { total: 99, list: [
      { id: 1, name: 'Transferable', product: { appId: 101 } },
      { id: 2, name: 'No app' },
    ] } })
    await setup()
    const vm = wrapper.vm as any
    expect(wrapper.findAll('.design-selection')).toHaveLength(0)
    expect(wrapper.find('.batch-actions').exists()).toBe(false)
    vm.toggleBatchMode()
    await nextTick()
    expect(vm.selectedDesignIds).toEqual([])
    const boxes = wrapper.findAll('.design-selection')
    expect(boxes).toHaveLength(2)
    vm.toggleDesignSelection(vm.designs[0], true)
    vm.toggleDesignSelection(vm.designs[1], true)
    await nextTick()
    expect(vm.selectedDesignIds).toEqual([1, 2])
    vm.viewMode = 'list'
    await flushPromises()
    expect(wrapper.find('.design-collection--list').exists()).toBe(true)
    vm.toggleDesignSelection(vm.designs[0], true)
    vm.searchName = 'new filter'
    await nextTick()
    expect(vm.selectedDesignIds).toEqual([])
    vm.toggleDesignSelection(vm.designs[0], true)
    vm.currentPage = 2
    await flushPromises()
    expect(vm.selectedDesignIds).toEqual([])
    vm.toggleBatchMode()
    await nextTick()
    expect(vm.selectedDesignIds).toEqual([])
    expect(wrapper.findAll('.design-selection')).toHaveLength(0)
    mocks.user.isAdminUser = false
    await flushPromises()
    expect(wrapper.findAll('.design-selection')).toHaveLength(0)
    expect(wrapper.find('.batch-actions').exists()).toBe(false)
  })
  it('applies publication dates, resets pagination, persists them and clears them on reset', async () => {
    await setup()
    const vm = wrapper.vm as any
    vm.currentPage = 2
    await flushPromises()
    const picker = wrapper.findComponent({ name: 'ElDatePicker' })
    picker.vm.$emit('update:modelValue', ['2026-12-11', '2026-12-11'])
    picker.vm.$emit('change')
    await flushPromises()
    const expected = {
      publishedFrom: new Date(2026, 11, 11).toISOString(),
      publishedBefore: new Date(2026, 11, 12).toISOString(),
    }
    expect(mocks.get.mock.lastCall?.[0]).toMatchObject({ pageNum: 1, ...expected })
    expect(JSON.parse(localStorage.getItem('wristo-studio:my-designs:search')!).publishedDateRange)
      .toEqual(['2026-12-11', '2026-12-11'])
    vm.currentPage = 2
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0]).toMatchObject({ pageNum: 2, ...expected })
    vm.resetSearch()
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0].publishedFrom).toBeUndefined()
    expect(mocks.get.mock.lastCall?.[0].publishedBefore).toBeUndefined()
    expect(vm.publishedDateRange).toBeNull()
  })
  it('restores dates for regular users and clears both request boundaries with the picker', async () => {
    mocks.user.isAdminUser = false
    localStorage.setItem('wristo-studio:my-designs:search', JSON.stringify({ publishedDateRange: ['2026-12-01', '2026-12-11'] }))
    await setup()
    expect(mocks.get.mock.lastCall?.[0].publishedFrom).toBe(new Date(2026, 11, 1).toISOString())
    const picker = wrapper.findComponent({ name: 'ElDatePicker' })
    picker.vm.$emit('update:modelValue', null)
    picker.vm.$emit('change')
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0].publishedFrom).toBeUndefined()
    expect(mocks.get.mock.lastCall?.[0].publishedBefore).toBeUndefined()
  })
  it('prompts only on an empty unfiltered collection, including after a saved date filter is reset', async () => {
    mocks.user.isAdminUser = false
    mocks.get.mockResolvedValue({ code: 0, data: { total: 0, list: [] } })
    localStorage.setItem('wristo-studio:my-designs:search', JSON.stringify({ publishedDateRange: ['2026-12-01', '2026-12-11'] }))
    await setup()
    const vm = wrapper.vm as any
    expect(vm.noDesignDialogVisible).toBe(false)
    vm.resetSearch()
    await flushPromises()
    expect(vm.noDesignDialogVisible).toBe(true)
    vm.searchName = 'Orbit'
    vm.handleSearch()
    await flushPromises()
    expect(vm.noDesignDialogVisible).toBe(false)
  })
  it('applies IQ failure filtering across pages and clears it on reset', async () => {
    await setup()
    const vm = wrapper.vm as any
    vm.currentPage = 2
    await flushPromises()
    vm.iqPackagingFailed = 'failed'
    vm.handleStatusChange()
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0]).toMatchObject({ pageNum: 1, iqPackagingFailed: true })
    vm.currentPage = 2
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0]).toMatchObject({ pageNum: 2, iqPackagingFailed: true })
    vm.resetSearch()
    await flushPromises()
    expect(mocks.get.mock.lastCall?.[0].iqPackagingFailed).toBeUndefined()
  })
  it('defaults to Grid and groups administrator controls', async () => {
    localStorage.removeItem('wristo-studio:design-view-mode')
    await setup()
    expect(wrapper.find('.design-collection--grid').exists()).toBe(true)
    expect(wrapper.find('.admin-filters .designer-filter').exists()).toBe(true)
    expect(wrapper.find('.admin-filters .version-field').exists()).toBe(true)
    expect(wrapper.find('.filter-fields .designer-filter').exists()).toBe(false)
  })
  it('hides admin filters and does not send a saved version for regular users', async () => {
    mocks.user.isAdminUser = false
    localStorage.setItem('wristo-studio:my-designs:search', JSON.stringify({ packagedVersion: '2.10.0', packagedVersionOperator: 'lt' }))
    await setup()
    expect(wrapper.find('.admin-filters').exists()).toBe(false)
    expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ packagedVersion: undefined, packagedVersionOperator: undefined, scope: 'mine' }))
  })
  it('requests exactly two rows once on mount using summary mode', async () => {
    await setup()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenCalledWith(expect.objectContaining({ pageNum: 1, pageSize: 8, summaryOnly: true, device: 'venu3' }))
    expect(wrapper.findAll('.test-card')).toHaveLength(8)
  })
  it('issues only one request when page size changes on a later page', async () => {
    await setup()
    const pager = wrapper.findComponent({ name: 'ElPagination' })
    pager.vm.$emit('update:currentPage', 3); await flushPromises(); mocks.get.mockClear()
    pager.vm.$emit('update:pageSize', 12); await flushPromises()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenCalledWith(expect.objectContaining({ pageNum: 1, pageSize: 12 }))
  })
  it('resets a later page and requests once when device or creator changes', async () => {
    await setup()
    const pager = wrapper.findComponent({ name: 'ElPagination' })
    pager.vm.$emit('update:currentPage', 3); await flushPromises(); mocks.get.mockClear()
    mocks.user.userInfo.device.deviceId = 'fenix8'; await flushPromises()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ pageNum: 1, device: 'fenix8' }))
    pager.vm.$emit('update:currentPage', 3); await flushPromises(); mocks.get.mockClear()
    wrapper.findComponent({ name: 'DesignerSelect' }).vm.$emit('update:modelValue', 42); await flushPromises()
    expect(mocks.get).toHaveBeenCalledTimes(1)
    expect(mocks.get).toHaveBeenLastCalledWith(expect.objectContaining({ pageNum: 1, creatorUserId: 42 }))
  })
  it('does not allow an older request to replace the resized grid', async () => {
    let resolve!: (value: unknown) => void
    mocks.get.mockReturnValueOnce(new Promise(r => { resolve = r }))
    await setup()
    vi.useFakeTimers()
    width = 1200; resize([], {} as ResizeObserver)
    mocks.get.mockResolvedValue(response('New', 10))
    await vi.advanceTimersByTimeAsync(180); await nextTick()
    resolve(response('Old')); await vi.advanceTimersByTimeAsync(0); await nextTick()
    expect(wrapper.findAll('.test-card')).toHaveLength(10)
    expect(wrapper.text()).toContain('New')
    expect(wrapper.text()).not.toContain('Old')
    expect(mocks.get).toHaveBeenCalledTimes(2)
  })
})

async function deleteFirst() {
  wrapper.findComponent({ name: 'DesignCard' }).vm.$emit('delete', { id: 0, name: 'Face', designUid: 'd0' })
  await flushPromises()
}
it('confirms administrator deletion and refreshes the current list', async () => {
  const confirm = vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as any)
  mocks.remove.mockResolvedValue({ code: 0 })
  await setup()
  await deleteFirst()
  expect(confirm).toHaveBeenCalled()
  expect(mocks.remove).toHaveBeenCalledWith('d0')
  expect(mocks.get).toHaveBeenCalledTimes(2)
})
it('does not delete after cancellation', async () => {
  vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('cancel')
  await setup()
  await deleteFirst()
  expect(mocks.remove).not.toHaveBeenCalled()
})
it('rejects deletion from a regular user', async () => {
  mocks.user.isAdminUser = false
  const confirm = vi.spyOn(ElMessageBox, 'confirm')
  await setup()
  await deleteFirst()
  expect(confirm).not.toHaveBeenCalled()
  expect(mocks.remove).not.toHaveBeenCalled()
})
it('keeps the list on API failure', async () => {
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as any)
  mocks.remove.mockResolvedValue({ code: 1, msg: 'Cannot delete' })
  await setup()
  await deleteFirst()
  expect(mocks.error).toHaveBeenCalledWith('Cannot delete')
  expect(mocks.get).toHaveBeenCalledTimes(1)
})

it('opens batch selection for merchants and limits actions to transfer and packaging', async () => {
 mocks.user.isAdminUser = false
 mocks.user.userInfo.roles = [{ roleCode: 'ROLE_MERCHANT' }]
 await setup()
 const vm = wrapper.vm as any
 vm.toggleBatchMode(); await nextTick()
 expect(wrapper.find('.batch-actions').exists()).toBe(true)
 expect(wrapper.findAll('.design-selection')).toHaveLength(8)
 const batch = wrapper.findComponent({ name: 'BatchDesignActions' }).vm as any
 expect(batch.availableActions).toEqual(['transfer', 'submit', 'prg', 'cancelIq', 'cancelPrg'])
 vm.toggleDesignSelection(vm.designs[0], true); await nextTick()
 expect(vm.selectedDesignIds).toEqual([0])
 mocks.user.userInfo.roles = []; await nextTick()
 expect(wrapper.find('.batch-actions').exists()).toBe(false)
 expect(vm.selectedDesignIds).toEqual([])
})
