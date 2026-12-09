// @vitest-environment jsdom

import { mount } from '@vue/test-utils'
import { defineComponent } from 'vue'
import { describe, expect, it, vi } from 'vitest'
import CategorySelector from './CategorySelector.vue'

vi.mock('@/i18n', () => ({
  useI18n: () => ({ t: (key: string) => key }),
}))

const ElSelect = defineComponent({
  props: ['modelValue', 'multipleLimit'],
  emits: ['update:modelValue'],
  template: '<div><slot /></div>',
})
const ElOption = defineComponent({
  props: ['label', 'value', 'disabled'],
  template: '<span>{{ label }}</span>',
})

describe('CategorySelector', () => {
  it('uses API labels and order and excludes the browsing-only category', () => {
    const categories = [
      { id: 6, slug: 'minimal', name: 'Minimal from API', sort: 0, image: '', isActive: 1 },
      { id: 2, slug: 'whole', name: 'All Watch Faces', sort: 1, image: '', isActive: 1 },
      { id: 1, slug: 'fireflies', name: 'New Fireflies', sort: 10, image: '', isActive: 1 },
    ]
    const wrapper = mount(CategorySelector, {
      props: { categories, categoryIds: [2, 1, 6], categoryLimit: 2 },
      global: { stubs: { ElFormItem: { template: "<div><slot /></div>" }, ElSelect, ElOption } },
    })

    const options = wrapper.findAllComponents(ElOption)
    expect(options.map((option) => option.props('label'))).toEqual(['Minimal from API', 'New Fireflies'])

    const select = wrapper.getComponent(ElSelect)
    expect(select.props('modelValue')).toEqual([6, 1])
    expect(select.props('multipleLimit')).toBe(2)
    select.vm.$emit('update:modelValue', [1])
    expect(wrapper.emitted('update:categoryIds')).toEqual([[[1]]])
  })
})

it('keeps website-hidden categories selectable before and after removal', async () => {
  const wrapper = mount(CategorySelector, {
    props: { categories: [{ id: 5, slug: 'old', name: 'Old', sort: 0, image: '', isActive: 0 }], categoryIds: [5] },
    global: { stubs: { ElFormItem: { template: '<div><slot /></div>' }, ElSelect, ElOption } },
  })
  expect(wrapper.getComponent(ElSelect).props('modelValue')).toEqual([5])
  expect(wrapper.getComponent(ElOption).props('disabled')).toBeFalsy()
  await wrapper.setProps({ categoryIds: [] })
  expect(wrapper.getComponent(ElOption).props('disabled')).toBeFalsy()
})
