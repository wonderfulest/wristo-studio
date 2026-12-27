// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { createPinia, setActivePinia } from 'pinia'
import { expect, it } from 'vitest'
import SimulatorDataPage from './SimulatorDataPage.vue'
import { useElementDataStore } from '@/stores/elementDataStore'

it('shows only referenced values, filters layers and keeps a draft during ticks', async () => {
  const pinia = createPinia()
  setActivePinia(pinia)
  const store = useElementDataStore()
  store.upsertElement({ id: 'pulse', eleType: 'text', textTemplate: '(ds9)' } as any)
  store.upsertElement({ id: 'clock', eleType: 'secondHand' } as any)
  const page = mount(SimulatorDataPage, { global: { plugins: [pinia] },
    props: { now: new Date(), pins: {}, values: { hr: 95 } } })
  expect(page.findAll('tbody tr')).toHaveLength(2)
  await page.get('input[type=search]').setValue('pulse')
  expect(page.findAll('tbody tr')).toHaveLength(1)
  const input = page.get('input[type=number]')
  await input.trigger('focus')
  const field = input.element as HTMLInputElement
  field.value = '123'
  await input.trigger('input')
  await page.setProps({ values: { hr: 98 } })
  expect(field.value).toBe('123')
  await input.trigger('change')
  expect(page.emitted('pin')).toEqual([['hr', 123]])
  page.unmount()
})
