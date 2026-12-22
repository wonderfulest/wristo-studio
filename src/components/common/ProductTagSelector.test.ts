// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent, h, ref } from 'vue'
import { describe, expect, it, vi } from 'vitest'
const warning = vi.hoisted(() => vi.fn())
vi.mock('element-plus', () => ({ ElMessage: { warning } }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
import ProductTagSelector from './ProductTagSelector.vue'
const tags = [
  { id: 1, name: 'Minimal', nameZh: '极简', slug: 'minimal', tagGroup: 'style', sort: 3, status: 1 },
  { id: 28, name: 'AMOLED', slug: 'amoled', tagGroup: 'function', sort: 2, status: 1 },
  { id: 38, name: 'Everyday', slug: 'everyday', tagGroup: 'scene', sort: 1, status: 1 }
]
const global = { stubs: { ElFormItem: { template: '<section><slot /></section>' } } }
const mountSelector = (props = {}) => mount(ProductTagSelector, { props: { tagIds: [1], tags, ...props }, global })
const edit = async (wrapper: ReturnType<typeof mountSelector>) => wrapper.get('.selection-action').trigger('click')
describe('ProductTagSelector', () => {
  it('starts collapsed, expands all API options in order and finishes without a save request', async () => {
    const wrapper = mountSelector()
    expect(wrapper.get('.selection-summary').text()).toBe('极简')
    expect(wrapper.find('.selection-grid').exists()).toBe(false)
    expect(wrapper.find('[data-testid="generate-tags"]').exists()).toBe(false)
    await edit(wrapper)
    expect(wrapper.findAll('.selection-option').map(option => option.text())).toEqual(['极简 ✓', 'AMOLED', 'Everyday'])
    await edit(wrapper)
    expect(wrapper.find('.selection-grid').exists()).toBe(false)
    expect(wrapper.emitted('update:tagIds')).toBeUndefined()
  })
  it('allows multiselection and removal, disables only unselected choices at the limit', async () => {
    const wrapper = mountSelector({ limit: 2 })
    await edit(wrapper)
    await wrapper.findAll('.selection-option')[1].trigger('click')
    expect(wrapper.emitted('update:tagIds')).toEqual([[[1, 28]]])
    await wrapper.setProps({ tagIds: [1, 28] })
    expect(wrapper.findAll('.selection-option')[2].attributes('disabled')).toBeDefined()
    await wrapper.findAll('.selection-option')[2].trigger('click')
    expect(wrapper.emitted('update:tagIds')).toHaveLength(1)
    await wrapper.get('.selection-option').trigger('click')
    expect(wrapper.emitted('update:tagIds')?.[1]).toEqual([[28]])
  })
  it.each([{ disabled: true }, { loading: true }, { generating: true }])('blocks all mutation while unavailable %j', async props => {
    const wrapper = mountSelector(props)
    await edit(wrapper)
    await wrapper.get('.selection-option').trigger('click')
    await wrapper.get('[data-testid="clear-tags"]').trigger('click')
    await wrapper.get('.selection-paste').trigger('paste', { clipboardData: { getData: () => 'AMOLED' } })
    expect(wrapper.emitted('update:tagIds')).toBeUndefined()
  })
  it('keeps assigned retired tags visible, excludes unassigned retired tags', async () => {
    const wrapper = mountSelector({ tagIds: [1, 90], tags: [...tags,
      { ...tags[0], id: 90, nameZh: '历史', status: 0 }, { ...tags[0], id: 91, nameZh: '停用', status: 0 }
    ] })
    await edit(wrapper)
    expect(wrapper.findAll('.selection-option')).toHaveLength(4)
    expect(wrapper.text()).toContain('历史')
    expect(wrapper.text()).not.toContain('停用')
    await wrapper.findAll('.selection-option')[3].trigger('click')
    expect(wrapper.emitted('update:tagIds')).toEqual([[[1]]])
  })
  it('adds pasted matches and reports unmatched names', async () => {
    const wrapper = mountSelector()
    await edit(wrapper)
    await wrapper.get('.selection-paste').trigger('paste', { clipboardData: { getData: () => 'AMOLED，Everyday,Unknown' } })
    expect(wrapper.emitted('update:tagIds')).toEqual([[[1, 28, 38]]])
    expect(warning).toHaveBeenCalledWith('productTags.noMatch: Unknown')
  })
  it('accepts typed Chinese labels on Enter and retains unmatched text', async () => {
    const wrapper = mountSelector({ tagIds: [] })
    await edit(wrapper)
    const input = wrapper.get('.selection-paste')
    await input.setValue('极简,Unknown')
    await input.trigger('keydown', { key: 'Enter' })
    expect(wrapper.emitted('update:tagIds')).toEqual([[[1]]])
    expect((input.element as HTMLInputElement).value).toBe('Unknown')
  })
  it('caps pasted selections at eight', async () => {
    const wrapper = mountSelector({ tagIds: [1, 2, 3, 4, 5, 6, 7, 8] })
    await edit(wrapper)
    await wrapper.get('.selection-paste').trigger('paste', { clipboardData: { getData: () => 'AMOLED' } })
    expect(wrapper.emitted('update:tagIds')).toEqual([[[1, 2, 3, 4, 5, 6, 7, 8]]])
    expect(warning).toHaveBeenCalledWith('productTags.limit')
  })
  it('clearing enables AI generation and finishing preserves the empty state', async () => {
    const Host = defineComponent({ setup() {
      const ids = ref([1])
      return () => h(ProductTagSelector, { tagIds: ids.value, tags, canGenerate: true, 'onUpdate:tagIds': value => { ids.value = value } })
    } })
    const wrapper = mount(Host, { global })
    await wrapper.get('.selection-action').trigger('click')
    expect(wrapper.get('[data-testid="generate-tags"]').attributes('disabled')).toBeDefined()
    await wrapper.get('[data-testid="clear-tags"]').trigger('click')
    expect(wrapper.getComponent(ProductTagSelector).props('tagIds')).toEqual([])
    expect(wrapper.get('[data-testid="generate-tags"]').attributes('disabled')).toBeUndefined()
    await wrapper.get('[data-testid="generate-tags"]').trigger('click')
    expect(wrapper.getComponent(ProductTagSelector).emitted('generate')).toHaveLength(1)
    await wrapper.get('.selection-action').trigger('click')
    expect(wrapper.getComponent(ProductTagSelector).props('tagIds')).toEqual([])
  })
  it('hides AI controls when unsupported', async () => {
    const wrapper = mountSelector({ showGeneration: false, generationStatus: 'unavailable' })
    await edit(wrapper)
    expect(wrapper.find('[data-testid="generate-tags"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('productTags.generateWhenEmpty')
    expect(wrapper.text()).not.toContain('productTags.generation.unavailable')
  })
  it('blocks generation without permission', async () => {
    const wrapper = mountSelector({ tagIds: [], canGenerate: false })
    await edit(wrapper)
    await wrapper.get('[data-testid="generate-tags"]').trigger('click')
    expect(wrapper.emitted('generate')).toBeUndefined()
  })
})

it('filters by either language without applying pasted search text as tags', async () => {
  const wrapper = mountSelector()
  await edit(wrapper)
  const input = wrapper.get('input[type="search"]')
  await input.trigger('paste', { clipboardData: { getData: () => 'AMOLED' } })
  for (const term of ['简', ' MINI ']) {
    await input.setValue(term)
    expect(wrapper.findAll('.selection-option')).toHaveLength(1)
    expect(wrapper.get('.selection-option').text()).toContain('极简')
  }
  expect(wrapper.emitted('update:tagIds')).toBeUndefined()
  await edit(wrapper)
  await edit(wrapper)
  expect(wrapper.findAll('.selection-option')).toHaveLength(3)
})
