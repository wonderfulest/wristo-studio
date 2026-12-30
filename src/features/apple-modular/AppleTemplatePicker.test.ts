// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import AppleTemplatePicker from './AppleTemplatePicker.vue'

const router = vi.hoisted(() => ({ push: vi.fn(), query: { name: '' } }))
vi.mock('vue-router', () => ({ useRoute: () => router, useRouter: () => router }))

it('offers a random name, respects edits and passes the name to the editor', async () => {
  const wrapper = mount(AppleTemplatePicker, { global: { stubs: { AppleFacePreview: true } } })
  const input = wrapper.get('input')
  expect(input.element.value).toMatch(/^App[A-Za-z]{6}$/)
  await input.setValue('  ')
  expect(wrapper.get('button').element.disabled).toBe(true)
  await input.setValue('  Ocean  ')
  await wrapper.get('button').trigger('click')
  expect(router.push).toHaveBeenCalledWith(expect.objectContaining({ query: { new: expect.any(String), name: 'Ocean' } }))
  wrapper.unmount()
})
