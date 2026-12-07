// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { complicationImageUrl } from './complicationImages'
import { systemComplication } from './systemComplications'
import ComplicationBadge from './ComplicationBadge.vue'
it('selects the exact available shape and leaves missing shapes and providers on the existing preview', () => {
  expect(complicationImageUrl('air-quality', 'extraLarge')).toContain('/weatherairquality_xlarge.png?v=')
  expect(complicationImageUrl('weather', 'rectangular')).toContain('/weather_rectangle.png?v=')
  expect(complicationImageUrl('temperature', 'corner')).toContain('/weathertemp_round.png?v=')
  expect(complicationImageUrl('temperature', 'bezel')).toContain('/weathertemp_round.png?v=')
  expect(complicationImageUrl('uv', 'extraLarge')).toBeUndefined()
  expect(complicationImageUrl('date', 'inline')).toBeUndefined()
  expect(complicationImageUrl('vitals', 'circular')).toBeUndefined()
})
it('recovers the original badge on image failure and retries when slot/image changes', async () => {
  const wrapper = mount(ComplicationBadge, { props: { item: systemComplication('air-quality'), family: 'extraLarge' } })
  expect(wrapper.find('img').attributes('src')).toContain('_xlarge.png')
  await wrapper.find('img').trigger('error')
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.text()).toContain('80')
  await wrapper.setProps({ family: 'circular' })
  expect(wrapper.find('img').attributes('src')).toContain('_round.png')
  await wrapper.setProps({ item: systemComplication('vitals') })
  expect(wrapper.find('img').exists()).toBe(false)
  expect(wrapper.find('svg').exists()).toBe(true)
  wrapper.unmount()
})
it('does not duplicate rectangular sample text over the source image', () => {
  const wrapper = mount(ComplicationBadge, { props: { item: systemComplication('weather'), family: 'rectangular', rectangular: true } })
  expect(wrapper.find('img').attributes('src')).toContain('_rectangle.png')
  expect(wrapper.find('.wide-reading').exists()).toBe(false)
  wrapper.unmount()
})
