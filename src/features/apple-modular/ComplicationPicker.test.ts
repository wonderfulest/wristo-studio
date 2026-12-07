// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { it, expect } from 'vitest'
import ComplicationPicker from './ComplicationPicker.vue'
it('filters by slot, searches and emits selection and off', async () => {
  const wrapper = mount(ComplicationPicker, { props: { label: '中间', selected: 'air-quality', options: ['air-quality', 'date'], custom: true } })
  expect(wrapper.find('[aria-label="选择空气质量"]').attributes('aria-pressed')).toBe('true')
  expect(wrapper.find('[aria-label="选择心率"]').exists()).toBe(false)
  await wrapper.find('[aria-label="搜索组件"]').setValue('date')
  expect(wrapper.find('[aria-label="选择空气质量"]').exists()).toBe(false)
  await wrapper.find('[aria-label="选择日期"]').trigger('click')
  await wrapper.find('[aria-label="关闭复杂功能"]').trigger('click')
  expect(wrapper.emitted('choose')).toEqual([['date'], ['off']])
  await wrapper.setProps({ label: '角落', selected: 'off', options: ['wind'] })
  await wrapper.find('[aria-label="搜索组件"]').setValue('')
  expect(wrapper.find('[aria-label="选择日期"]').exists()).toBe(false)
  expect(wrapper.find('[aria-label="选择风速"]').exists()).toBe(true)
  wrapper.unmount()
})
