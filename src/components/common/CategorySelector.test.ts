// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'
import CategorySelector from './CategorySelector.vue'
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
const categories = [
  { id: 6, slug: 'minimal', name: 'Minimal from API', sort: 0, image: '', isActive: 1 },
  { id: 2, slug: 'whole', name: 'All', sort: 1, image: '', isActive: 1 },
  { id: 1, slug: 'old', name: 'Old', sort: 10, image: '', isActive: 0 }
]
const mountSelector = (props = {}) => mount(CategorySelector, {
  props: { categories, categoryIds: [6], ...props },
  global: { stubs: { ElFormItem: { template: '<div><slot /></div>' } } }
})
describe('CategorySelector', () => {
  it('only expands on edit and collapses on done without changing selection', async () => {
    const wrapper = mountSelector()
    expect(wrapper.findAll('.selection-option')).toHaveLength(0)
    expect(wrapper.get('.selection-summary').text()).toBe('Minimal from API')
    await wrapper.get('.selection-action').trigger('click')
    expect(wrapper.findAll('.selection-option').map(option => option.text())).toEqual(['Minimal from API✓', 'Old (category.inactive)'])
    await wrapper.get('.selection-action').trigger('click')
    expect(wrapper.find('.selection-grid').exists()).toBe(false)
    expect(wrapper.emitted('update:categoryIds')).toBeUndefined()
  })
  it('replaces the selection in single-select mode, including legacy multiple categories', async () => {
    const wrapper = mountSelector({ categoryIds: [6, 1], categoryLimit: 1 })
    await wrapper.get('.selection-action').trigger('click')
    const options = wrapper.findAll('.selection-option')
    expect(options[0].attributes('disabled')).toBeUndefined()
    await options[0].trigger('click')
    expect(wrapper.emitted('update:categoryIds')?.[0]).toEqual([[6]])
    await wrapper.setProps({ categoryIds: [6] })
    await options[1].trigger('click')
    expect(wrapper.emitted('update:categoryIds')?.[1]).toEqual([[1]])
    await wrapper.setProps({ categoryIds: [1] })
    await options[1].trigger('click')
    expect(wrapper.emitted('update:categoryIds')?.[2]).toEqual([[]])
  })
  it('blocks changes while loading', async () => {
    const wrapper = mountSelector({ loadingCategories: true })
    await wrapper.get('.selection-action').trigger('click')
    await wrapper.get('.selection-option').trigger('click')
    expect(wrapper.emitted('update:categoryIds')).toBeUndefined()
  })
})

it('keeps selected categories when adding a filtered result', async () => {
  const wrapper = mountSelector({ categoryLimit: 2 })
  await wrapper.get('.selection-action').trigger('click')
  const input = wrapper.get('input[type="search"]')
  await input.setValue('whole')
  expect(wrapper.get('[role="status"]').text()).toBe('common.noData')
  await input.setValue(' OL ')
  expect(wrapper.findAll('.selection-option')).toHaveLength(1)
  await wrapper.get('.selection-option').trigger('click')
  expect(wrapper.emitted('update:categoryIds')).toEqual([[[6, 1]]])
})
