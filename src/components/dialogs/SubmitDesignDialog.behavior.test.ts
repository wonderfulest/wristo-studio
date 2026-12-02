// @vitest-environment jsdom
import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount } from '@vue/test-utils'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { Design } from '@/types/api/design'
import type { ProductTag } from '@/types/api/productTag'

const mocks = vi.hoisted(() => ({
  getPayment: vi.fn(),
  savePayment: vi.fn(),
  getPackagingDevices: vi.fn(),
  getDesignByUid: vi.fn(),
  submitDesign: vi.fn(),
  checkSourceDuplicate: vi.fn(),
  updateDesign: vi.fn(),
  submitPrgPackageTask: vi.fn(),
  getDsnProductTagsPage: vi.fn(),
  getBundles: vi.fn(),
  messageError: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn(),
}))

vi.mock('@/api/wristo/paymentConfig', () => ({ paymentConfigApi: { get: mocks.getPayment, save: mocks.savePayment } }))

vi.mock('@/api/wristo/design', () => ({
  designApi: {
    getPackagingDevices: mocks.getPackagingDevices,
    getDesignByUid: mocks.getDesignByUid,
    submitDesign: mocks.submitDesign,
    checkSourceDuplicate: mocks.checkSourceDuplicate,
    updateDesign: mocks.updateDesign,
    submitPrgPackageTask: mocks.submitPrgPackageTask,
  },
}))
vi.mock('@/api/wristo/productTags', () => ({ getProductTagsPage: mocks.getDsnProductTagsPage }))
vi.mock('@/api/wristo/products', () => ({
  productsApi: { getBundles: mocks.getBundles, generateDescription: vi.fn() },
}))
vi.mock('@/stores/message', () => ({
  useMessageStore: () => ({
    error: mocks.messageError,
    success: mocks.messageSuccess,
    warning: mocks.messageWarning,
  }),
}))
vi.mock('@/stores/user', () => ({
  useUserStore: () => ({
    isMerchantUser: true,
    isAdminUser: false,
    userInfo: { id: 10, device: { deviceId: 'device' } },
  }),
}))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('element-plus', () => ({ ElMessage: { error: vi.fn(), success: vi.fn() } }))

import { ElMessage } from 'element-plus'
import { showErrorOnce } from '@/utils/errorMessage'
import SubmitDesignDialog from './SubmitDesignDialog.vue'

const tag = (id: number, tagGroup = 'style', status = 1): ProductTag => ({
  id,
  name: `tag-${id}`,
  slug: `tag-${id}`,
  tagGroup,
  sort: id,
  status,
})

const selectedTags = [tag(8), tag(6), tag(4), tag(9), tag(2), tag(7), tag(404)]
const apiTags = [tag(7), tag(2), tag(100, 'feature'), tag(9), tag(101, 'style', 0), tag(4), tag(6), tag(8)]

const designDetail = {
  designUid: 'design-uid',
  version: 17,
  name: 'Design',
  description: 'Description',
  product: {
    id: 22,
    trialLasts: 0.25,
    tags: selectedTags,
    bundles: [],
    payment: null,
    lastGoLive: null,
  },
} as unknown as Design

const ElFormStub = defineComponent({
  setup(_, { slots, expose }) {
    expose({ validate: vi.fn().mockResolvedValue(true) })
    return () => h('form', slots.default?.())
  },
})

const StyleTagSelectorStub = defineComponent({
  name: 'StyleTagSelector',
  props: {
    tagIds: { type: Array, required: true },
    tags: { type: Array, required: true },
    loading: Boolean,
    disabled: Boolean,
  },
  emits: ['update:tagIds'],
  template: '<div class="style-tag-selector" />',
})

const stubs = {
  PaymentSettings: defineComponent({ setup(_, { expose }) {
    expose({ saveIfChanged: async () => true, assertSaved: () => true, version: 3 })
    return () => h('div', { 'data-testid': 'independent-payment' })
  } }),
  ElDialog: {
    props: ['modelValue'],
    template: '<div v-if="modelValue" class="dialog"><slot/><slot name="footer"/></div>',
  },
  ElForm: ElFormStub,
  ElFormItem: { template: '<div><slot/></div>' },
  ElSelect: true,
  ElOption: true,
  ElInput: true,
  ElInputNumber: true,
  ElRadioGroup: { template: '<div><slot/></div>' },
  ElRadio: { template: '<span><slot/></span>' },
  ElRadioButton: { template: '<span><slot/></span>' },
  ElButton: {
    emits: ['click'],
    template: '<button @click="$emit(\'click\')"><slot/></button>',
  },
  StyleTagSelector: StyleTagSelectorStub,
  BundleSelector: true,
}

const mountDialog = () => mount(SubmitDesignDialog, { global: { stubs } })

type ShowOptions = { mode: 'prg-build'; deviceId: string }

const showDialog = async (wrapper: ReturnType<typeof mountDialog>, options?: ShowOptions) => {
  await (wrapper.vm as unknown as { show: (design: Design, options?: ShowOptions) => Promise<void> }).show(designDetail, options)
  await flushPromises()
  await nextTick()
}

const confirm = async (wrapper: ReturnType<typeof mountDialog>) => {
  await wrapper.findAll('button').at(-1)!.trigger('click')
  await flushPromises()
}

describe('SubmitDesignDialog style tag behavior', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getPackagingDevices.mockResolvedValue({ code: 0, data: {
      devices: [{ deviceId: 'venu2', displayName: 'Venu 2', memoryBytes: 131072 }, { deviceId: 'venu3', displayName: 'Venu 3', memoryBytes: 524288 }],
      selectedDeviceIds: ['venu2', 'venu3'],
    } })
    mocks.getDesignByUid.mockResolvedValue({ code: 0, data: structuredClone(designDetail) })
    mocks.getDsnProductTagsPage.mockResolvedValue({
      code: 0,
      data: { pageNum: 1, pageSize: 20, total: apiTags.length, pages: 1, list: apiTags },
    })
    mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
    mocks.submitDesign.mockResolvedValue({ code: 0, data: true })
    mocks.checkSourceDuplicate.mockResolvedValue({ code: 0, data: false })
    mocks.updateDesign.mockResolvedValue({ code: 0, data: true })
    mocks.submitPrgPackageTask.mockResolvedValue({ code: 0, data: true })
  })

  it('submits the version fetched when opening the dialog', async () => {
    mocks.getDesignByUid.mockResolvedValueOnce({ code: 0, data: { ...designDetail, version: 23 } })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(mocks.submitDesign.mock.calls[0][0].expectedVersion).toBe(23)
  })

  it('shows devices by memory, submits selection, and rejects empty selection', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const checkboxes = wrapper.findAll('input[type="checkbox"][data-device-id]')
    expect(checkboxes.map(input => input.attributes('data-device-id'))).toEqual(['venu3', 'venu2'])
    expect(checkboxes.every(input => (input.element as HTMLInputElement).checked)).toBe(true)
    await checkboxes[1].setValue(false)
    await confirm(wrapper)
    expect(mocks.submitDesign.mock.calls[0][0].targetDeviceIds).toEqual(['venu3'])
    await showDialog(wrapper)
    for (const input of wrapper.findAll('input[data-device-id]')) await input.setValue(false)
    mocks.submitDesign.mockClear()
    await confirm(wrapper)
    expect(mocks.submitDesign).not.toHaveBeenCalled()
    expect(wrapper.findAll('button').at(-1)!.attributes('disabled')).toBeDefined()
  })

  it('restores saved device selection and does not load choices for single PRG builds', async () => {
    mocks.getPackagingDevices.mockResolvedValueOnce({ code: 0, data: {
      devices: [{ deviceId: 'venu2', displayName: 'Venu 2', memoryBytes: 131072 }, { deviceId: 'venu3', displayName: 'Venu 3', memoryBytes: 524288 }],
      selectedDeviceIds: ['venu3'],
    } })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect((wrapper.find('input[data-device-id="venu2"]').element as HTMLInputElement).checked).toBe(false)
    await confirm(wrapper)
    expect(mocks.submitDesign.mock.calls[0][0].targetDeviceIds).toEqual(['venu3'])
    mocks.getPackagingDevices.mockClear()
    await showDialog(wrapper, { mode: 'prg-build', deviceId: 'venu2' })
    expect(mocks.getPackagingDevices).not.toHaveBeenCalled()
    expect(wrapper.find('input[data-device-id]').exists()).toBe(false)
  })

  it('does not open a submit dialog if loading device choices fails', async () => {
    mocks.getPackagingDevices.mockResolvedValueOnce({ code: 500, msg: 'Device catalog unavailable' })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect(wrapper.find('.dialog').exists()).toBe(false)
    expect(mocks.submitDesign).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('Device catalog unavailable')
  })

  it.each([undefined, { mode: 'prg-build' as const, deviceId: 'fenix8' }])('submits without editing publishing metadata (%s)', async (options) => {
    const wrapper = mountDialog()
    await showDialog(wrapper, options)
    expect(wrapper.findComponent(StyleTagSelectorStub).exists()).toBe(false)
    expect(mocks.getDsnProductTagsPage).not.toHaveBeenCalled()
    if (options) {
      expect(wrapper.find('.prg-summary').text()).toContain('fenix8')
      expect(wrapper.find('.submit-form').exists()).toBe(false)
    }
    await confirm(wrapper)
    if (options) {
      expect(mocks.updateDesign).not.toHaveBeenCalled()
      expect(mocks.submitDesign).not.toHaveBeenCalled()
      expect(mocks.submitPrgPackageTask).toHaveBeenCalledWith('design-uid', 'fenix8')
      return
    }
    const request = mocks.submitDesign
    expect(request).toHaveBeenCalledOnce()
    expect(request.mock.calls[0][0]).not.toHaveProperty('tagIds')
    expect(request.mock.calls[0][0]).not.toHaveProperty('description')
  })

  it('submits only the saved payment revision, without payment values', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    const payload = mocks.submitDesign.mock.calls[0][0]
    expect(payload.expectedPaymentVersion).toBe(3)
    for (const key of ['paymentMethod', 'price', 'trialLasts', 'kpayId']) expect(payload).not.toHaveProperty(key)
  })

  it('identifies ordinary submissions separately from PRG builds', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)

    expect(wrapper.emitted('success')).toEqual([[{ mode: 'submit' }]])
  })

  it('blocks submission when the source platform and source ID already exist', async () => {
    mocks.getPackagingDevices.mockResolvedValue({ code: 0, data: {
      devices: [{ deviceId: 'venu2', displayName: 'Venu 2', memoryBytes: 131072 }, { deviceId: 'venu3', displayName: 'Venu 3', memoryBytes: 524288 }],
      selectedDeviceIds: ['venu2', 'venu3'],
    } })
    mocks.getDesignByUid.mockResolvedValueOnce({
      code: 0,
      data: {
        ...designDetail,
        originalType: 'non_original',
        sourcePlatform: 'facer',
        sourceId: 'https://facer.io/watchface/123',
      },
    })
    mocks.checkSourceDuplicate.mockResolvedValueOnce({ code: 0, data: true })
    const wrapper = mountDialog()
    await showDialog(wrapper)

    await confirm(wrapper)

    expect(mocks.checkSourceDuplicate).toHaveBeenCalledWith({
      sourcePlatform: 'facer',
      sourceId: 'https://facer.io/watchface/123',
      designUid: 'design-uid',
    })
    expect(mocks.messageError).toHaveBeenCalledWith('designSource.duplicate')
    expect(mocks.submitDesign).not.toHaveBeenCalled()
  })

  it('keeps the server failure visible once and allows retry', async () => {
    const error = { code: 500, msg: 'Contact the team' }
    mocks.submitDesign.mockImplementationOnce(async () => {
      showErrorOnce(error, error.msg)
      throw error
    })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(ElMessage.error).toHaveBeenCalledTimes(1)
    expect(ElMessage.error).toHaveBeenCalledWith(error.msg)
    expect(mocks.messageError).not.toHaveBeenCalled()
    expect(wrapper.find('.dialog').exists()).toBe(true)
    expect(wrapper.emitted('success')).toBeUndefined()
    await confirm(wrapper)
    expect(wrapper.emitted('success')).toEqual([[{ mode: 'submit' }]])
  })

  it('shows a fallback for a failure that has not been reported', async () => {
    mocks.submitDesign.mockRejectedValueOnce(new Error('local failure'))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(ElMessage.error).toHaveBeenCalledOnce()
    expect(ElMessage.error).toHaveBeenCalledWith('submitDesign.submitFailed')
  })

  async function withPayment(version = 2) {
    mocks.getPayment.mockResolvedValue({ code: 0, data: { paymentMethod: 'free', price: 0, trialLasts: 0.25, version, designVersion: 17 } })
    mocks.savePayment.mockResolvedValue({ code: 0, data: { paymentMethod: 'wpay', price: 1.99, trialLasts: 0.25, version: 3, designVersion: 18 } })
    const wrapper = mount(SubmitDesignDialog, { global: { stubs: { ...stubs, PaymentSettings: false,
      ElSelect: { props: ['modelValue'], emits: ['update:modelValue', 'change'], template: `<select :value="modelValue" @change="$emit('update:modelValue', isNaN(Number($event.target.value)) ? $event.target.value : Number($event.target.value)); $emit('change')"><slot/></select>` },
      ElOption: { props: ['value'], template: '<option :value="value">{{value}}</option>' },
    } } })
    await showDialog(wrapper)
    return wrapper
  }
  it('saves edited payment before submitting with both new versions', async () => {
    const wrapper = await withPayment()
    await wrapper.get('.payment-settings select').setValue('wpay')
    await confirm(wrapper)
    expect(mocks.savePayment).toHaveBeenCalledWith('design-uid', { paymentMethod: 'wpay', price: 1.99, trialLasts: 0.25, expectedVersion: 2, expectedDesignVersion: 17 })
    expect(mocks.savePayment.mock.invocationCallOrder[0]).toBeLessThan(mocks.submitDesign.mock.invocationCallOrder[0])
    expect(mocks.submitDesign).toHaveBeenCalledWith(expect.objectContaining({ expectedVersion: 18, expectedPaymentVersion: 3 }))
  })
  it('submits a Garmin $19.99 selection using the saved payment revision', async () => {
    const wrapper = await withPayment()
    mocks.savePayment.mockResolvedValue({ code: 0, data: { paymentMethod: 'garmin', price: 19.99, trialLasts: 0, version: 3, designVersion: 18 } })
    await wrapper.get('.payment-settings select').setValue('garmin')
    const priceSelect = wrapper.findAll('.payment-settings select')[1]
    expect(priceSelect.findAll('option')).toHaveLength(78)
    await priceSelect.setValue('19.99')
    await confirm(wrapper)
    expect(mocks.savePayment).toHaveBeenCalledWith('design-uid', { paymentMethod: 'garmin', price: 19.99, trialLasts: 0, expectedVersion: 2, expectedDesignVersion: 17 })
    expect(mocks.submitDesign).toHaveBeenCalledWith(expect.objectContaining({ expectedVersion: 18, expectedPaymentVersion: 3 }))
  })
  it('does not rewrite unchanged payment', async () => {
    const wrapper = await withPayment()
    await confirm(wrapper)
    expect(mocks.savePayment).not.toHaveBeenCalled()
    expect(mocks.submitDesign).toHaveBeenCalledOnce()
  })
  it('initializes legacy payment before submitting', async () => {
    const wrapper = await withPayment(0)
    await confirm(wrapper)
    expect(mocks.savePayment).toHaveBeenCalledOnce()
    expect(mocks.submitDesign).toHaveBeenCalledOnce()
  })
  it('stops submission when saving payment fails', async () => {
    const wrapper = await withPayment()
    mocks.savePayment.mockResolvedValue({ code: 409, msg: 'Payment settings changed' })
    await wrapper.get('.payment-settings select').setValue('wpay')
    await confirm(wrapper)
    expect(mocks.submitDesign).not.toHaveBeenCalled()
    expect(wrapper.get('[role="alert"]').text()).toContain('Payment settings changed')
    expect(wrapper.emitted('success')).toBeUndefined()
  })

})
