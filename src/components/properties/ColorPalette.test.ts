// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { ElInput, ElButton } from 'element-plus'
import { expect, it, vi } from 'vitest'
import { usePropertiesStore } from '@/stores/properties'
import ColorPalette from './ColorPalette.vue'

vi.mock('@/engine/services/colorPropertySyncService', () => ({ syncColorPropertyToBoundElements: vi.fn() }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))

it('copies only sorted colors, applies and restores the initial palette', async () => {
  setActivePinia(createPinia())
  const store = usePropertiesStore()
  store.properties = {
    b: { type: 'color', title: 'B', value: '0x001122', sortOrder: 2 },
    text: { type: 'text', title: 'Text', value: 'keep' },
    a: { type: 'color', title: 'A', value: '0xFFFFFF', sortOrder: 1 },
  } as typeof store.properties
  const writeText = vi.fn()
  Object.defineProperty(navigator, 'clipboard', { value: { writeText }, configurable: true })
  const wrapper = mount(ColorPalette, { global: { components: { ElInput, ElButton } } })
  const buttons = wrapper.findAll('button')
  await buttons[1].trigger('click')
  expect(writeText).toHaveBeenCalledWith('FFFFFF001122')
  const field = wrapper.get('.el-input input')
  await field.setValue('123')
  expect(buttons[0].attributes('disabled')).toBeDefined()
  await field.setValue('123456000000')
  await buttons[0].trigger('click')
  await flushPromises()
  expect(store.properties.a.value).toBe('0x123456')
  expect(store.properties.b.value).toBe('0x000000')
  await buttons[2].trigger('click')
  await flushPromises()
  expect(store.properties.b.value).toBe('0x001122')
  expect(store.properties.text.value).toBe('keep')
  wrapper.unmount()
})
