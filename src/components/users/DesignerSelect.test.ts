// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import DesignerSelect from './DesignerSelect.vue'
import { getAdminRoles, searchAdminUsers } from '@/api/wristo/adminUsers'
vi.mock('@/api/wristo/adminUsers', () => ({ getAdminRoles: vi.fn(), searchAdminUsers: vi.fn() }))
const merchantSearch = vi.hoisted(() => vi.fn())
vi.mock('@/config/axios', () => ({ default: { get: merchantSearch } }))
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
  it('keeps role-filtered results without role details and excludes explicit mismatches', async () => {
    vi.mocked(searchAdminUsers).mockResolvedValue({ data: [
      { id: 1, username: 'Designer', roles: [designer] },
      { id: 2, username: 'User', roles: [{ id: 4, roleCode: 'ROLE_USER' }] },
      { id: 3, username: 'Empty roles', roles: [] },
      { id: 4, username: 'Missing roles' },
      { id: 8, username: 'Vista', roles: null },
      { id: 5, username: 'Multiple roles', roles: [designer, { id: 4, roleCode: 'ROLE_USER' }] },
    ] } as any)
    const wrapper = setup()
    await wrapper.findComponent({ name: 'ElSelect' }).props('remoteMethod')(' Av ')
    expect(searchAdminUsers).toHaveBeenCalledWith('Av', 20, designer.id)
    expect(wrapper.findAllComponents({ name: 'ElOption' }).map(option => option.props('value'))).toEqual([1, 3, 4, 8, 5])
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

it('displays and selects Vista when the merchant search omits role details', async () => {
  vi.mocked(getAdminRoles).mockResolvedValue({ data: [{ id: 3, roleCode: 'ROLE_MERCHANT' }] } as any)
  vi.mocked(searchAdminUsers).mockResolvedValue({ data: [
    { id: 8, username: 'Vista', email: 'wonder@wristo.io', roles: null },
  ] } as any)
  const wrapper = setup('ROLE_MERCHANT')
  const select = wrapper.findComponent({ name: 'ElSelect' })
  await select.props('remoteMethod')('Vista')
  expect(searchAdminUsers).toHaveBeenCalledWith('Vista', 20, 3)
  const option = wrapper.findComponent({ name: 'ElOption' })
  expect(option.props('value')).toBe(8)
  expect(option.attributes('label')).toContain('Vista')
  select.vm.$emit('update:model-value', 8)
  expect(wrapper.emitted('update:modelValue')).toEqual([[8]])
  select.vm.$emit('update:model-value', undefined)
  expect(wrapper.emitted('update:modelValue')).toEqual([[8], [undefined]])
  wrapper.unmount()
})

it('uses scoped merchant targets without calling admin user or role APIs', async () => {
 const wrapper = setup()
 await wrapper.setProps({ merchantTransfer: true })
 merchantSearch.mockResolvedValue({ data: [{ id: 9, username: 'Same controller' }] })
 await wrapper.findComponent({ name: 'ElSelect' }).props('remoteMethod')(' match ')
 expect(merchantSearch).toHaveBeenCalledWith('/dsn/merchant-transfers/targets', { params: { keyword: 'match' } })
 expect(getAdminRoles).not.toHaveBeenCalled()
 expect(searchAdminUsers).not.toHaveBeenCalled()
 expect(wrapper.findComponent({ name: 'ElOption' }).props('value')).toBe(9)
 wrapper.unmount()
})
