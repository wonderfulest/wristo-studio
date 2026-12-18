import { beforeEach, expect, it, vi } from 'vitest'
const api = vi.hoisted(() => ({ getDesignByUid: vi.fn(), getPackagingDevices: vi.fn(), submitDesign: vi.fn(), deleteDesign: vi.fn(), submitPrgPackageTask: vi.fn(), cancelIqPackageTask: vi.fn(), cancelPrgPackageTask: vi.fn() }))
const paymentApi = vi.hoisted(() => ({ get: vi.fn(), save: vi.fn() }))
vi.mock('@/api/wristo/paymentConfig', () => ({ paymentConfigApi: paymentApi }))
const products = vi.hoisted(() => ({ transferOwner: vi.fn(), transferMerchantOwner: vi.fn(), updateStoreWeight: vi.fn() }))
const sharing = vi.hoisted(() => ({ getDesignSharing: vi.fn(), updateDesignSharing: vi.fn() }))
vi.mock('@/api/wristo/design', () => ({ designApi: api }))
vi.mock('@/api/wristo/products', () => ({ productsApi: products }))
vi.mock('@/api/wristo/designSharing', () => sharing)
import { prepareBatchAction, type BatchAction } from './batchDesignActions'
let detail: any
const item = { id: 1, name: 'Face', designUid: 'one' } as any
const prepare = (action: BatchAction) => prepareBatchAction(item, action, { isAdmin: true, target: 9, device: 'venu3', weight: 50, enabled: true }, k => k)
beforeEach(() => {
 vi.resetAllMocks()
 detail = { ...item, version: 12, updatedAt: Date.now(), user: { id: 7 }, product: { appId: 101, trialLasts: 4, payment: { paymentMethod: 'wpay', price: 3.99 } } }
 paymentApi.get.mockImplementation(async () => ({ code: 0, data: { ...detail.product.payment, trialLasts: detail.product.trialLasts, version: 7 } }))
 api.getDesignByUid.mockImplementation(async () => ({ code: 0, data: detail }))
 api.getPackagingDevices.mockResolvedValue({ code: 0, data: { selectedDeviceIds: ['venu3'] } })
 for (const mock of [api.submitDesign, api.deleteDesign, api.submitPrgPackageTask, api.cancelIqPackageTask, api.cancelPrgPackageTask, products.transferOwner, products.transferMerchantOwner, products.updateStoreWeight]) mock.mockResolvedValue({ code: 0, data: true })
 sharing.getDesignSharing.mockResolvedValue({ publiclyVisible: false, allowRemix: false, copyEligible: true })
})
it('preserves payment, version and devices without submitting during preparation', async () => {
 const ready = await prepare('submit'); expect(api.submitDesign).not.toHaveBeenCalled(); await ready.run!()
 expect(api.submitDesign).toHaveBeenCalledWith(expect.objectContaining({ expectedPaymentVersion: 7, expectedVersion: 12, targetDeviceIds: ['venu3'] }))
})
it('skips active submissions and published deletion', async () => {
 detail.product.packagingLog = { packagingStatus: 'init' }; expect((await prepare('submit')).run).toBeUndefined()
 detail.product.lastGoLive = 1; expect((await prepare('delete')).run).toBeUndefined()
})
it('uses app ids for transfer and weight and patches only the sharing field', async () => {
 await (await prepare('transfer')).run!(); await (await prepare('weight')).run!(); await (await prepare('public')).run!()
 expect(products.transferOwner).toHaveBeenCalledWith(101, 9); expect(products.updateStoreWeight).toHaveBeenCalledWith(101, 50)
 expect(sharing.updateDesignSharing).toHaveBeenCalledWith('one', { publiclyVisible: true })
 sharing.getDesignSharing.mockResolvedValue({ copyEligible: false }); expect((await prepare('remix')).run).toBeUndefined()
})
it('respects cancellation timing and uses the current device for PRG', async () => {
 await (await prepare('prg')).run!(); expect(api.submitPrgPackageTask).toHaveBeenCalledWith('one', 'venu3')
 detail.product.packagingLog = { id: 3, packagingStatus: 'pending', createdAt: Date.now() }
 expect((await prepare('cancelIq')).run).toBeUndefined()
 detail.product.packagingLog.createdAt -= 700000
 await (await prepare('cancelIq')).run!(); expect(api.cancelIqPackageTask).toHaveBeenCalledWith('one', 3)
 detail.product.prgPackagingLog = { ...detail.product.packagingLog, deviceId: 'venu3' }
 await (await prepare('cancelPrg')).run!(); expect(api.cancelPrgPackageTask).toHaveBeenCalledWith('one', 'venu3', 3)
})

it.each([-1, 0, 0.25, 720])('reuses saved trial duration %s when repackaging', async (trialLasts) => {
 detail.product.trialLasts = trialLasts
 const ready = await prepare('submit')
 expect(ready.reason).toBeUndefined()
 expect(ready.run).toBeTypeOf('function')
 await ready.run!()
 expect(api.submitDesign).toHaveBeenCalledWith(expect.objectContaining({ expectedPaymentVersion: 7, targetDeviceIds: ['venu3'] }))
})
it.each([undefined, null, -2, -0.5, 721])('does not invent missing or invalid saved trial duration %s', async (trialLasts) => {
 detail.product.trialLasts = trialLasts
 expect((await prepare('submit')).reason).toBe('batchActions.missingConfig')
 expect(api.submitDesign).not.toHaveBeenCalled()
})

it('saves payment overrides only at execution and submits returned revisions', async () => {
 paymentApi.save.mockResolvedValue({ code: 0, data: { version: 8, designVersion: 13 } })
 const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { paymentMethod: 'free', price: 4.99, trialLasts: 1 } }, k => k)
 expect(paymentApi.save).not.toHaveBeenCalled()
 await ready.run!()
 const payload = api.submitDesign.mock.calls[0][0]
 expect(payload.expectedPaymentVersion).toBe(8)
 expect(payload.expectedVersion).toBe(13)
 for (const key of ['paymentMethod', 'price', 'trialLasts']) expect(payload).not.toHaveProperty(key)
 expect(paymentApi.save).toHaveBeenCalledWith('one', { paymentMethod: 'free', price: 0, trialLasts: 1, expectedVersion: 7, expectedDesignVersion: 12 })
})
it('validates empty and unsupported shared devices', async () => {
 for (const targetDeviceIds of [[], ['unknown']]) {
  const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { targetDeviceIds } }, k => k)
  expect(ready.run).toBeUndefined()
 }
 expect(api.submitDesign).not.toHaveBeenCalled()
})
it.each([-1, 0, 0.25, 720])('reuses free code delay %s when repackaging', async (trialLasts) => {
 detail.product.payment = { paymentMethod: 'free', price: 0 }
 detail.product.trialLasts = trialLasts
 await (await prepare('submit')).run!()
 expect(api.submitDesign).toHaveBeenCalledWith(expect.objectContaining({ expectedPaymentVersion: 7 }))
})
it.each([-2, -0.5, 721, NaN])('rejects invalid free code delay %s', async (trialLasts) => {
 detail.product.payment = { paymentMethod: 'free', price: 0 }
 detail.product.trialLasts = trialLasts
 expect((await prepare('submit')).run).toBeUndefined()
})

it('never submits when saving payment fails or conflicts', async () => {
 paymentApi.save.mockResolvedValue({ code: 409, msg: 'Payment changed' })
 const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { price: 2.99 } }, k => k)
 await expect(ready.run!()).rejects.toThrow('Payment changed')
 expect(api.submitDesign).not.toHaveBeenCalled()
})
it('skips changing published payment methods for non-admins', async () => {
 detail.product.lastGoLive = 1
 const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { paymentMethod: 'free' } }, k => k)
 expect(ready.reason).toBe('payment.methodLockedAfterPublish')
 expect(paymentApi.save).not.toHaveBeenCalled()
})

it('routes merchant transfers through the restricted endpoint', async () => {
 const ready = await prepareBatchAction(item, 'transfer', { isAdmin: false, target: 9, device: 'venu3', weight: 0, enabled: false }, k => k)
 await ready.run!()
 expect(products.transferMerchantOwner).toHaveBeenCalledWith(101, 9)
 expect(products.transferOwner).not.toHaveBeenCalled()
})

it.each([0.99, 1.49, 1.99, 2.49, 2.99, 3.49, 3.99, 4.99, 5.99])('accepts paid price %s for batch submission', async (price) => {
 const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { price } }, k => k)
 expect(ready.reason).toBeUndefined()
 expect(ready.run).toBeTypeOf('function')
})
it.each([1.98, 2.25, 4.49, 19.99, 2.39, 6, 10, NaN, Infinity])('rejects out-of-range paid price %s', async (price) => {
 const ready = await prepareBatchAction(item, 'submit', { device: '', enabled: false, weight: 0, submitConfig: { price } }, k => k)
 expect(ready.reason).toBe('payment.selectPriceTier')
 expect(ready.run).toBeUndefined()
})

it.each(['wpay', 'garmin'])('accepts high tiers and rejects non-tier %s prices', async (method) => {
 detail.product.payment = { paymentMethod: method, price: 5.99 }
 expect((await prepare('submit')).run).toBeDefined()
 detail.product.payment.price = 2.39
 expect((await prepare('submit')).run).toBeUndefined()
})
