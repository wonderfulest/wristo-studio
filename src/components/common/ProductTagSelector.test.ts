// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { describe, expect, it, vi } from 'vitest'

const warning = vi.hoisted(() => vi.fn())

vi.mock('element-plus', () => ({ ElMessage: { warning } }))
vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, number>) => (params?.limit === undefined ? key : `${key}:${params.limit}`)
  })
}))

import ProductTagSelector from './ProductTagSelector.vue'

const tags = [
  { id: 1, name: 'Minimal', slug: 'minimal', tagGroup: 'style', sort: 3, status: 1 },
  { id: 28, name: 'AMOLED', slug: 'amoled', tagGroup: 'function', sort: 2, status: 1 },
  { id: 38, name: 'Everyday', slug: 'everyday', tagGroup: 'scene', sort: 1, status: 1 }
]

const stubs = {
  ElFormItem: {
    props: ['label', 'prop'],
    template: '<section class="form-item" :data-label="label" :data-prop="prop"><slot /></section>'
  },
  ElSelect: {
    props: ['modelValue', 'multiple', 'filterable', 'placeholder', 'loading', 'disabled'],
    emits: ['change'],
    template:
      '<div class="select" :data-value="JSON.stringify(modelValue)" :data-multiple="multiple" :data-filterable="filterable" :data-placeholder="placeholder" :data-loading="loading" :data-disabled="disabled"><slot /></div>'
  },
  ElOptionGroup: {
    props: ['label'],
    template: '<div class="option-group" :data-label="label"><slot /></div>'
  },
  ElOption: {
    props: ['value', 'label'],
    template: '<span class="option" :data-value="value" :data-label="label" />'
  }
}

const mountSelector = (props: Record<string, unknown> = {}) =>
  mount(ProductTagSelector, {
    props: { tagIds: [1], tags, ...props },
    global: { stubs }
  })

describe('ProductTagSelector', () => {
  it('hides all AI controls while keeping manual tags usable', () => {
    const wrapper = mountSelector({ showGeneration: false, canGenerate: true, generationStatus: 'unavailable' })
    expect(wrapper.find('[data-testid="generate-tags"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('productTags.generateWhenEmpty')
    expect(wrapper.text()).not.toContain('productTags.generation.unavailable')
    expect(wrapper.findAll('.option')).toHaveLength(3)
  })

  it('renders every tag group in API order', () => {
    const wrapper = mountSelector()

    expect(wrapper.get('.form-item').attributes()).toMatchObject({
      'data-label': 'productTags.label',
      'data-prop': 'tagIds'
    })
    expect(wrapper.findAll('.option').map((option) => option.attributes('data-label'))).toEqual(['Minimal', 'AMOLED', 'Everyday'])
    expect(wrapper.text()).toContain('productTags.tip:20')
  })

  it('emits unique IDs for a normal selection', async () => {
    const wrapper = mountSelector()

    wrapper.getComponent(stubs.ElSelect).vm.$emit('change', [28, 28, 38])
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:tagIds')).toEqual([[[28, 38]]])
  })

  it('keeps the previous five and warns when a sixth tag is selected', async () => {
    warning.mockClear()
    const wrapper = mountSelector({ tagIds: [1, 2, 3, 4, 5], limit: 5 })

    wrapper.getComponent(stubs.ElSelect).vm.$emit('change', [1, 2, 3, 4, 5, 6])
    await wrapper.vm.$nextTick()

    expect(wrapper.emitted('update:tagIds')).toEqual([[[1, 2, 3, 4, 5]]])
    expect(warning).toHaveBeenCalledWith('productTags.limit:5')
  })

  it('passes loading and disabled states to the select', () => {
    const wrapper = mountSelector({ loading: true, disabled: true })

    expect(wrapper.get('.select').attributes()).toMatchObject({
      'data-loading': 'true',
      'data-disabled': 'true'
    })
  })
})

it('adds pasted matches directly in the selector and reports unmatched names', async () => {
  const wrapper = mountSelector()
  await wrapper.get('.select').trigger('paste', { clipboardData: { getData: () => 'AMOLED，Everyday,Unknown' } })
  expect(wrapper.emitted('update:tagIds')).toEqual([[[1, 28, 38]]])
  expect(warning).toHaveBeenCalledWith('productTags.noMatch: Unknown')
  expect(wrapper.find('.product-tag-bulk').exists()).toBe(false)
})
it.each([{ disabled: true }, { loading: true }, { generating: true }])('blocks pasting while unavailable', async props => {
  const wrapper = mountSelector(props)
  await wrapper.get('.select').trigger('paste', { clipboardData: { getData: () => 'AMOLED' } })
  expect(wrapper.emitted('update:tagIds')).toBeUndefined()
})
it('accepts twenty tags and rejects the twenty-first by default', async () => {
  const ids = Array.from({ length: 20 }, (_, index) => index + 1)
  const wrapper = mountSelector({ tagIds: ids })
  wrapper.getComponent(stubs.ElSelect).vm.$emit('change', ids)
  wrapper.getComponent(stubs.ElSelect).vm.$emit('change', [...ids, 21])
  await wrapper.vm.$nextTick()
  expect(wrapper.emitted('update:tagIds')).toEqual([[ids], [ids]])
  expect(warning).toHaveBeenCalledWith('productTags.limit:20')
})

it('starts empty and only emits a generation request when clicked', async () => {
  const wrapper = mountSelector({ tagIds: [], canGenerate: true })
  expect(wrapper.emitted('generate')).toBeUndefined()
  await wrapper.get('[data-testid="generate-tags"]').trigger('click')
  expect(wrapper.emitted('generate')).toHaveLength(1)
  expect(wrapper.emitted('update:tagIds')).toBeUndefined()
})

it.each([{ tagIds: [1], canGenerate: true }, { tagIds: [], canGenerate: false }, { tagIds: [], canGenerate: true, generating: true }])('disables AI generation for unavailable or nonempty selections', async (props) => {
  const wrapper = mountSelector(props)
  expect(wrapper.get('[data-testid="generate-tags"]').attributes('disabled')).toBeDefined()
  await wrapper.get('[data-testid="generate-tags"]').trigger('click')
  expect(wrapper.emitted('generate')).toBeUndefined()
})

it('allows clearing the final tag', async () => {
  warning.mockClear()
  const wrapper = mountSelector()
  wrapper.getComponent(stubs.ElSelect).vm.$emit('change', [])
  await wrapper.vm.$nextTick()
  expect(wrapper.emitted('update:tagIds')).toEqual([[[]]])
  expect(warning).not.toHaveBeenCalled()
})

it('clears the final tag and enables generation with the real Element Plus select', async () => {
  const { defineComponent, h, ref } = await import('vue')
  const { flushPromises } = await import('@vue/test-utils')
  const ep = await vi.importActual<typeof import('element-plus')>('element-plus')
  const Host = defineComponent({
    setup() {
      const ids = ref([1])
      return () => h(ProductTagSelector, { tagIds: ids.value, tags, canGenerate: true, 'onUpdate:tagIds': value => { ids.value = value } })
    }
  })
  const wrapper = mount(Host, { global: { components: { ElFormItem: ep.ElFormItem, ElSelect: ep.ElSelect, ElOption: ep.ElOption, ElOptionGroup: ep.ElOptionGroup } } })
  await flushPromises()
  await wrapper.get('.el-select__input').trigger('paste', { clipboardData: { getData: () => 'AMOLED,Everyday' } })
  await flushPromises()
  expect(wrapper.getComponent(ProductTagSelector).props('tagIds')).toEqual([1, 28, 38])
  await wrapper.get('.el-tag__close').trigger('click')
  await wrapper.get('.el-tag__close').trigger('click')
  await wrapper.get('.el-tag__close').trigger('click')
  await flushPromises()
  expect(wrapper.findAll('.el-tag')).toHaveLength(0)
  expect(wrapper.getComponent(ProductTagSelector).props('tagIds')).toEqual([])
  expect(wrapper.get('[data-testid="generate-tags"]').attributes('disabled')).toBeUndefined()
  wrapper.unmount()
})

it('shows flat tags without selectable parent groups', () => {
  const wrapper = mountSelector({ tags: [
    { ...tags[0], tagGroup: 'layout' },
    { ...tags[1], tagGroup: 'display-type' },
    { ...tags[2], tagGroup: 'layout' }
  ] })
  expect(wrapper.findAll('.option-group')).toHaveLength(0)
  expect(wrapper.findAll('.option').map(option => option.attributes('data-value'))).toEqual(['1', '28', '38'])
  expect(wrapper.findAll('.option')).toHaveLength(3)
})

it('keeps an assigned disabled tag visible without offering other disabled tags', () => {
  const wrapper = mountSelector({tagIds:[1,90],tags:[...tags,
    {id:90,name:'Historical',nameZh:'历史',slug:'historical',tagGroup:'layout',sort:0,status:0},
    {id:91,name:'Retired',slug:'retired',tagGroup:'layout',sort:0,status:0}
  ]})
  expect(wrapper.findAll('.option').map(option => option.attributes('data-value'))).toEqual(['1','28','38','90'])
  expect(wrapper.findAll('.option').map(option => option.attributes('data-label'))).toContain('历史')
})
