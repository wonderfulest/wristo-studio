// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ list: vi.fn(), delete: vi.fn(), user: null as any }))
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
  await wrapper.find('input').setValue('照片')
  await wrapper.find('form').trigger('submit')
  await flushPromises()
  expect(mocks.list).toHaveBeenLastCalledWith(1, '照片')
})
it('requires confirmation and deletes using the displayed version', async () => {
  await mountList()
  vi.spyOn(window, 'confirm').mockReturnValueOnce(false).mockReturnValueOnce(true)
  const remove = wrapper.findAll('button').find((b) => b.text() === '删除')!
  await remove.trigger('click')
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
