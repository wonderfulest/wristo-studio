// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DesignerSelect from './DesignerSelect.vue'
import { getAdminRoles, searchAdminUsers } from '@/api/wristo/adminUsers'
vi.mock('@/api/wristo/adminUsers', () => ({ getAdminRoles: vi.fn(), searchAdminUsers: vi.fn() }))
const designer = { id: 3, roleCode: 'ROLE_DESIGNER' }
const setup = (roleCode = 'ROLE_DESIGNER') => mount(DesignerSelect, {
  props: { placeholder: 'Search Designer', roleCode },
  global: { stubs: {
    ElSelect: { name: 'ElSelect', props: ['remoteMethod'], template: '<div><slot /></div>' },
    ElOption: { name: 'ElOption', props: ['value'], template: '<span />' },
  } },
})
beforeEach(() => {
  vi.resetAllMocks()
  vi.mocked(getAdminRoles).mockResolvedValue({ data: [designer] } as any)
})
describe('DesignerSelect', () => {
  it('excludes ordinary users and accounts without confirmed roles', async () => {
    vi.mocked(searchAdminUsers).mockResolvedValue({ data: [
      { id: 1, username: 'Designer', roles: [designer] },
      { id: 2, username: 'User', roles: [{ id: 4, roleCode: 'ROLE_USER' }] },
      { id: 3, username: 'Empty roles', roles: [] },
      { id: 4, username: 'Missing roles' },
      { id: 5, username: 'Multiple roles', roles: [designer, { id: 4, roleCode: 'ROLE_USER' }] },
    ] } as any)
    const wrapper = setup()
    await wrapper.findComponent({ name: 'ElSelect' }).props('remoteMethod')(' Av ')
    expect(searchAdminUsers).toHaveBeenCalledWith('Av', 20, designer.id)
    expect(wrapper.findAllComponents({ name: 'ElOption' }).map(option => option.props('value'))).toEqual([1, 5])
    wrapper.unmount()
  })
  it('does not search all accounts when the designer role is unavailable', async () => {
    vi.mocked(getAdminRoles).mockResolvedValue({ data: [] } as any)
    const wrapper = setup()
    await wrapper.findComponent({ name: 'ElSelect' }).props('remoteMethod')('Av')
    expect(searchAdminUsers).not.toHaveBeenCalled()
    expect(wrapper.findAllComponents({ name: 'ElOption' })).toHaveLength(0)
    wrapper.unmount()
  })
})

it('searches merchant role 3 and excludes designer-only accounts for the merchant filter', async () => {
  const merchant = { id: 3, roleCode: 'ROLE_MERCHANT' }
  const designerRole = { id: 4, roleCode: 'ROLE_DESIGNER' }
  vi.mocked(getAdminRoles).mockResolvedValue({ data: [merchant, designerRole] } as any)
  vi.mocked(searchAdminUsers).mockResolvedValue({ data: [
    { id: 10, username: 'Merchant', roles: [merchant] },
    { id: 11, username: 'Designer', roles: [designerRole] },
  ] } as any)
  const wrapper = setup('ROLE_MERCHANT')
  await wrapper.findComponent({ name: 'ElSelect' }).props('remoteMethod')('fit')
  expect(searchAdminUsers).toHaveBeenCalledWith('fit', 20, 3)
  expect(wrapper.findAllComponents({ name: 'ElOption' }).map(option => option.props('value'))).toEqual([10])
  wrapper.unmount()
})
