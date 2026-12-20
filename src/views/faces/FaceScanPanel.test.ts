// @vitest-environment jsdom
import { mount, flushPromises } from '@vue/test-utils'
import { it, expect, vi, afterEach } from 'vitest'
import QrcodeVue from 'qrcode.vue'
import FaceScanPanel from './FaceScanPanel.vue'
const props = { appId: 238371, zh: true, preferred: 'a', devices: ['a', 'b'].map((deviceId, id) => ({ id, deviceId, displayName: deviceId })) }
const result = (data: unknown, code = 0) => ({ ok: true, json: async () => ({ code, data }) })
const ready = (deviceId: string) => result({ deviceId, status: 'available', downloadUrl: 'https://cdn.example/' + deviceId + '.prg' })
afterEach(() => {
  vi.unstubAllGlobals()
})
it('switches between WeChat and universal URL with one code visible', async () => {
  const api = vi.fn().mockResolvedValue(result({ code: 'iVBORw0KGgoAAA' }))
  vi.stubGlobal('fetch', api)
  const w = mount(FaceScanPanel, { props })
  expect(w.text()).toContain('用 Wristo App 扫一扫')
  await w.get('.product-qr > button').trigger('click')
  await flushPromises()
  expect(api).toHaveBeenCalledWith('/wristo-api/public/miniapp/share/238371/code', expect.objectContaining({ method: 'POST' }))
  expect(w.get('img').attributes('src')).toContain('data:image/png;base64,')
  expect(w.find('svg').exists()).toBe(false)
  await w.get('.product-qr > button').trigger('click')
  expect(w.find('img').exists()).toBe(false)
  expect(w.getComponent(QrcodeVue).props('value')).toBe('https://www.wristo.io/app/238371')
})
it('allows guests and ignores a late previous model', async () => {
  let finish!: (r: unknown) => void
  const api = vi
    .fn()
    .mockReturnValueOnce(new Promise((r) => (finish = r)))
    .mockResolvedValueOnce(ready('b'))

  vi.stubGlobal('fetch', api)
  const w = mount(FaceScanPanel, { props: { ...props, zh: false } })
  await w.findAll('.switch button')[1].trigger('click')
  await w.get('select').setValue('b')
  finish(ready('a'))
  await flushPromises()
  expect(w.getComponent(QrcodeVue).props('value')).toBe('wristo-prg:v1:https://cdn.example/b.prg')
  expect(api).toHaveBeenLastCalledWith('/wristo-api/public/products/app/238371/prg/studio?deviceId=b', expect.objectContaining({ credentials: 'omit', headers: {} }))
})
it('only builds on request and rejects mismatched packages', async () => {
  const api = vi
    .fn()
    .mockResolvedValueOnce(result({ deviceId: 'a', status: 'missing' }))
    .mockResolvedValueOnce(ready('b'))
  vi.stubGlobal('fetch', api)
  const w = mount(FaceScanPanel, { props: { ...props, zh: false } })
  await w.findAll('.switch button')[1].trigger('click')
  await flushPromises()
  expect(api).toHaveBeenCalledTimes(1)
  await w.get('[aria-live] button').trigger('click')
  await flushPromises()
  expect(api).toHaveBeenLastCalledWith('/wristo-api/public/products/app/238371/prg/studio/build', expect.objectContaining({ method: 'POST', body: '{"deviceId":"a"}' }))
  expect(w.find('svg').exists()).toBe(false)
})
it('keeps the standard code accessible when WeChat fails', async () => {
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(Error()))
  const w = mount(FaceScanPanel, { props })
  expect(w.text()).toContain('用 Wristo App 扫一扫')
  await w.get('.product-qr > button').trigger('click')
  await flushPromises()
  expect(w.text()).toContain('小程序码暂不可用')
  await w.get('.product-qr > button').trigger('click')
  expect(w.find('svg').exists()).toBe(true)
})
it('polls while preparing and stops after the package is available', async () => {
  vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] })
  try {
    const api = vi
      .fn()
      .mockResolvedValueOnce(result({ deviceId: 'a', status: 'processing' }))
      .mockResolvedValueOnce(ready('a'))
    vi.stubGlobal('fetch', api)
    const w = mount(FaceScanPanel, { props: { ...props, zh: false } })
    await w.findAll('.switch button')[1].trigger('click')
    await flushPromises()
    expect(w.find('svg').exists()).toBe(false)
    await vi.advanceTimersByTimeAsync(11000)
    expect(api).toHaveBeenCalledTimes(2)
    expect(w.getComponent(QrcodeVue).props('value')).toBe('wristo-prg:v1:https://cdn.example/a.prg')
  } finally {
    vi.useRealTimers()
  }
})
