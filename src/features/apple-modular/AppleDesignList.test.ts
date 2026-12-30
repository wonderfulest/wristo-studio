// @vitest-environment jsdom
import { ElMessageBox } from 'element-plus'
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
vi.mock('@/stores/message', () => ({ useMessageStore: () => ({ success: vi.fn(), error: vi.fn() }) }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ locale: { value: 'zh' } }) }))
vi.mock('vue-router', () => ({ useRouter: () => ({ push: vi.fn() }) }))
const mocks = vi.hoisted(() => ({ progress: vi.fn(), withdraw: vi.fn(), publish: vi.fn(), list: vi.fn(), delete: vi.fn(), user: null as any }))
vi.mock('./appleDesignApi', () => ({ appleDesignApi: mocks }))
vi.mock('@/stores/user', async () => {
  const { reactive } = await import('vue')
  mocks.user = reactive({ userInfo: { id: 7 } })
  return { useUserStore: () => mocks.user }
})
import AppleDesignList from './AppleDesignList.vue'
let wrapper: ReturnType<typeof mount>
const row = { uid: 'saved-id', name: '我的照片', template: 'photos', version: 3, updatedAt: '2026-12-06T01:00:00Z' }
const mountList = () => {
  wrapper = mount(AppleDesignList, { global: { stubs: { RouterLink: { props: ['to'], template: '<a :data-target="JSON.stringify(to)"><slot /></a>' } } } })
  return flushPromises()
}
beforeEach(() => {
  vi.clearAllMocks()
  sessionStorage.clear()
  localStorage.clear()
  mocks.user.userInfo = { id: 7 }
  mocks.list.mockResolvedValue({ records: [row], total: 21 })
  mocks.delete.mockResolvedValue(true)
})
afterEach(() => {
  wrapper?.unmount()
  vi.restoreAllMocks()
})
it('lists saved designs and links back to the matching editor and account UID', async () => {
  await mountList()
  expect(wrapper.text()).toContain(row.name)
  const edit = wrapper.findAll('a').find((a) => a.text() === '继续编辑')!
  expect(JSON.parse(edit.attributes('data-target')!)).toEqual({ path: '/apple-watch/photos', query: { id: row.uid } })
})
it('paginates and resets page when searching', async () => {
  await mountList()
  await wrapper
    .findAll('button')
    .find((b) => b.text() === '下一页')!
    .trigger('click')
  await flushPromises()
  expect(mocks.list).toHaveBeenLastCalledWith(2, '')
  await wrapper.find('form input').setValue('照片')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  expect(mocks.list).toHaveBeenLastCalledWith(1, '照片')
})
it('requires confirmation and deletes using the displayed version', async () => {
  await mountList()
  vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel').mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
  const remove = wrapper.findAll('button').find((b) => b.text() === '删除')!
  await remove.trigger('click')
  await flushPromises()
  expect(mocks.delete).not.toHaveBeenCalled()
  await remove.trigger('click')
  await flushPromises()
  expect(mocks.delete).toHaveBeenCalledWith(row.uid, 3)
})
it('clears old account rows immediately and ignores delayed responses', async () => {
  let resolve!: (data: any) => void
  mocks.list
    .mockReturnValueOnce(
      new Promise((r) => {
        resolve = r
      })
    )
    .mockResolvedValueOnce({ records: [], total: 0 })
  await mountList()
  mocks.user.userInfo = { id: 8 }
  await flushPromises()
  resolve({ records: [row], total: 1 })
  await flushPromises()
  expect(wrapper.text()).not.toContain(row.name)
  expect(wrapper.text()).toContain('还没有保存到此账户')
})
it('shows list errors and supports retry', async () => {
  mocks.list.mockRejectedValueOnce(new Error('连接失败'))
  await mountList()
  expect(wrapper.get('[role="alert"]').text()).toContain('连接失败')
  await wrapper
    .findAll('button')
    .find((b) => b.text() === '刷新')!
    .trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain(row.name)
})
it('keeps invalid Apple imports in the list and reports validation errors', async () => {
  await mountList()
  const input = wrapper.get('input[type=file]')
  Object.defineProperty(input.element, 'files', { value: [new File(['bad'], 'bad.zip')] })
  await input.trigger('change')
  await flushPromises()
  expect(wrapper.get('[role=alert]').text()).toContain('请选择 .watchface')
})
it('restores search only for the same account', async () => {
  sessionStorage.setItem('studio:apple-list:7', JSON.stringify({ page: 2, search: 'Blue' }))
  await mountList()
  expect(mocks.list).toHaveBeenCalledWith(2, 'Blue')
  mocks.user.userInfo = { id: 8 }
  await flushPromises()
  expect(mocks.list).toHaveBeenLastCalledWith(1, '')
})

it('shows unsynced drafts only for their owner and omits saved copies', async () => {
  const { createDesign } = await import('./modularDesign')
  for (const [id, owner, version] of [['Local', 7, 0], ['Other', 8, 0], ['Synced', 7, 2]] as const) {
    const design = createDesign()
    design.name = id
    const key = `wristo.apple-modular.${owner}.draft.v1.${design.id}`
    localStorage.setItem(key, JSON.stringify(design))
    localStorage.setItem(key + '.version', String(version))
  }
  await mountList()
  expect(wrapper.text()).toContain('Local')
  expect(wrapper.text()).not.toContain('Other')
  expect(wrapper.text()).not.toContain('Synced')
  mocks.user.userInfo = { id: 8 }
  await flushPromises()
  expect(wrapper.text()).not.toContain('Local')
  expect(wrapper.text()).toContain('Other')
})

it('keeps the submission pending when the Studio confirmation is cancelled', async () => {
  mocks.user.userInfo.roles = [{ roleCode: 'ROLE_DESIGNER' }]
  mocks.progress.mockResolvedValue([{ ...row, status: 'pending', submissionId: 'ticket' }])
  const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel')
  await mountList()
  await wrapper.get('.review button').trigger('click')
  await flushPromises()
  expect(confirm).toHaveBeenCalledWith(expect.stringContaining(row.name), '撤回审核',
    expect.objectContaining({ confirmButtonText: '撤回审核', cancelButtonText: '取消', type: 'warning' }))
  expect(mocks.withdraw).not.toHaveBeenCalled()
  expect(wrapper.get('.review button').attributes('disabled')).toBeUndefined()
})

it('withdraws the exact pending version and retains the prior live version', async () => {
  mocks.user.userInfo.roles = [{ roleCode: 'ROLE_DESIGNER' }]
  mocks.progress.mockResolvedValue([{ ...row, status: 'pending', submissionId: 'ticket', liveVersion: 2 }])
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValue('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
  await mountList()
  expect(wrapper.text()).toContain('线上版本 v2')
  await wrapper.get('.review button').trigger('click')
  await flushPromises()
  expect(mocks.withdraw).toHaveBeenCalledWith('ticket')
})

it('confirms the saved app name and public nickname without asking for text', async () => {
  mocks.user.userInfo = { id: 7, nickname: 'Ocean', roles: [{ roleCode: 'ROLE_DESIGNER' }] }
  mocks.progress.mockResolvedValue([{ ...row, status: 'draft' }])
  const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValue('close')
  const prompt = vi.spyOn(window, 'prompt')
  await mountList()
  await wrapper.get('.review button').trigger('click')
  expect(confirm.mock.calls[0][0]).toEqual(expect.stringContaining(row.name))
  expect(confirm.mock.calls[0][0]).toEqual(expect.stringContaining('Ocean'))
  expect(prompt).not.toHaveBeenCalled()
})

it('publishes only the approved revision after confirmation and reads back the live offer', async () => {
  mocks.user.userInfo.roles = [{ roleCode: 'ROLE_DESIGNER' }]
  const approved = { ...row, status: 'approved', productId: '100001', reviewHash: 'a'.repeat(64), catalogVisible: true, accessType: 'FREE' }
  mocks.progress.mockResolvedValueOnce([approved]).mockResolvedValue([{ ...approved, status: 'online', offerId: 57, liveVersion: 3 }])
  mocks.publish.mockResolvedValue({ offerId: 57, catalogVisible: true })
  const confirm = vi.spyOn(ElMessageBox, 'confirm').mockRejectedValueOnce('cancel')
    .mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
  await mountList()
  const button = wrapper.get('.review button')
  expect(button.text()).toBe('发布上线')
  await button.trigger('click')
  await flushPromises()
  expect(confirm.mock.calls[0][0]).toContain(row.name)
  expect(mocks.publish).not.toHaveBeenCalled()
  await button.trigger('click')
  await flushPromises()
  expect(mocks.publish).toHaveBeenCalledWith(row.uid, 3, '100001', 'a'.repeat(64))
  expect(wrapper.text()).toContain('已上线')
  expect(wrapper.text()).toContain('#57')
  expect(wrapper.find('.review button').exists()).toBe(false)
})

it('distinguishes a release behind the closed Apple Watch entry from a visible one', async () => {
  mocks.user.userInfo.roles = [{ roleCode: 'ROLE_DESIGNER' }]
  mocks.progress.mockResolvedValue([{ ...row, status: 'online', productId: '100001', offerId: 57, liveVersion: 3, catalogVisible: false }])
  await mountList()
  expect(wrapper.text()).toContain('入口未开放')
  expect(wrapper.text()).not.toContain('已上线')
})

it('refreshes after a stale review without replaying the publication', async () => {
  mocks.user.userInfo.roles = [{ roleCode: 'ROLE_DESIGNER' }]
  mocks.progress.mockResolvedValueOnce([{ ...row, status: 'approved', productId: '100001', reviewHash: 'a'.repeat(64) }])
    .mockResolvedValue([{ ...row, status: 'testing' }])
  mocks.publish.mockRejectedValueOnce(new Error('审核已变更'))
  vi.spyOn(ElMessageBox, 'confirm').mockResolvedValueOnce('confirm' as Awaited<ReturnType<typeof ElMessageBox.confirm>>)
  await mountList()
  await wrapper.get('.review button').trigger('click')
  await flushPromises()
  expect(wrapper.text()).toContain('设备验收中')
  expect(wrapper.find('.review button').exists()).toBe(false)
})
