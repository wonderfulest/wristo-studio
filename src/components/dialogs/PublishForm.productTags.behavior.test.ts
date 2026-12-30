import Schema from 'async-validator'
// @vitest-environment jsdom
import { defineComponent, h, nextTick } from 'vue'
import { flushPromises, mount as mountComponent, type VueWrapper } from '@vue/test-utils'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import type { Design } from '@/types/api/design'
import type { ProductTag } from '@/types/api/productTag'

const mocks = vi.hoisted(() => ({
  isAdmin: false,
  updateWechatAccess: vi.fn(),
  updateStoreWeight: vi.fn(),
  getPayment: vi.fn(),
  savePayment: vi.fn(),
  getPointsRedemption: vi.fn(),
  updateAppUuid: vi.fn(),
  unpublish: vi.fn(),
  regenerateAppUuid: vi.fn(),
  confirmCost: vi.fn(),
  getDescriptionConfig: vi.fn(),
  getAiCapabilities: vi.fn(),
  getAiPrices: vi.fn(),
  getProductTagsPage: vi.fn(),
  getProductTagGeneration: vi.fn(),
  generateProductTags: vi.fn(),
  getDesignByUid: vi.fn(),
  getBundles: vi.fn(),
  saveDetails: vi.fn(),
  publish: vi.fn(),
  generateDescription: vi.fn(),
  generateDescriptions: vi.fn(),
  getDescriptionGeneration: vi.fn(),
  messageError: vi.fn(),
  messageSuccess: vi.fn(),
  messageWarning: vi.fn()
}))

vi.mock('@/api/wristo/categories', () => ({ getBasicCategories: async () => [{ id: 777, name: 'Category', slug: 'category' }, { id: 999, name: 'Hidden', slug: 'hidden', isActive: 0 }] }))

vi.mock('@/api/wristo/paymentConfig', () => ({ paymentConfigApi: { get: mocks.getPayment, save: mocks.savePayment } }))

vi.mock('@/composables/useStudioMembershipGate', () => ({ useStudioMembershipGate: () => ({ requirePublish: () => true }) }))
vi.mock('@/api/wristo/design', () => ({ designApi: { getDesignByUid: mocks.getDesignByUid } }))
vi.mock('@/api/wristo/designerDefaultConfig', () => ({ designerDefaultConfigApi: { getByUserId: mocks.getDescriptionConfig } }))
vi.mock('@/api/wristo/studioAi', () => ({ getAiCapabilities: mocks.getAiCapabilities, getAiPrices: mocks.getAiPrices }))
vi.mock('@/api/wristo/productTags', () => ({ getProductTagsPage: mocks.getProductTagsPage, getProductTagGeneration: mocks.getProductTagGeneration, generateProductTags: mocks.generateProductTags }))
vi.mock('@/api/wristo/products', () => ({
  productsApi: {
    updateWechatAccess: mocks.updateWechatAccess,
    updateStoreWeight: mocks.updateStoreWeight,
    getPointsRedemption: mocks.getPointsRedemption,
    getBundles: mocks.getBundles,
    saveDetails: mocks.saveDetails,
    publish: mocks.publish,
    updateAppUuid: mocks.updateAppUuid,
    unpublish: mocks.unpublish,
    regenerateAppUuid: mocks.regenerateAppUuid,
    generateDescriptions: mocks.generateDescriptions,
    getDescriptionGeneration: mocks.getDescriptionGeneration,
    generateDescription: mocks.generateDescription
  }
}))
vi.mock('@/stores/message', () => ({
  useMessageStore: () => ({
    error: mocks.messageError,
    success: mocks.messageSuccess,
    warning: mocks.messageWarning
  })
}))
vi.mock('@/stores/user', () => ({
  useUserStore: () => ({
    isMerchantUser: true,
    get isAdminUser() { return mocks.isAdmin },
    userInfo: { id: 10 }
  })
}))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('element-plus', () => ({
  ElDialog: { name: 'ElDialog', props: ['modelValue'], template: '<div v-if="modelValue"><slot name="header"/><slot/><slot name="footer"/></div>' },
  ElMessageBox: { confirm: mocks.confirmCost },
  ElMessage: { error: vi.fn(), success: vi.fn() },
  ElLoading: { service: vi.fn(() => ({ close: vi.fn() })) }
}))

import { ElMessage } from 'element-plus'
import PublishForm from './PublishForm.vue'

const tag = (id: number, tagGroup: string, status = 1): ProductTag => ({
  id,
  name: `tag-${id}`,
  slug: `tag-${id}`,
  tagGroup,
  sort: id,
  status
})

const apiTags = [tag(1, 'style'), tag(28, 'function'), tag(38, 'scene'), tag(49, 'seasonal'), tag(99, 'style', 0)]

const design = {
  designUid: 'test-design',
  product: {
    id: 20,
    appId: 200,
    garminAppUuid: 'b2c219cf-4d59-4e60-a5cb-4021c3491b43',
    name: 'Product',
    description: 'Description',
    categories: [{ id: 777 }],
    tags: [apiTags[3], apiTags[1]],
    bundles: [],
    payment: { paymentMethod: 'wpay', price: 2.39 },
    trialLasts: 0.25,
    garminImageUrl: 'https://image.test/hero.png',
    rawImageUrl: '',
    bannerImageUrl: '',
    garminStoreUrl: 'https://apps.garmin.com/app',
    youtubeUrl: '',
    productImages: [],
    lastGoLive: null
  }
} as unknown as Design

const ElFormStub = defineComponent({
  props: ['model', 'rules'],
  setup(props, { slots, expose }) {
    expose({ validate: () => new Schema(props.rules).validate(props.model).then(() => true).catch(({ fields }) => Promise.reject(fields)) })
    return () => h('form', slots.default?.())
  }
})

const ProductTagSelectorStub = defineComponent({
  name: 'ProductTagSelector',
  props: {
    tagIds: { type: Array, required: true },
    tags: { type: Array, required: true },
    loading: Boolean,
    disabled: Boolean,
    showGeneration: Boolean,
    canGenerate: Boolean,
    generating: Boolean,
    generationStatus: String
  },
  emits: ['update:tagIds', 'generate'],
  template: '<div class="product-tag-selector" />'
})

const stubs = {
  DescriptionExplanation: true,
  PaymentSettings: defineComponent({ setup(_, { expose }) { expose({ saveIfChanged: async () => true }); return () => h('div') } }),
  ElDropdown: { name: 'ElDropdown', emits: ['command'], template: '<div class="language-menu"><slot/><slot name="dropdown"/></div>' },
  ElDropdownMenu: { template: '<div><slot/></div>' },
  ElDropdownItem: { template: '<div><slot/></div>' },
  CompanionAppLinks: true,
  ElSelect: { template: '<div><slot/></div>' },
  ElOption: true,
  ElTabs: { template: '<div><slot/></div>' },
  ElTabPane: { props: ['name'], template: '<div :data-language="name"><slot/></div>' },
  ElDialog: {
    props: ['modelValue'],
    template: '<div v-if="modelValue" class="dialog"><slot name="header"/><slot/><slot name="footer"/></div>'
  },
  ElForm: ElFormStub,
  ElFormItem: { template: '<div><slot/></div>' },
  ElInput: {
    props: ['modelValue', 'disabled', 'readonly'],
    emits: ['update:modelValue'],
    template: '<div><input :value="modelValue" :disabled="disabled" :readonly="readonly" @input="$emit(\'update:modelValue\', $event.target.value)"/><slot name="append"/></div>'
  },
  ElSwitch: { props: ['modelValue', 'disabled'], emits: ['update:modelValue'], template: '<input type="checkbox" :checked="modelValue" :disabled="disabled" @change="$emit(\'update:modelValue\', $event.target.checked)" />' },
  ElInputNumber: { props: ['modelValue', 'disabled'], emits: ['update:modelValue'], template: '<input type="number" :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value === \'\' ? undefined : Number($event.target.value))" />' },
  ElRadioGroup: { props: ['disabled'], template: '<div class="payment-radio-group" :aria-disabled="disabled"><slot/></div>' },
  ElRadio: { template: '<span><slot/></span>' },
  ElRadioButton: { template: '<span><slot/></span>' },
  ElButton: { emits: ['click'], template: '<button @click="$emit(\'click\')"><slot/></button>' },
  ElLink: true,
  ElTooltip: { template: '<div><slot/></div>' },
  ElIcon: { template: '<span><slot/></span>' },
  ElUpload: true,
  ImageUpload: true,
  ProductImagesEditor: true,
  ProductTagSelector: ProductTagSelectorStub,
  ElTag: true,
  BundleSelector: true,
  DesignerDefaultConfigDialog: true
}

const wrappers: VueWrapper[] = []
const mount = ((...args: Parameters<typeof mountComponent>) => {
  const wrapper = mountComponent(...args)
  wrappers.push(wrapper)
  return wrapper
}) as typeof mountComponent
afterEach(() => { wrappers.splice(0).forEach(wrapper => wrapper.unmount()) })

const mountDialog = () => mount(PublishForm, { global: { stubs } })

const showDialog = async (wrapper: ReturnType<typeof mountDialog>) => {
  ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(structuredClone(design))
  await flushPromises()
  await nextTick()
}

const confirm = async (wrapper: ReturnType<typeof mountDialog>) => {
  await wrapper.findAll('button').at(-1)!.trigger('click')
  await flushPromises()
}

beforeEach(() => {
    vi.resetAllMocks()
    mocks.getPointsRedemption.mockResolvedValue({ code: 0, data: { enabled: false, points: null, effectivePoints: 50, itemId: null } })
    mocks.getDescriptionConfig.mockResolvedValue({ code: 0, data: { descriptionTemplate: '[[${app_ai_description}]]' } })
    mocks.confirmCost.mockResolvedValue('confirm')
    mocks.isAdmin = false
    mocks.updateAppUuid.mockResolvedValue({ code: 0, data: true })
    mocks.getAiPrices.mockResolvedValue({ code: 0, data: { TAGS: 2, DESCRIPTION: 3, BANNER: 7 } })
    mocks.getAiCapabilities.mockResolvedValue({ code: 0, data: { TAGS: true, DESCRIPTION: true, BANNER: true } })
    mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
    mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'existing', canGenerate: false, tags: design.product.tags } })
    mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
    mocks.publish.mockResolvedValue({ code: 0, data: true })
})

describe('PublishForm product tag behavior', () => {
  it('shows the application UUID as read-only for non-admin users', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const input = wrapper.get<HTMLInputElement>('.app-uuid-input input')
    expect(input.element.value).toBe(design.product.garminAppUuid)
    expect(input.element.readOnly).toBe(true)
    expect(wrapper.get('.app-uuid-input').text()).not.toContain('common.save')
    expect(mocks.updateAppUuid).not.toHaveBeenCalled()
  })

  it('hides lifecycle actions from non-admin users', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect(wrapper.find('[data-testid="unpublish-app"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="regenerate-uuid"]').exists()).toBe(false)
  })

  it('unpublishes before offering backend UUID regeneration', async () => {
    mocks.isAdmin = true
    mocks.confirmCost.mockResolvedValue('confirm')
    mocks.unpublish.mockResolvedValue({ code: 0, data: true })
    const uuid = 'ddd3eb21-3a0a-48c4-96fe-3c8daadfe235'
    mocks.regenerateAppUuid.mockResolvedValue({ code: 0, data: uuid })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect(wrapper.find('[data-testid="regenerate-uuid"]').exists()).toBe(false)
    await wrapper.get('[data-testid="unpublish-app"]').trigger('click')
    await flushPromises()
    expect(mocks.unpublish).toHaveBeenCalledWith(200)
    await wrapper.get('[data-testid="regenerate-uuid"]').trigger('click')
    await flushPromises()
    expect(mocks.regenerateAppUuid).toHaveBeenCalledWith(200)
    expect(wrapper.get<HTMLInputElement>('.app-uuid-input input').element.value).toBe(uuid)
    expect(mocks.publish).not.toHaveBeenCalled()
  })

  it('shows the saved Garmin link and waits for a second confirmation', async () => {
    mocks.isAdmin = true
    let finishConfirmation!: (value: string) => void
    mocks.confirmCost.mockResolvedValueOnce('confirm').mockImplementationOnce(() => new Promise(resolve => { finishConfirmation = resolve }))
    mocks.unpublish.mockResolvedValue({ code: 0, data: true })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('[data-testid="unpublish-app"]').trigger('click')
    await flushPromises()
    const content = mount(defineComponent({ render: () => mocks.confirmCost.mock.calls[0][0] }))
    const link = content.get('a')
    expect(link.attributes('href')).toBe(design.product.garminStoreUrl)
    expect(link.text()).toBe(design.product.garminStoreUrl)
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
    expect(mocks.confirmCost).toHaveBeenCalledTimes(2)
    expect(mocks.unpublish).not.toHaveBeenCalled()
    finishConfirmation('confirm')
    await flushPromises()
    expect(mocks.unpublish).toHaveBeenCalledOnce()
    content.unmount()
  })

  it('preserves lifecycle state when the second confirmation is cancelled', async () => {
    mocks.isAdmin = true
    mocks.confirmCost.mockResolvedValueOnce('confirm').mockRejectedValueOnce('cancel')
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('[data-testid="unpublish-app"]').trigger('click')
    await flushPromises()
    expect(mocks.confirmCost).toHaveBeenCalledTimes(2)
    expect(mocks.unpublish).not.toHaveBeenCalled()
    expect(wrapper.find('[data-testid="unpublish-app"]').exists()).toBe(true)
    expect(wrapper.find('[data-testid="regenerate-uuid"]').exists()).toBe(false)
  })

  it('does not unpublish when confirmation is cancelled', async () => {
    mocks.isAdmin = true
    mocks.confirmCost.mockRejectedValueOnce('cancel')
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('[data-testid="unpublish-app"]').trigger('click')
    await flushPromises()
    expect(mocks.unpublish).not.toHaveBeenCalled()
  })

  it('saves an admin UUID through the admin endpoint when publishing', async () => {
    mocks.isAdmin = true
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const input = wrapper.get<HTMLInputElement>('.app-uuid-input input')
    expect(input.element.readOnly).toBe(false)
    await input.setValue('ddd3eb21-3a0a-48c4-96fe-3c8daadfe235')
    expect(wrapper.get('.app-uuid-input').findAll('button')).toHaveLength(1)
    await confirm(wrapper)
    expect(mocks.updateAppUuid).toHaveBeenCalledWith('test-design', 'ddd3eb21-3a0a-48c4-96fe-3c8daadfe235')
    expect(mocks.publish).toHaveBeenCalledOnce()
  })

  it('never saves UUID changes for non-admin users when publishing', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('.app-uuid-input input').setValue('ddd3eb21-3a0a-48c4-96fe-3c8daadfe235')
    await confirm(wrapper)
    expect(mocks.updateAppUuid).not.toHaveBeenCalled()
    expect(mocks.publish).toHaveBeenCalledOnce()
    expect(mocks.publish.mock.calls[0][0]).not.toHaveProperty('garminAppUuid')
  })

  it('does not resave an unchanged admin UUID', async () => {
    mocks.isAdmin = true
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(mocks.updateAppUuid).not.toHaveBeenCalled()
    expect(mocks.publish).toHaveBeenCalledOnce()
  })

  it('stops publishing when the UUID save fails and allows retrying', async () => {
    mocks.isAdmin = true
    mocks.updateAppUuid.mockRejectedValueOnce(new Error('Save failed'))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('.app-uuid-input input').setValue('ddd3eb21-3a0a-48c4-96fe-3c8daadfe235')
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    await confirm(wrapper)
    expect(mocks.updateAppUuid).toHaveBeenCalledTimes(2)
    expect(mocks.publish).toHaveBeenCalledOnce()
  })

  it('rejects malformed UUIDs before saving', async () => {
    mocks.isAdmin = true
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('.app-uuid-input input').setValue('invalid')
    expect(wrapper.get('.app-uuid-input').findAll('button')).toHaveLength(1)
    await confirm(wrapper)
    expect(mocks.updateAppUuid).not.toHaveBeenCalled()
    expect(mocks.publish).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('goLive.invalidAppUuid')
  })

  it('publishes the edited shared name after trimming whitespace', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const input = wrapper.get<HTMLInputElement>('.product-name-input input')
    expect(input.element.disabled).toBe(false)
    expect(input.element.value).toBe('Product')
    await input.setValue('  New watchface name  ')
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ name: 'New watchface name' }))
    expect(wrapper.emitted('success')).toHaveLength(1)
  })

  it('rejects a whitespace-only name before publishing', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.find('.product-name-input input').setValue('   ')
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
  })

  it.each(['wristo', 'garmin'])('loads source details only when the %s link is clicked', async (store) => {
    const target = { opener: {}, location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(target as unknown as Window)
    mocks.getDesignByUid.mockResolvedValue({ code: 0, data: {
      product: { appId: 123456, garminStoreUrl: 'https://apps.garmin.com/apps/source-app' }
    } })
    const wrapper = mountDialog()
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show({
      ...design, copiedFromDesignUid: 'source-design'
    })
    await flushPromises()
    expect(mocks.getDesignByUid).not.toHaveBeenCalled()
    const links = wrapper.get('.source-design-links').findAll('el-link-stub')
    expect(links[0].attributes('href')).toBe('https://studio.wristo.io/design?id=source-design')
    await links[store === 'wristo' ? 1 : 2].trigger('click')
    await flushPromises()
    expect(mocks.getDesignByUid).toHaveBeenCalledWith('source-design', { populate: 'product' })
    expect(target.location.href).toBe(store === 'wristo'
      ? 'https://wristo.io/app/123456' : 'https://apps.garmin.com/apps/source-app')
    expect(target.opener).toBeNull()
    expect(wrapper.get('.source-design-links').text()).toContain('123456')
    await showDialog(wrapper)
    expect(wrapper.find('.source-design-links').exists()).toBe(false)
    open.mockRestore()
  })

  it('hides AI entries when disabled but preserves plain template generation', async () => {
    mocks.getAiCapabilities.mockResolvedValue({ code: 0, data: { TAGS: false, DESCRIPTION: false, BANNER: false } })
    mocks.getDescriptionConfig.mockResolvedValue({ code: 0, data: { descriptionTemplate: 'Plain template' } })
    const wrapper = mountDialog()
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(design)
    await flushPromises()
    expect(wrapper.getComponent(ProductTagSelectorStub).props('showGeneration')).toBe(false)
    expect(wrapper.find('.banner-refresh').exists()).toBe(false)
    expect(wrapper.find('.ai-credit-hint').exists()).toBe(false)
    expect(wrapper.findAll('button').some(button => button.text() === 'goLive.generateDescription')).toBe(true)
  })

  it('hides description generation when its template needs disabled AI', async () => {
    mocks.getAiCapabilities.mockResolvedValue({ code: 0, data: { TAGS: false, DESCRIPTION: false, BANNER: false } })
    mocks.getDescriptionConfig.mockResolvedValue({ code: 0, data: { descriptionTemplate: '[[${app_ai_description}]]' } })
    const wrapper = mountDialog()
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(design)
    await flushPromises()
    expect(wrapper.findAll('button').some(button => button.text() === 'goLive.generateDescription')).toBe(false)
    expect(mocks.generateDescription).not.toHaveBeenCalled()
  })

  it('closes the blank tab and reports a missing source store URL', async () => {
    const target = { opener: null, location: { href: '' }, close: vi.fn() }
    const open = vi.spyOn(window, 'open').mockReturnValue(target as unknown as Window)
    mocks.getDesignByUid.mockResolvedValue({ code: 0, data: {} })
    const wrapper = mountDialog()
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show({
      ...design, copiedFromDesignUid: 'source-design'
    })
    await flushPromises()
    await wrapper.get('.source-design-links').findAll('el-link-stub')[2].trigger('click')
    await flushPromises()
    expect(target.close).toHaveBeenCalled()
    expect(mocks.messageWarning).toHaveBeenCalledWith('goLive.sourceLinkUnavailable')
    open.mockRestore()
  })

  it('shows all enabled groups, restores product tags, and publishes tags in the description', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)

    const selector = wrapper.getComponent(ProductTagSelectorStub)
    expect((selector.props('tags') as ProductTag[]).map((item) => item.id)).toEqual([1, 28, 38, 49])
    expect(selector.props('tagIds')).toEqual([28, 49])
    expect(selector.props('disabled')).toBe(false)

    await confirm(wrapper)

    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ tagIds: [28, 49], description: expect.stringContaining('#tag-28 #tag-49') }))
    expect(mocks.publish.mock.calls[0][0].categoryIds).toEqual([777])
  })

  it.each(['', '   '])('blocks publishing with an empty description (%s)', async (description) => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    wrapper.getComponent(ElFormStub).props('model').description = description
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
  })

  it.each(['', '   '])('saves and publishes without a store URL (%s)', async (url) => {
    const wrapper = mountDialog()
    const value = structuredClone(design)
    value.product.garminStoreUrl = url
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(value)
    await flushPromises()
    await wrapper.get('[data-testid="save-details"]').trigger('click')
    await flushPromises()
    expect(mocks.saveDetails).toHaveBeenCalledWith(expect.objectContaining({ garminStoreUrl: '' }))
    expect(mocks.publish).not.toHaveBeenCalled()
    await wrapper.get('[data-testid="publish-details"]').trigger('click')
    await flushPromises()
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ garminStoreUrl: '' }))
  })

  it.each(['confirm', 'cancel', 'close'])('handles payment package choice %s', async action => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    mocks.publish.mockRejectedValueOnce({ code: 40921 })
    if (action === 'confirm') mocks.confirmCost.mockResolvedValueOnce(action)
    else mocks.confirmCost.mockRejectedValueOnce(action)
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledTimes(action === 'cancel' ? 2 : 1)
    expect(wrapper.emitted('package')?.length ?? 0).toBe(action === 'confirm' ? 1 : 0)
    expect(wrapper.emitted('success')?.length ?? 0).toBe(action === 'cancel' ? 1 : 0)
    if (action === 'cancel') expect(mocks.publish).toHaveBeenLastCalledWith({
      ...mocks.publish.mock.calls[0][0], publishWithoutRepackaging: true
    })
  })

  it('preserves website-hidden categories in drafts and allows them when publishing', async () => {
    const wrapper = mountDialog()
    const value = structuredClone(design) as unknown as Design
    value.product.categories = [{ id: 999, name: 'Archived', slug: 'archived', image: '', sort: 0, isActive: 0 }]
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(value)
    await flushPromises()
    await wrapper.get('[data-testid="save-details"]').trigger('click'); await flushPromises()
    expect(mocks.saveDetails).toHaveBeenCalledWith(expect.objectContaining({ categoryIds: [999] }))
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ categoryIds: [999] }))
  })
  it('saves empty categories as a draft and requires categories to publish', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    wrapper.getComponent(ElFormStub).props('model').categoryIds = []
    await wrapper.get('[data-testid="save-details"]').trigger('click')
    await flushPromises()
    expect(mocks.saveDetails).toHaveBeenCalledWith(expect.objectContaining({ categoryIds: [], tagIds: [28, 49] }))
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
  })

  it.each([true, false])('rejects two categories on save and publish without changing the selected tags (admin %s)', async (admin) => {
    mocks.isAdmin = admin
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const model = wrapper.getComponent(ElFormStub).props('model')
    model.categoryIds = [1, 2]
    await wrapper.get('[data-testid="save-details"]').trigger('click')
    await flushPromises()
    expect(mocks.saveDetails).not.toHaveBeenCalled()
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    expect(model.tagIds).toEqual([28, 49])
  })

  it('allows publishing without tags', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    wrapper.getComponent(ProductTagSelectorStub).vm.$emit('update:tagIds', [])
    await flushPromises()
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ tagIds: [] }))
  })

  it('synchronizes changed tags without duplicating the description suffix', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    wrapper.getComponent(ProductTagSelectorStub).vm.$emit('update:tagIds', [1, 38])
    await flushPromises()
    await confirm(wrapper)
    const description = mocks.publish.mock.calls[0][0].description
    expect(description).toContain('#tag-1 #tag-38')
    expect(description).not.toContain('#tag-28')
    expect(description.split('#tag-1')).toHaveLength(2)
  })

  it('preserves the description on generation failure and permits retry', async () => {
    mocks.generateDescription.mockRejectedValueOnce(new Error('AI unavailable'))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const original = wrapper.getComponent(ElFormStub).props('model').description
    const button = wrapper.findAll('button').find((button) => button.text() === 'goLive.generateDescription')!
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(ElFormStub).props('model').description).toBe(original)
    mocks.generateDescription.mockResolvedValueOnce({ code: 0, data: 'New AI description' })
    await button.trigger('click')
    await flushPromises()
    expect(wrapper.getComponent(ElFormStub).props('model').description).toContain('New AI description')
  })

  it('ignores repeated generation clicks while the request is pending', async () => {
    let resolveRequest!: (value: { code: number; data: string }) => void
    mocks.generateDescription.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve }))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const button = wrapper.findAll('button').find((button) => button.text() === 'goLive.generateDescription')!
    await button.trigger('click')
    await button.trigger('click')
    expect(mocks.generateDescription).toHaveBeenCalledTimes(1)
    resolveRequest({ code: 0, data: 'Generated description' })
    await flushPromises()
  })

  it.each(['edit', 'reopen', 'payment'])('does not overwrite newer description state after %s', async (action) => {
    let resolveRequest!: (value: { code: number; data: string }) => void
    mocks.generateDescription.mockImplementationOnce(() => new Promise((resolve) => { resolveRequest = resolve }))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.findAll('button').find((button) => button.text() === 'goLive.generateDescription')!.trigger('click')
    await flushPromises()
    if (action === 'reopen') await showDialog(wrapper)
    else if (action === 'payment') wrapper.getComponent(ElFormStub).props('model').paymentMethod = 'garmin'
    else wrapper.getComponent(ElFormStub).props('model').description = 'My manual edit'
    const expected = wrapper.getComponent(ElFormStub).props('model').description
    resolveRequest({ code: 0, data: 'Stale AI description' })
    await flushPromises()
    expect(wrapper.getComponent(ElFormStub).props('model').description).toBe(expected)
  })

  it('rebuilds refreshed server tags from the current selection without duplicates', async () => {
    mocks.generateDescription.mockResolvedValue({ code: 0, data: 'Refreshed body\n\n\\#tag-49 #tag-28\n\n#tag-28 #tag-49' })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.findAll('button').find((button) => button.text() === 'goLive.generateDescription')!.trigger('click')
    await flushPromises()
    await confirm(wrapper)
    expect(mocks.publish.mock.calls[0][0].description).toBe('Refreshed body\n\n#tag-28 #tag-49')
  })

  it.each([
    ['rejected', () => Promise.reject(new Error('network'))],
    ['nonzero', () => Promise.resolve({ code: 9, data: null })],
    ['invalid', () => Promise.resolve({ code: 0, data: { list: null } })]
  ])('keeps the dialog open and blocks publishing when tag loading is %s', async (_name, response) => {
    const consoleError = vi.spyOn(console, 'error').mockImplementation(() => undefined)
    mocks.getProductTagsPage.mockImplementationOnce(response)
    const wrapper = mountDialog()
    await showDialog(wrapper)

    expect(wrapper.find('.inline-publish-panel').exists()).toBe(true)
    expect(wrapper.getComponent(ProductTagSelectorStub).props('disabled')).toBe(true)
    expect(ElMessage.error).toHaveBeenCalledWith('productTags.loadFailed')

    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    consoleError.mockRestore()
  })
})

const emptyDesign = () => ({ ...structuredClone(design), product: { ...structuredClone(design.product), name: 'tag-1', tags: [] } })

it('opens empty without generating and allows regeneration after clearing', async () => {
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'ready', canGenerate: true, tags: [] } })
  let resolve!: (value: unknown) => void
  mocks.generateProductTags.mockClear()
  mocks.generateProductTags.mockImplementation(() => new Promise(r => { resolve = r }))
  const wrapper = mountDialog()
  const show = (value: Design) => (wrapper.vm as unknown as { show: (value: Design) => void }).show(value)
  show(emptyDesign())
  await flushPromises()
  const selector = wrapper.getComponent(ProductTagSelectorStub)
  expect(selector.props('tagIds')).toEqual([])
  expect(selector.props('showGeneration')).toBe(true)
  expect(selector.props('canGenerate')).toBe(true)
  expect(mocks.generateProductTags).not.toHaveBeenCalled()
  selector.vm.$emit('generate')
  selector.vm.$emit('generate')
  await flushPromises()
  expect(mocks.generateProductTags).toHaveBeenCalledTimes(1)
  expect(selector.props('generating')).toBe(true)
  const completed = { status: 'completed', canGenerate: true, tags: [apiTags[0]] }
  resolve({ code: 0, data: completed })
  await flushPromises()
  expect(selector.props('tagIds')).toEqual([1])
  expect(selector.props('canGenerate')).toBe(true)
  mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: completed })
  show(emptyDesign())
  await flushPromises()
  expect(selector.props('tagIds')).toEqual([1])
  selector.vm.$emit('generate')
  expect(mocks.generateProductTags).toHaveBeenCalledTimes(1)
  selector.vm.$emit('update:tagIds', [])
  await flushPromises()
  selector.vm.$emit('generate')
  await flushPromises()
  expect(mocks.generateProductTags).toHaveBeenCalledTimes(2)
  resolve({ code: 0, data: completed })
  await flushPromises()
  expect(selector.props('tagIds')).toEqual([1])
})

it('reads status after a timeout without retrying the generation request', async () => {
  mocks.getProductTagGeneration.mockResolvedValueOnce({ code: 0, data: { status: 'ready', canGenerate: true, tags: [] } })
    .mockResolvedValue({ code: 0, data: { status: 'processing', canGenerate: false, tags: [] } })
  mocks.generateProductTags.mockReset().mockRejectedValue(new Error('timeout'))
  const wrapper = mountDialog()
  ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(emptyDesign())
  await flushPromises()
  const selector = wrapper.getComponent(ProductTagSelectorStub)
  selector.vm.$emit('generate')
  await flushPromises()
  expect(selector.props('canGenerate')).toBe(false)
  expect(selector.props('generationStatus')).toBe('processing')
  selector.vm.$emit('generate')
  expect(mocks.generateProductTags).toHaveBeenCalledTimes(1)
})

it('ignores an old app response after switching to a different app', async () => {
  mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'ready', canGenerate: true, tags: [] } })
  let resolve!: (value: unknown) => void
  mocks.generateProductTags.mockReset().mockImplementation(() => new Promise(r => { resolve = r }))
  const wrapper = mountDialog()
  const show = (value: Design) => (wrapper.vm as unknown as { show: (value: Design) => void }).show(value)
  show(emptyDesign())
  await flushPromises()
  const selector = wrapper.getComponent(ProductTagSelectorStub)
  selector.vm.$emit('generate')
  await flushPromises()
  const another = emptyDesign()
  another.product.appId = 201
  show(another)
  await flushPromises()
  resolve({ code: 0, data: { status: 'completed', canGenerate: false, tags: [apiTags[0]] } })
  await flushPromises()
  expect(selector.props('tagIds')).toEqual([])
  expect(selector.props('canGenerate')).toBe(true)
})


it.each([4, 5, 6])('confirms text generation only at five credits or more (%s)', async (cost) => {
  mocks.confirmCost.mockReset().mockResolvedValue('confirm')
  mocks.generateProductTags.mockReset().mockResolvedValue({ code: 0, data: { status: 'succeeded', canGenerate: false, tags: [apiTags[0]] } })
  mocks.generateDescription.mockReset().mockResolvedValue({ code: 0, data: 'Generated description' })
  mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'ready', canGenerate: true, tags: [] } })
  const wrapper = mountDialog()
  ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(emptyDesign())
  await flushPromises()
  mocks.getAiPrices.mockResolvedValue({ code: 0, data: { TAGS: cost, DESCRIPTION: cost, BANNER: 10 } })
  wrapper.getComponent(ProductTagSelectorStub).vm.$emit('generate')
  await flushPromises()
  await wrapper.findAll('button').find(button => button.text() === 'goLive.generateDescription')!.trigger('click')
  await flushPromises()
  expect(mocks.confirmCost).toHaveBeenCalledTimes(cost < 5 ? 0 : 2)
  expect(mocks.generateProductTags).toHaveBeenCalledTimes(1)
  expect(mocks.generateDescription).toHaveBeenCalledTimes(1)
})

it('cancels paid text generation without dispatch and lets tags be retried', async () => {
  mocks.confirmCost.mockReset().mockRejectedValue('cancel')
  mocks.generateProductTags.mockReset()
  mocks.generateDescription.mockReset()
  mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'ready', canGenerate: true, tags: [] } })
  const wrapper = mountDialog()
  ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(emptyDesign())
  await flushPromises()
  mocks.getAiPrices.mockResolvedValue({ code: 0, data: { TAGS: 5, DESCRIPTION: 5, BANNER: 10 } })
  const selector = wrapper.getComponent(ProductTagSelectorStub)
  selector.vm.$emit('generate')
  await flushPromises()
  expect(selector.props('canGenerate')).toBe(true)
  await wrapper.findAll('button').find(button => button.text() === 'goLive.generateDescription')!.trigger('click')
  await flushPromises()
  expect(mocks.generateProductTags).not.toHaveBeenCalled()
  expect(mocks.generateDescription).not.toHaveBeenCalled()
})


describe('localized descriptions', () => {
  beforeEach(() => {
    vi.clearAllMocks()
    mocks.getAiCapabilities.mockResolvedValue({ code: 0, data: { TAGS: false, DESCRIPTION: true, BANNER: false } })
    mocks.getAiPrices.mockResolvedValue({ code: 0, data: { TAGS: 2, DESCRIPTION: 8, BANNER: 10 } })
    mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
    mocks.getProductTagGeneration.mockResolvedValue({ code: 0, data: { status: 'existing', canGenerate: false, tags: design.product.tags } })
    mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
    mocks.publish.mockResolvedValue({ code: 0, data: true })
    mocks.getDescriptionConfig.mockResolvedValue({ code: 0, data: {
      descriptionTemplate: 'English template', descriptionTemplateZh: '中文模板', descriptionTemplates: { fr: { wpay: 'French template' } },
    } })
    mocks.generateDescription.mockResolvedValue({ code: 0, data: 'Generated English' })
    mocks.generateDescriptions.mockReset().mockImplementation(async ({ languages }) => ({ code: 0, data: {
      id: 'batch', status: 'succeeded', result: { descriptions: Object.fromEntries(languages.map((language: string) => [language, `Generated ${language}`])), failedLanguages: [] },
    } }))
  })


  it('generates Chinese from its template and saves it separately from English', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    const tabs = wrapper.findComponent({ name: 'DescriptionLanguageTabs' })
    expect(tabs.props('languages')).toEqual(expect.arrayContaining(['en', 'zh']))
    tabs.vm.$emit('update:modelValue', 'zh')
    await flushPromises()
    expect(wrapper.findComponent({ name: 'DescriptionExplanation' }).exists()).toBe(false)
    wrapper.getComponent(ElFormStub).props('model').shortDescription = '  清晰易读  '
    mocks.generateDescription.mockResolvedValue({ code: 0, data: '生成的中文描述' })
    await wrapper.findAll('button').find(button => button.text() === 'goLive.generateDescription')!.trigger('click')
    await flushPromises()
    expect(mocks.generateDescription).toHaveBeenCalledWith({ userId: 10, productId: 20, language: 'zh', shortDescription: '清晰易读', paymentMethod: 'wpay' })
    expect(wrapper.get<HTMLInputElement>('.product-description-input input').element.value).toBe('生成的中文描述')
    await wrapper.get('[data-testid="save-details"]').trigger('click')
    await flushPromises()
    expect(mocks.saveDetails).toHaveBeenCalledWith(expect.objectContaining({ shortDescription: '清晰易读', description: expect.stringContaining('Description'), descriptions: expect.objectContaining({ zh: '生成的中文描述' }) }))
    tabs.vm.$emit('update:modelValue', 'en')
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('.product-description-input input').element.value).toContain('Description')
  })

  it('defaults to English and preserves historical translations when generating English', async () => {
    const wrapper = mountDialog()
    ;(wrapper.vm as any).show({ ...design, configJson: { localization: { appLanguage: 'zhs' } }, product: { ...design.product, names: { fr: 'Nom' }, descriptions: { fr: 'Bonjour', zh: '中文' } } })
    await flushPromises()
    expect(wrapper.find('.language-menu').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('goLive.generateAllDescriptions')
    await wrapper.findAll('button').find(button => button.text() === 'goLive.generateDescription')!.trigger('click')
    await flushPromises()
    expect(mocks.generateDescription).toHaveBeenCalledWith({ userId: 10, productId: 20, language: 'en', shortDescription: '', paymentMethod: 'wpay' })
    expect(mocks.generateDescriptions).not.toHaveBeenCalled()
    expect(wrapper.get<HTMLInputElement>('.product-description-input input').element.value).toContain('Generated English')
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ names: { fr: 'Nom' }, descriptions: { fr: 'Bonjour', zh: '中文' }, description: expect.stringContaining('Generated English') }))
  })
})

it('keeps all publishing fields inline and stays open after a successful save', async () => {
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
  mocks.publish.mockResolvedValue({ code: 0, data: true })
  const wrapper = mount(PublishForm, { global: { stubs } })
  await showDialog(wrapper)
  expect(wrapper.find('.inline-publish-panel').exists()).toBe(true)
  expect(wrapper.find('.inline-publish-panel .product-description-input').exists()).toBe(true)
  expect(wrapper.find('.inline-publish-panel .app-uuid-input').exists()).toBe(true)
  expect(wrapper.findAll('button').some(button => button.text() === 'common.cancel')).toBe(false)
  await confirm(wrapper)
  expect(mocks.publish).toHaveBeenCalled()
  expect(wrapper.find('.inline-publish-panel').isVisible()).toBe(true)
  wrapper.unmount()
})


it('preserves unsaved listing edits while changing information sections without publishing', async () => {
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
  mocks.publish.mockClear()
  const wrapper = mount(PublishForm, { props: { activeSection: 'listing' }, global: { stubs } })
  await showDialog(wrapper)
  await wrapper.get('.product-name-input input').setValue('Unsaved title')
  await wrapper.setProps({ activeSection: 'media' })
  expect(wrapper.get('[data-publish-section="listing"]').isVisible()).toBe(false)
  expect(wrapper.get('[data-publish-section="media"]').isVisible()).toBe(true)
  expect(wrapper.get('[data-publish-section="distribution"]').isVisible()).toBe(false)
  await wrapper.setProps({ activeSection: 'listing' })
  expect((wrapper.get('.product-name-input input').element as HTMLInputElement).value).toBe('Unsaved title')
  expect(mocks.publish).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('points validation errors to the information section containing the invalid field', async () => {
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
  mocks.publish.mockClear()
  const wrapper = mount(PublishForm, { props: { activeSection: 'media' }, global: { stubs } })
  await showDialog(wrapper)
  wrapper.getComponent(ElFormStub).props('model').name = ''
  await confirm(wrapper)
  expect(wrapper.emitted('section-change')?.at(-1)).toEqual(['listing'])
  expect(mocks.publish).not.toHaveBeenCalled()
  wrapper.unmount()
})

it('preserves bundles but never sends stale payment settings when publishing', async () => {
  vi.clearAllMocks()
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
  mocks.publish.mockResolvedValue({ code: 0, data: true })
  const wrapper = mountDialog()
  const existing = structuredClone(design)
  const bundle = { bundleId: 107642, bundleName: 'Outdoor collection' }
  ;(wrapper.vm as any).show({ ...existing, product: { ...existing.product, lastGoLive: '2026-10-24', bundles: [bundle] } })
  await flushPromises()
  expect(wrapper.findComponent({ name: 'BundleSelector' }).props('bundles')).toEqual([bundle])
  const model = wrapper.getComponent(ElFormStub).props('model')
  model.price = 3.99
  model.trialLasts = 2
  await confirm(wrapper)
  expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({
    bundleIds: [107642]
  }))
  expect(mocks.publish.mock.calls[0][0]).not.toHaveProperty('payment')
  wrapper.unmount()
})

it.each([-1, 0, 0.25, 12])('publishing does not change the saved free code delay %s', async (trialLasts) => {
  vi.clearAllMocks()
  mocks.getProductTagsPage.mockResolvedValue({ code: 0, data: { list: apiTags } })
  mocks.getBundles.mockResolvedValue({ code: 0, data: [] })
  mocks.publish.mockResolvedValue({ code: 0, data: true })
  const wrapper = mountDialog()
  ;(wrapper.vm as any).show({ ...design, product: { ...design.product, trialLasts, payment: { paymentMethod: 'free', price: 0 } } })
  await flushPromises()
  const model = wrapper.getComponent(ElFormStub).props('model')
  expect(model.trialLasts).toBe(trialLasts)
  model.trialLasts = 2
  await confirm(wrapper)
  expect(mocks.publish).toHaveBeenCalledOnce()
  expect(mocks.publish.mock.calls[0][0]).not.toHaveProperty('payment')
  wrapper.unmount()
})


describe('PublishForm points redemption', () => {
  it('requires an amount when enabling redemption and saves it with the product', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect(wrapper.find('[data-testid="redemption-points"]').exists()).toBe(false)
    await wrapper.get('[data-testid="points-enabled"]').setValue(true)
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('payment.pointsInvalid')
    await wrapper.get('[data-testid="redemption-points"]').setValue(75)
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ pointsRedemption: { enabled: true, points: 75 } }))
  })

  it('rejects a legacy zero-point offer until corrected or disabled', async () => {
    mocks.getPointsRedemption.mockResolvedValue({ code: 0, data: { enabled: true, points: 0, effectivePoints: 0, itemId: 1 } })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('payment.pointsInvalid')
    await wrapper.get('[data-testid="points-enabled"]').setValue(false)
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenCalledWith(expect.objectContaining({ pointsRedemption: { enabled: false, points: 0 } }))
    wrapper.unmount()
  })

  it('preserves inherited settings when unchanged and saves a disabled switch', async () => {
    mocks.getPointsRedemption.mockResolvedValue({ code: 0, data: { enabled: true, points: null, effectivePoints: 50, itemId: 1 } })
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect((wrapper.get('[data-testid="redemption-points"]').element as HTMLInputElement).value).toBe('50')
    await confirm(wrapper)
    expect(mocks.publish.mock.calls[0][0]).not.toHaveProperty('pointsRedemption')
    await wrapper.get('[data-testid="points-enabled"]').setValue(false)
    await confirm(wrapper)
    expect(mocks.publish).toHaveBeenLastCalledWith(expect.objectContaining({ pointsRedemption: { enabled: false, points: 50 } }))
  })

  it('blocks saving when settings cannot be loaded', async () => {
    mocks.getPointsRedemption.mockRejectedValue(new Error('offline'))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await confirm(wrapper)
    expect(mocks.publish).not.toHaveBeenCalled()
    expect(mocks.messageError).toHaveBeenCalledWith('payment.pointsLoadFailed')
  })

  it('ignores a stale response after switching products', async () => {
    let resolveOld!: (value: unknown) => void
    mocks.getPointsRedemption.mockImplementationOnce(() => new Promise(resolve => { resolveOld = resolve }))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await showDialog(wrapper)
    resolveOld({ code: 0, data: { enabled: true, points: 100, effectivePoints: 100, itemId: 1 } })
    await flushPromises()
    expect(wrapper.find('[data-testid="redemption-points"]').exists()).toBe(false)
  })
})


describe('saving details with real payment settings', () => {
  const free = { paymentMethod: 'free', price: 0, trialLasts: 0.25, version: 2, designVersion: 8 }
  const paid = { paymentMethod: 'garmin', price: 1.99, trialLasts: 0, version: 3, designVersion: 9 }
  async function setupPayment() {
    mocks.getPayment.mockResolvedValue({ code: 0, data: free })
    mocks.savePayment.mockResolvedValue({ code: 0, data: paid })
    const wrapper = mount(PublishForm, { global: { stubs: { ...stubs, PaymentSettings: false,
      ElSelect: { props: ['modelValue'], emits: ['update:modelValue', 'change'], template: `<select :value="modelValue" @change="$emit('update:modelValue', $event.target.value); $emit('change')"><slot/></select>` },
      ElOption: { props: ['value'], template: '<option :value="value">{{value}}</option>' },
    } } })
    await showDialog(wrapper)
    return wrapper
  }
  it('persists Garmin payment before details and reloads the persisted method', async () => {
    const wrapper = await setupPayment()
    await wrapper.get('.payment-settings select').setValue('garmin')
    await wrapper.get('[data-testid="save-details"]').trigger('click'); await flushPromises()
    expect(mocks.savePayment).toHaveBeenCalledWith('test-design', { paymentMethod: 'garmin', price: 1.99, trialLasts: 0, expectedVersion: 2, expectedDesignVersion: 8 })
    expect(mocks.savePayment.mock.invocationCallOrder[0]).toBeLessThan(mocks.saveDetails.mock.invocationCallOrder[0])
    expect(wrapper.emitted('success')).toHaveLength(1)
    expect(mocks.messageSuccess).toHaveBeenCalledTimes(1)
    await wrapper.get('[data-testid="save-details"]').trigger('click'); await flushPromises()
    expect(mocks.savePayment).toHaveBeenCalledTimes(1)
    mocks.getPayment.mockResolvedValue({ code: 0, data: paid })
    await (wrapper.getComponent({ name: 'PaymentSettings' }).vm as any).load()
    expect((wrapper.get('.payment-settings select').element as HTMLSelectElement).value).toBe('garmin')
  })
  it('does not repeat payment writes when settings are unchanged', async () => {
    const wrapper = await setupPayment()
    await wrapper.get('[data-testid="save-details"]').trigger('click'); await flushPromises()
    expect(mocks.savePayment).not.toHaveBeenCalled()
    expect(mocks.saveDetails).toHaveBeenCalledTimes(1)
  })
  it('stops details saving and success notification on payment conflict', async () => {
    const wrapper = await setupPayment()
    mocks.savePayment.mockResolvedValue({ code: 409, msg: 'Payment settings changed' })
    await wrapper.get('.payment-settings select').setValue('garmin')
    await wrapper.get('[data-testid="save-details"]').trigger('click'); await flushPromises()
    expect(mocks.saveDetails).not.toHaveBeenCalled()
    expect(wrapper.emitted('success')).toBeUndefined()
    expect(mocks.messageSuccess).not.toHaveBeenCalled()
    expect(wrapper.get('.payment-settings [role="alert"]').text()).toContain('Payment settings changed')
  })
})


describe('administrator display weight', () => {
  it('hides weight settings from merchants', async () => {
    const wrapper = mountDialog()
    await showDialog(wrapper)
    expect(wrapper.find('[data-testid="wechat-access"]').exists()).toBe(false)
    expect(wrapper.find('[data-testid="display-weight"]').exists()).toBe(false)
  })
  it.each([true, false])('saves WeChat access %s independently', async value => {
    mocks.isAdmin = true
    mocks.updateWechatAccess.mockResolvedValue({ code: 0, data: { wechatAccess: value } })
    const wrapper = mountDialog()
    const item = structuredClone(design)
    item.product.wechatAccess = !value
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show(item)
    await flushPromises()
    const toggle = wrapper.get<HTMLInputElement>('[data-testid="wechat-access"]')
    expect(toggle.element.checked).toBe(!value)
    await toggle.setValue(value)
    await flushPromises()
    expect(mocks.updateWechatAccess).toHaveBeenCalledWith(item.product.appId, value)
    expect(item.product.wechatAccess).toBe(value)
  })
  it.each([0, 99])('saves weight %s independently', async weight => {
    mocks.isAdmin = true
    mocks.updateStoreWeight.mockResolvedValue({ code: 0, data: { storeWeight: weight } })
    const wrapper = mountDialog()
    ;(wrapper.vm as unknown as { show: (value: Design) => void }).show({ ...structuredClone(design), product: { ...structuredClone(design.product), storeWeight: 32 } })
    await flushPromises()
    expect(wrapper.get<HTMLInputElement>('[data-testid="display-weight"]').element.value).toBe('32')
    await wrapper.get('[data-testid="display-weight"]').setValue(String(weight))
    await wrapper.get('[data-testid="save-display-weight"]').trigger('click')
    await flushPromises()
    expect(mocks.updateStoreWeight).toHaveBeenCalledWith(design.product.appId, weight)
    expect(mocks.messageSuccess).toHaveBeenCalledWith('common.savedSuccessfully')
    expect(mocks.saveDetails).not.toHaveBeenCalled()
    expect(mocks.publish).not.toHaveBeenCalled()
  })
  it.each(['', '-1', '100', '1.5'])('rejects invalid weight %s', async value => {
    mocks.isAdmin = true
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('[data-testid="display-weight"]').setValue(value)
    await wrapper.get('[data-testid="save-display-weight"]').trigger('click')
    expect(mocks.updateStoreWeight).not.toHaveBeenCalled()
  })
  it('prevents duplicates and allows retry after failure', async () => {
    mocks.isAdmin = true
    let resolve!: (value: unknown) => void
    mocks.updateStoreWeight.mockImplementationOnce(() => new Promise(done => { resolve = done }))
    const wrapper = mountDialog()
    await showDialog(wrapper)
    await wrapper.get('[data-testid="display-weight"]').setValue('0')
    await wrapper.get('[data-testid="save-display-weight"]').trigger('click')
    await wrapper.get('[data-testid="save-display-weight"]').trigger('click')
    expect(mocks.updateStoreWeight).toHaveBeenCalledTimes(1)
    resolve({ code: 500, msg: 'Failed' })
    await flushPromises()
    expect(mocks.messageSuccess).not.toHaveBeenCalled()
    expect(wrapper.get<HTMLInputElement>('[data-testid="display-weight"]').element.value).toBe('0')
    mocks.updateStoreWeight.mockResolvedValue({ code: 0, data: { storeWeight: 0 } })
    await wrapper.get('[data-testid="save-display-weight"]').trigger('click')
    await flushPromises()
    expect(mocks.updateStoreWeight).toHaveBeenCalledTimes(2)
    expect(mocks.messageSuccess).toHaveBeenCalled()
  })
})
