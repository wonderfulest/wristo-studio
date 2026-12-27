// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { defineComponent, nextTick, ref } from 'vue'
import { expect, it, vi } from 'vitest'
import FontPreviewText from '@/components/fonts/FontPreviewText.vue'
import { FontTypes } from '@/config/fonts'
import { provideSelectionPreview } from './selectionPreview'

it('shares live time, health and token text with candidate fonts, preserving icons and clearing stale selections', async () => {
  let items = [{ id: 'a', text: '10:08' }]
  const ids = ref(['a'])
  const dispose = vi.fn()
  let refresh!: () => void
  const canvas = { getObjects: () => items, on: (_: string, callback: () => void) => { refresh = callback; return dispose } }
  const root = defineComponent({
    components: { FontPreviewText },
    setup() {
      provideSelectionPreview(() => canvas, () => ids.value)
      return { FontTypes }
    },
    template: '<div><FontPreviewText font-family="A" :type="FontTypes.TIME_FONT"/><FontPreviewText font-family="B"/><FontPreviewText font-family="Icons" :type="FontTypes.ICON_FONT"/></div>'
  })
  const wrapper = mount(root)
  const samples = () => wrapper.findAll('.preview-text').map(node => node.text())
  expect(samples().slice(0, 2)).toEqual(['10:08', '10:08'])
  const icons = samples()[2]
  items[0].text = '10:09'; refresh(); await nextTick()
  expect(samples()[0]).toBe('10:09')
  items = [{ id: 'a', text: '心率 123' }]; refresh(); await nextTick()
  expect(samples()).toEqual(['心率 123', '心率 123', icons])
  ids.value.push('b'); await nextTick()
  expect(samples()[0]).toBe('0123456789:')
  expect(dispose).toHaveBeenCalledOnce()
  ids.value = ['a']; await nextTick()
  wrapper.unmount()
  expect(dispose).toHaveBeenCalledTimes(2)
})
