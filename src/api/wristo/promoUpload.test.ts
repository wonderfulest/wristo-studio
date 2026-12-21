import { afterEach, expect, it, vi } from 'vitest'
import { dualUpload } from './promoUpload'

const request = vi.hoisted(() => vi.fn())
vi.mock('@/config/axios', () => ({ default: { request } }))
afterEach(() => { vi.unstubAllGlobals(); request.mockReset() })

const body = new Blob(['abc'])
function setup(s3: boolean, oss: boolean) {
  const ticket = { id: 'upload', s3: { url: 'https://s3', headers: {} }, oss: { url: 'https://oss', headers: {} } }
  request.mockResolvedValueOnce({ code: 0, data: ticket })
    .mockResolvedValueOnce({ code: 0, data: { url: 'preview', chinaStatus: oss ? 'ready' : 'pending' } })
  const put = vi.fn(async (url: string, options: RequestInit) => {
    expect(options.body).toBe(body)
    expect(options.credentials).toBe('omit')
    expect(options.headers).toEqual({})
    return { ok: url === ticket.s3.url ? s3 : oss, status: 403 }
  })
  vi.stubGlobal('fetch', put)
  return put
}

it.each([true, false])('sends identical bytes and reports OSS outcome %s', async oss => {
  const put = setup(true, oss)
  const result = await dualUpload('/promo', body, vi.fn())
  expect(put.mock.calls.map(([url]) => url)).toEqual(['https://s3', 'https://oss'])
  expect(request.mock.calls[0][0].data).toEqual({ size: 3, md5: '900150983cd24fb0d6963f7d28e17f72' })
  expect(request.mock.calls[1][0].data).toEqual({ id: 'upload', ossUploaded: oss })
  expect(result.chinaStatus).toBe(oss ? 'ready' : 'pending')
})

it('does not commit an OSS-only upload', async () => {
  setup(false, true)
  await expect(dualUpload('/promo', body, vi.fn())).rejects.toThrow()
  expect(request).toHaveBeenCalledTimes(1)
})
