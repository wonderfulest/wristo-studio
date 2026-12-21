// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import PromoVideo from './PromoVideo.vue'

const request = vi.hoisted(() => vi.fn())
const upload = vi.hoisted(() => vi.fn())
vi.mock('@/api/wristo/promoUpload', () => ({ encodePromo: async (file: File) => file, dualUpload: upload }))
vi.mock('@/config/axios', () => ({ default: { request } }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('element-plus', () => ({ ElMessage: { success: vi.fn(), error: vi.fn(), warning: vi.fn() } }))

it('loads, replaces and deletes a design film independently of the listing', async () => {
  const reply = (url: string | null) => ({ code: 0, data: { url, dualUpload: true } })
  request.mockResolvedValueOnce(reply('first.mp4')).mockResolvedValueOnce(reply(null))
  upload.mockRejectedValueOnce(new Error('failed')).mockResolvedValueOnce({ url: 'second.mp4', chinaStatus: 'pending' })
  const wrapper = mount(PromoVideo, {
    props: { uid: 'design-1' },
    global: { stubs: { ElButton: true, ElPopconfirm: { template: '<button @click="$emit(\'confirm\')" />' } } },
  })
  await flushPromises()
  const input = wrapper.get('input')
  const choose = async (name: string) => {
    Object.defineProperty(input.element, 'files', { configurable: true, value: [new File(['data'], name)] })
    await input.trigger('change')
    await flushPromises()
  }
  await choose('wrong.png')
  expect(request).toHaveBeenCalledTimes(1)
  await choose('failed.mp4')
  expect(wrapper.get('video').attributes('src')).toBe('first.mp4')
  await choose('new.mp4')
  expect(wrapper.get('video').attributes('src')).toBe('second.mp4')
  expect(wrapper.text()).toContain('goLive.promo.pending')
  expect(upload).toHaveBeenCalledTimes(2)
  expect(upload.mock.calls[1][0]).toBe('/dsn/design/design-1/promo-video')
  await wrapper.get('button').trigger('click')
  await flushPromises()
  expect(wrapper.find('video').exists()).toBe(false)
  expect(request.mock.calls.map(([config]) => config.method)).toEqual(['get', 'delete'])
  expect(request.mock.calls.every(([config]) => config.url === '/dsn/design/design-1/promo-video')).toBe(true)
})
