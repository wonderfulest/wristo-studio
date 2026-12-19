import { readFileSync } from 'node:fs'
import { runInNewContext } from 'node:vm'
import ts from 'typescript'
import { expect, it, vi } from 'vitest'

it('opens a fresh checkout after a failed SDK load', async () => {
  const page = readFileSync(new URL('./Pricing.vue', import.meta.url), 'utf8')
  const code = page.slice(page.indexOf('const openInlineCheckout ='), page.indexOf('const handleCheckout ='))
  const checkout = { open: vi.fn(), updateCheckout: vi.fn() }
  const state = {
    checkoutDisposed: false, checkoutOpen: false, inlineCheckoutPlan: { value: null },
    loadingPlanCode: { value: null }, nextTick: async () => {}, resetCheckoutTotals() {},
    userStore: { userInfo: { email: 'test@example.test' } }, getPaddleClientToken: () => 'fixture',
    scrollToCheckout() {}, window: { Paddle: { Checkout: checkout } },
    buildInlineCheckoutOpenRequest: (plan: unknown) => plan,
    buildCheckoutRequest: (plan: unknown) => plan,
    ElMessageBox: { alert: vi.fn() }, t: (key: string) => key,
    loadPaddle: vi.fn().mockRejectedValueOnce(new Error('offline')).mockResolvedValue(undefined),
  }
  const update = runInNewContext(ts.transpile(code, { target: ts.ScriptTarget.ES2022 }) + '\nupdateInlineCheckout', state)
  const choice = { code: 'annual', paddlePriceId: 'fixture' }
  await update(choice)
  expect(state.inlineCheckoutPlan.value).toBeNull()
  await update(choice)
  expect(checkout.open).toHaveBeenCalledOnce()
  expect(checkout.updateCheckout).not.toHaveBeenCalled()
  checkout.updateCheckout.mockRejectedValueOnce(new Error('update failed'))
  await update(choice)
  await update(choice)
  expect(checkout.open).toHaveBeenCalledTimes(2)
})
