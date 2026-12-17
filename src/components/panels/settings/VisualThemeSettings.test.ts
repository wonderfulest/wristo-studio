// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { flushPromises, mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { nextTick } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useBaseStore } from '@/stores/baseStore'
import { usePropertiesStore } from '@/stores/properties'
import { useVisualThemeStore } from '@/stores/visualThemeStore'
import type { VisualThemesConfig } from '@/types/visualTheme'
import VisualThemeSettings from './VisualThemeSettings.vue'

const panelSource = readFileSync('src/components/panels/settings/VisualThemeSettings.vue', 'utf8')

const messages = vi.hoisted(() => ({ warning: vi.fn(), error: vi.fn() }))
const themeApi = vi.hoisted(() => ({ getThemeRuleDetail: vi.fn() }))
vi.mock('@/api/wristo/themes', () => themeApi)
vi.mock('@/i18n', () => ({
  useI18n: () => ({
    t: (key: string, params?: Record<string, string>) =>
      params?.name ? `${key}:${params.name}` : key,
  }),
}))
vi.mock('element-plus', () => ({
  ElMessage: { warning: messages.warning, error: messages.error },
  ElMessageBox: { prompt: vi.fn(), confirm: vi.fn() },
}))

const ElButton = {
  props: ['disabled', 'ariaLabel', 'title'],
  emits: ['click'],
  template: '<button class="el-button" :disabled="disabled" :aria-label="ariaLabel" :title="title" @click="$emit(\'click\')"><slot /></button>',
}

const stubs = {
  ElButton,
  ElSwitch: {
    props: ['modelValue', 'ariaLabel', 'disabled'],
    emits: ['change'],
    template: '<button class="theme-switch" :disabled="disabled" :aria-label="ariaLabel" @click="$emit(\'change\', !modelValue)">switch</button>',
  },
  ElSelect: { name: 'ElSelect', props: ['modelValue'], emits: ['update:modelValue'], template: '<div><slot /></div>' },
  ElOption: true,
  ElDatePicker: { name: 'ElDatePicker', emits: ['update:modelValue'], template: '<div />' },
  ElAlert: true,
  ElEmpty: true,
  ElColorPicker: true,
  ElInput: {
    props: ['modelValue'], emits: ['update:modelValue'],
    template: '<input :value="modelValue" @input="$emit(\'update:modelValue\', $event.target.value)" />',
  },
  ElSegmented: {
    props: ['modelValue', 'options'],
    emits: ['change'],
    template: '<button class="owner-segmented" @click="$emit(\'change\', modelValue === \'theme\' ? \'user\' : \'theme\')">owner</button>',
  },
  VisualThemeAssetFields: true,
}

const config = (): VisualThemesConfig => ({
  version: 1,
  enabled: true,
  defaultThemeId: 'day',
  selectionMode: 'user',
  themes: [
    {
      id: 'day',
      name: 'Day',
      assets: {},
    },
    {
      id: 'night',
      name: 'Night',
      assets: {},
    },
  ],
})

const mountPanel = () => mount(VisualThemeSettings, { global: { stubs } })

describe('VisualThemeSettings', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    messages.warning.mockClear()
    messages.error.mockClear()
    themeApi.getThemeRuleDetail.mockReset()
    themeApi.getThemeRuleDetail.mockResolvedValue({ data: { data: null } })
  })

  it('previews a calendar day without replacing the manual theme', async () => {
    const store = useVisualThemeStore()
    store.hydrate(config())
    const wrapper = mountPanel()
    const select = wrapper.getComponent({ name: 'ElSelect' })
    expect(select.props('modelValue')).toBe('manual')
    select.vm.$emit('update:modelValue', 'daily')
    await nextTick()
    expect(store.config?.defaultSwitchMode).toBe('daily')
    wrapper.getComponent({ name: 'ElDatePicker' }).vm.$emit('update:modelValue', new Date(2026, 0, 2))
    await nextTick()
    expect(store.previewThemeId).toBe('night')
    expect(store.config?.defaultThemeId).toBe('day')
  })

  it('applies a full code atomically, refreshes it on randomization and switches themes', async () => {
    const properties = usePropertiesStore()
    properties.loadProperties({
      blue: { type: 'color', title: 'Blue', value: '0x0000FF', sortOrder: 2 },
      red: { type: 'color', title: 'Red', value: '0xFF0000', sortOrder: 1 },
    })
    const store = useVisualThemeStore()
    store.hydrate(config())
    store.syncColorProperties(properties.allProperties)
    const wrapper = mountPanel()
    const input = () => wrapper.get('[data-theme-color-code]')
    expect((input().element as HTMLInputElement).value).toBe('FF00000000FF')
    await input().setValue('000000aabbcc')
    await wrapper.get('[data-theme-code-apply]').trigger('click')
    expect(store.requireTheme('day').colors).toEqual({ red: '0x000000', blue: '0xAABBCC' })
    await input().setValue('FFFFFF12345Z')
    await wrapper.get('[data-theme-code-apply]').trigger('click')
    expect(wrapper.find('[role="alert"]').exists()).toBe(true)
    expect(store.requireTheme('day').colors?.red).toBe('0x000000')
    await wrapper.get('[data-theme-randomize]').trigger('click')
    expect((input().element as HTMLInputElement).value).toMatch(/^[0-9A-F]{12}$/)
    expect(wrapper.find('[role="alert"]').exists()).toBe(false)
    await wrapper.get('[data-theme-select="night"]').trigger('click')
    expect((input().element as HTMLInputElement).value).toBe('FF00000000FF')
    wrapper.unmount()
  })

  it('edits theme color values without restoring fallback hand controls', () => {
    expect(panelSource).toContain("t('visualTheme.themeColors')")
    expect(panelSource).not.toContain("t('visualTheme.fallbackHandColors')")
    expect(panelSource).toContain('store.updateColor')
    expect(panelSource).not.toContain('store.updateFallbackColor')
  })

  it('offers coordinated randomization only inside a non-empty theme color section', () => {
    expect(panelSource).toContain("t('visualTheme.randomizeColors')")
    expect(panelSource).toContain('store.randomizeColors(selectedTheme.value.id)')
    expect(panelSource).toMatch(/v-if="themeColorProperties\.length" class="color-section"/)
  })

  it('enables themes with authoritative element snapshots for the background slot', () => {
    expect(panelSource).toContain('store.enableFromDesign(')
    expect(panelSource).toMatch(
      /elementDataStore\.elements\.map\(\(snapshot\)\s*=>\s*snapshot\.config/,
    )
  })

  it('does not require hour or minute hand layers', () => {
    expect(panelSource).not.toContain('missingRequiredLayers')
    expect(panelSource).not.toContain('visualTheme.missingRequiredLayers')
  })

  it.each([
    ['integer zero', { data: { data: { active: 0 } } }],
    ['boolean false', { data: { data: { active: false } } }],
    ['null rule', { data: { data: null } }],
  ])('allows visual enable past an inactive %s response', async (_label, response) => {
    themeApi.getThemeRuleDetail.mockResolvedValue(response)
    const baseStore = useBaseStore()
    baseStore.appId = 42
    baseStore.generateConfig = vi.fn(() => null)
    const wrapper = mountPanel()

    await wrapper.find('.theme-switch').trigger('click')
    await flushPromises()

    expect(messages.warning).toHaveBeenCalledWith('visualTheme.designRequired')
    expect(messages.warning).not.toHaveBeenCalledWith('visualTheme.dynamicRuleConflict')
  })

  it('still allows disabling visual themes while a dynamic rule is reported active', async () => {
    const store = useVisualThemeStore()
    store.hydrate(config())
    const wrapper = mount(VisualThemeSettings, {
      props: { dynamicRuleConflict: true },
      global: { stubs },
    })

    await wrapper.find('.theme-switch').trigger('click')

    expect(store.config?.enabled).toBe(false)
  })

  it('tracks delayed hydrate and preview replacement as the active selection', async () => {
    const store = useVisualThemeStore()
    const wrapper = mountPanel()

    store.hydrate(config())
    await nextTick()
    expect(wrapper.find('[data-theme-id="day"]').classes()).toContain('active')

    store.setPreviewTheme('night')
    await nextTick()
    expect(wrapper.find('[data-theme-id="night"]').classes()).toContain('active')
    expect(wrapper.find('[data-theme-id="day"]').classes()).not.toContain('active')
  })

  it('selects themes and reorders through sibling controls with accessible labels', async () => {
    const store = useVisualThemeStore()
    store.hydrate(config())
    const wrapper = mountPanel()

    await wrapper.find('[data-theme-select="night"]').trigger('click')
    expect(store.previewThemeId).toBe('night')

    const nightRow = wrapper.find('[data-theme-id="night"]')
    expect(nightRow.element.tagName).toBe('DIV')
    expect(nightRow.find('button button').exists()).toBe(false)
    expect(wrapper.find('[data-theme-move-up="night"]').attributes('aria-label')).toBe('visualTheme.moveUpAria:Night')
    await wrapper.find('[data-theme-move-up="night"]').trigger('click')
    expect(store.themes.map((theme) => theme.id)).toEqual(['night', 'day'])
  })

  it('labels the enable switch and reports enable failure without creating config', async () => {
    const baseStore = useBaseStore()
    baseStore.generateConfig = vi.fn(() => null)
    const wrapper = mountPanel()

    expect(wrapper.find('.theme-switch').attributes('aria-label')).toBe('visualTheme.enableAria')
    await wrapper.find('.theme-switch').trigger('click')
    await flushPromises()

    expect(messages.warning).toHaveBeenCalledWith('visualTheme.designRequired')
    expect(useVisualThemeStore().config).toBeUndefined()
  })

  it('disables adding and duplicating when the ten-theme limit is reached', async () => {
    const store = useVisualThemeStore()
    const fullConfig = config()
    fullConfig.themes.push(
      ...['sport', 'classic', 'minimal', 'modern', 'outdoor', 'formal', 'neon', 'retro'].map((id) => ({
        ...structuredClone(fullConfig.themes[0]),
        id,
        name: id,
      })),
    )
    store.hydrate(fullConfig)

    const wrapper = mountPanel()
    expect(wrapper.find('[data-theme-add]').attributes('disabled')).toBeDefined()
    expect(wrapper.find('[data-theme-duplicate]').attributes('disabled')).toBeDefined()
  })

  it('does not expose color ownership controls', () => {
    const store = useVisualThemeStore()
    store.hydrate(config())
    const propertiesStore = usePropertiesStore()
    propertiesStore.loadProperties({
      Accent: { type: 'color', title: 'Accent', value: '0x123456', themeMode: 'user' },
    })
    const wrapper = mountPanel()

    expect(wrapper.find('[data-color-owner="Accent"]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('visualTheme.colorOwnerUser')
    expect(wrapper.text()).not.toContain('visualTheme.colorOwnerTheme')
  })
})
