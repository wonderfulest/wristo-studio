// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn(), error: vi.fn(), success: vi.fn() }))
vi.mock('@/api/wristo/paymentConfig', () => ({ paymentConfigApi: mocks }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ isMerchantUser: true, isAdminUser: false }) }))
vi.mock('@/stores/message', () => ({ useMessageStore: () => mocks }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
import PaymentSettings from './PaymentSettings.vue'
const config = { paymentMethod: 'garmin', price: 2.49, trialLasts: 0, version: 3 }
const mountSettings = () => mount(PaymentSettings, { props: { designUid: 'copy', designVersion: 8 }, global: { stubs: {
  ElFormItem: { template: '<div><slot/></div>' },
  ElSelect: { props: ['modelValue', 'disabled'], emits: ['update:modelValue', 'change'], template: '<select :disabled="disabled" :value="modelValue" @change="$emit(\'update:modelValue\', isNaN(Number($event.target.value)) ? $event.target.value : Number($event.target.value)); $emit(\'change\')"><slot/></select>' },
  ElOption: { props: ['value'], template: '<option :value="value">{{value}}</option>' },
  ElInputNumber: { props: ['modelValue', 'disabled'], emits: ['update:modelValue'], template: '<input :disabled="disabled" :value="modelValue" @input="$emit(\'update:modelValue\', Number($event.target.value))" />' },
  ElButton: { props: ['disabled'], emits: ['click'], template: '<button :disabled="disabled" @click="$emit(\'click\')"><slot/></button>' },
} } })
beforeEach(() => { vi.clearAllMocks(); mocks.get.mockResolvedValue({ code: 0, data: { ...config } }); mocks.save.mockResolvedValue({ code: 0, data: { ...config, price: 2.99, version: 4 } }) })
it('does not save on load or edit; saves only explicitly with loaded version', async () => {
  const wrapper = mountSettings(); await flushPromises()
  expect(mocks.save).not.toHaveBeenCalled()
  await wrapper.findAll('select')[1].setValue('2.99')
  expect(wrapper.vm.assertSaved()).toBe(false)
  expect(mocks.save).not.toHaveBeenCalled()
  await wrapper.get('[data-testid="save-payment"]').trigger('click'); await flushPromises()
  expect(mocks.save).toHaveBeenCalledWith('copy', { paymentMethod: 'garmin', price: 2.99, trialLasts: 0, expectedVersion: 3, expectedDesignVersion: 8 })
  expect(wrapper.vm.version).toBe(4); expect(wrapper.vm.assertSaved()).toBe(true)
})
it('failed loading never falls back to writable free defaults', async () => {
  mocks.get.mockRejectedValue(new Error('offline'))
  const wrapper = mountSettings(); await flushPromises()
  expect(wrapper.vm.assertSaved()).toBe(false)
  expect(wrapper.find('[data-testid="save-payment"]').exists()).toBe(false)
  expect(mocks.save).not.toHaveBeenCalled()
})
it('conflict blocks retries and submission until explicitly reloaded', async () => {
  mocks.save.mockResolvedValue({ code: 409, msg: 'Payment settings changed' })
  const wrapper = mountSettings(); await flushPromises()
  await wrapper.findAll('select')[1].setValue('2.99')
  await wrapper.get('[data-testid="save-payment"]').trigger('click'); await flushPromises()
  expect(wrapper.vm.assertSaved()).toBe(false)
  expect(wrapper.get('[data-testid="save-payment"]').attributes('disabled')).toBeDefined()
  expect(mocks.save).toHaveBeenCalledTimes(1)
  mocks.get.mockResolvedValue({ code: 0, data: { ...config, version: 4 } })
  await wrapper.vm.load(); expect(wrapper.vm.version).toBe(4)
})
it('ignores a late response belonging to another app', async () => {
  let resolve!: (value: unknown) => void
  mocks.get.mockImplementationOnce(() => new Promise(r => { resolve = r }))
  const wrapper = mountSettings()
  await wrapper.setProps({ designUid: 'new-copy' }); await flushPromises()
  resolve({ code: 0, data: { ...config, version: 99 } }); await flushPromises()
  expect(wrapper.vm.version).toBe(3)
})

it('allows explicit initialization of unchanged legacy paid settings', async () => {
  mocks.get.mockResolvedValue({ code: 0, data: { ...config, version: 0 } })
  const wrapper = mountSettings(); await flushPromises()
  expect(wrapper.get('[data-testid="save-payment"]').attributes('disabled')).toBeUndefined()
  await wrapper.get('[data-testid="save-payment"]').trigger('click'); await flushPromises()
  expect(mocks.save).toHaveBeenCalledWith('copy', expect.objectContaining({ expectedVersion: 0, expectedDesignVersion: 8 }))
})

it.each(['garmin', 'wpay'])('lets %s select and save $19.99 without changing price on load', async (paymentMethod) => {
  mocks.get.mockResolvedValue({ code: 0, data: { ...config, paymentMethod, price: 19 } })
  mocks.save.mockResolvedValue({ code: 0, data: { ...config, paymentMethod, price: 19.99, version: 4 } })
  const wrapper = mountSettings(); await flushPromises()
  expect(mocks.save).not.toHaveBeenCalled()
  const select = wrapper.findAll('select')[1]
  expect(select.findAll('option')).toHaveLength(78)
  await select.setValue('19.99')
  await wrapper.get('[data-testid="save-payment"]').trigger('click'); await flushPromises()
  expect(mocks.save).toHaveBeenCalledWith('copy', expect.objectContaining({ paymentMethod, price: 19.99 }))
  expect(wrapper.vm.assertSaved()).toBe(true)
})

it.each([['wpay', 9.99, 9.99], ['wpay', 2.39, 1.99], ['free', 0, 1.99]])(
  'switching from %s ($%s) to Garmin immediately selects a supported tier', async (paymentMethod, price, expectedPrice) => {
    mocks.get.mockResolvedValue({ code: 0, data: { ...config, paymentMethod, price, trialLasts: 0.25 } })
    const wrapper = mountSettings(); await flushPromises()
    await wrapper.findAll('select')[0].setValue('garmin')
    const priceSelect = wrapper.findAll('select')[1]
    expect(priceSelect.findAll('option')).toHaveLength(78)
    expect((priceSelect.element as HTMLSelectElement).value).toBe(String(expectedPrice))
    expect(wrapper.find('input').exists()).toBe(false)
    expect(mocks.save).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="save-payment"]').trigger('click'); await flushPromises()
    expect(mocks.save).toHaveBeenCalledWith('copy', expect.objectContaining({ paymentMethod: 'garmin', price: expectedPrice, trialLasts: 0 }))
  },
)

it.each(['wpay', 'garmin'])('blocks legacy non-tier %s prices until explicitly selected', async (paymentMethod) => {
  mocks.get.mockResolvedValue({ code: 0, data: { ...config, paymentMethod, price: 2.39, version: 0 } })
  const wrapper = mountSettings(); await flushPromises()
  expect(await wrapper.vm.saveIfChanged()).toBe(false)
  expect(mocks.save).not.toHaveBeenCalled()
  expect(wrapper.text()).toContain('payment.selectPriceTier')
  await wrapper.findAll('select')[1].setValue('2.49')
  expect(await wrapper.vm.saveIfChanged()).toBe(true)
  expect(mocks.save).toHaveBeenCalledWith('copy', expect.objectContaining({ price: 2.49 }))
})
