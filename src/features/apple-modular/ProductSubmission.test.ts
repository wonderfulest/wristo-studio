// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { describe, it, expect, vi, beforeEach } from 'vitest'
import { randomUUID } from 'node:crypto'
import { createDesign } from './modularDesign'
import ProductSubmission from './ProductSubmission.vue'

const mocks = vi.hoisted(() => ({ options: vi.fn(), submit: vi.fn(), user: { userInfo: { id: 7 }, isAdminUser: true } }))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))
vi.mock('./appleDesignApi', () => ({ studioProductApi: mocks }))
vi.mock('./modularPreview', () => ({ renderModularPreview: async () => new Uint8Array(30) }))
vi.mock('./nativeModularPackage', () => ({ buildModularWatchface: async () => new Uint8Array([1, 2]) }))
describe('Studio product selection', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    vi.stubGlobal('crypto', { randomUUID })
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    mocks.options.mockResolvedValue({ revision: 9, series: [{ id: 'first', name: '经典' }], policy: 'free' })
  })
  it('requires a saved design and explicit confirmation', async () => {
    const design = createDesign()
    const wrapper = mount(ProductSubmission, { props: { snapshot: JSON.stringify(design), version: 3, disabled: true } })
    await wrapper.get('button').trigger('click')
    expect(mocks.options).not.toHaveBeenCalled()
    await wrapper.setProps({ disabled: false })
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(mocks.submit).not.toHaveBeenCalled()
    mocks.submit.mockResolvedValue({ productId: '100000', productVersion: 1 })
    await wrapper.get('form').trigger('submit')
    await flushPromises()
    expect(mocks.submit).toHaveBeenCalledWith(design.id, 3, 9, 'first', 'free', new Uint8Array([1, 2]))
    expect(wrapper.text()).toContain('待设备验收')
    wrapper.unmount()
  })
})
