// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const apiMocks = vi.hoisted(() => ({
  getByUserId: vi.fn(),
  create: vi.fn(),
  update: vi.fn(),
}))

vi.mock('@/api/wristo/designerDefaultConfig', () => ({
  designerDefaultConfigApi: apiMocks,
}))
vi.mock('@/stores/user', () => ({
  useUserStore: () => ({ userInfo: { id: 7 } }),
}))
vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

import DesignerDefaultConfigDialog from './DesignerDefaultConfigDialog.vue'

const stubs = {
  ElDialog: { template: '<section><slot /><slot name="footer" /></section>' },
  ElForm: { template: '<form><slot /></form>' },
  ElFormItem: { template: '<div><slot /></div>' },
  ElSelect: { name: 'ElSelect', props: ['modelValue'], emits: ['update:modelValue'], template: '<div><slot /></div>' },
  ElOption: true,
  ElInputNumber: true,
  ElSwitch: true,
  ElTabs: { template: '<div class="tabs"><slot /></div>' },
  ElTabPane: {
    props: ['label', 'name'],
    template: '<section class="tab-pane" :data-name="name" :data-label="label"><slot /></section>',
  },
  ElButton: {
    emits: ['click'],
    template: '<button class="el-button" @click="$emit(\'click\')"><slot /></button>',
  },
  TemplateTextEditor: {
    props: ['modelValue'],
    template: '<div class="template-editor-stub">{{ modelValue }}</div>',
  },
}

describe('DesignerDefaultConfigDialog localized templates', () => {
  it('edits English and Chinese templates independently for each payment method', async () => {
    apiMocks.getByUserId.mockResolvedValue({
      data: {
        id: 10,
        userId: 7,
        defaultPaymentMethod: 'wpay',
        defaultPrice: 2.39,
        defaultCurrency: 'USD',
        descriptionTemplate: 'English template',
        descriptionTemplateZh: '中文模板',
        descriptionTemplateGarmin: 'Garmin template',
        descriptionTemplateGarminZh: '佳明模板',
        descriptionTemplateFree: 'Free template',
        descriptionTemplateFreeZh: '免费模板',
        enableAutoPublish: 1,
        isActive: 1,
      },
    })
    apiMocks.update.mockResolvedValue({ data: { id: 10 } })

    const wrapper = mount(DesignerDefaultConfigDialog, { global: { stubs } })
    await (wrapper.vm as unknown as { show: () => Promise<void> }).show()
    await flushPromises()

    expect(wrapper.find('.price-row').exists()).toBe(true)
    expect(wrapper.text()).toContain('payment.selectPriceTier')
    await wrapper.findAll('button.el-button').at(-1)!.trigger('click')
    expect(apiMocks.update).not.toHaveBeenCalled()
    const panes = wrapper.findAll('.tab-pane')
    expect(panes.map((pane) => pane.attributes('data-name'))).toEqual(['en', 'zh'])
    expect(wrapper.findAll('.template-editor-stub').map((editor) => editor.text())).toEqual([
      'English template',
    ])

    expect(wrapper.findAllComponents({ name: 'ElSelect' })).toHaveLength(2)
    const paymentSelector = wrapper.findComponent({ name: 'ElSelect' })
    paymentSelector.vm.$emit('update:modelValue', 'garmin')
    await flushPromises()
    expect(wrapper.findAll('.template-editor-stub').map((editor) => editor.text())).toEqual([
      'Garmin template',
    ])
    wrapper.findComponent({ name: 'DescriptionLanguageTabs' }).vm.$emit('update:modelValue', 'zh')
    await flushPromises()
    expect(wrapper.find('.template-editor-stub').text()).toBe('佳明模板')
    wrapper.findComponent(stubs.TemplateTextEditor).vm.$emit('update:modelValue', '修改后的佳明中文模板')
    await flushPromises()
    wrapper.findComponent({ name: 'DescriptionLanguageTabs' }).vm.$emit('update:modelValue', 'en')
    await flushPromises()
    const editors = wrapper.findAllComponents(stubs.TemplateTextEditor)
    editors[0].vm.$emit('update:modelValue', 'Edited Garmin')
    await flushPromises()
    paymentSelector.vm.$emit('update:modelValue', 'none')
    await flushPromises()
    expect(wrapper.findAll('.template-editor-stub').map((editor) => editor.text())).toEqual([
      'Free template',
    ])
    expect(wrapper.find('.price-row').exists()).toBe(false)
    expect(wrapper.find('.currency-label').exists()).toBe(false)
    paymentSelector.vm.$emit('update:modelValue', 'wpay')
    await flushPromises()
    expect(wrapper.findAll('.template-editor-stub').map((editor) => editor.text())).toEqual([
      'English template',
    ])

    expect(wrapper.find('.price-row').exists()).toBe(true)
    expect(wrapper.findAllComponents({ name: 'ElSelect' })[1].props('modelValue')).toBe(2.39)
    wrapper.findAllComponents({ name: 'ElSelect' })[1].vm.$emit('update:modelValue', 19.99)
    await flushPromises()

    await wrapper.findAll('button.el-button').at(-1)!.trigger('click')
    await flushPromises()

    expect(apiMocks.update).toHaveBeenCalledWith(expect.objectContaining({
      defaultPaymentMethod: 'wpay',
      defaultPrice: 19.99,
      descriptionTemplate: 'English template',
      descriptionTemplateZh: '中文模板',
      descriptionTemplateGarmin: 'Edited Garmin',
      descriptionTemplateGarminZh: '修改后的佳明中文模板',
      descriptionTemplateFree: 'Free template',
      descriptionTemplateFreeZh: '免费模板',
    }))

    await (wrapper.vm as unknown as { show: (id?: number, method?: string) => Promise<void> }).show(42, 'garmin')
    await flushPromises()
    expect(paymentSelector.props('modelValue')).toBe('garmin')
    expect(wrapper.findAll('.template-editor-stub').map((editor) => editor.text())).toEqual([
      'Garmin template',
    ])
  })
})
