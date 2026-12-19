// Run after npm run build with Playwright Chromium installed. All network requests are intercepted.
import { createRequire } from 'node:module'
import { existsSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), resolve('../wristo-store')] }))
const catalog = {
  catalogVersion: 12,
  dataTypeOptions: [
    {
      valueCode: 0,
      metricSymbol: ':FIELD_TYPE_HEART_RATE',
      category: 'field',
      settingsLabel: { eng: 'Heart Rate', zhs: '心率' },
      label: { eng: { short: 'HR', medium: 'Heart', long: 'Heart Rate' }, zhs: '心率' },
      unitKey: 'heart_rate',
      iconUnicode: '0061',
      defaultValue: '0',
      isActive: 1,
      sortOrder: 10,
      dialMode: null,
      dialMin: null,
      dialMax: null,
      dialGoalSource: null
    }
  ],
  unitDefinitions: [
    {
      unitKey: 'heart_rate',
      name: 'Heart rate',
      defaultVariant: 'bpm',
      selectionPolicy: { type: 'fixed', variant: 'bpm' },
      variants: { bpm: { aliases: ['bpm'], label: { eng: 'bpm', zhs: '次/分' } } },
      isActive: 1,
      sortOrder: 10,
      description: null
    }
  ]
}
const user = { id: 777, username: 'Regression', roles: [{ roleCode: 'ROLE_ADMIN' }], device: { deviceId: 'fenix847mm', resolutionWidth: 454, resolutionHeight: 454, displayName: 'Local test' } }
const configJson = {
  name: 'Regression',
  width: 454,
  height: 454,
  elements: [{ id: 'box1', eleType: 'rectangle', left: 180, top: 180, width: 80, height: 70, fill: '#00ff00', originX: 'center', originY: 'center' }],
  properties: {},
  orderIds: ['box1']
}
const browser = await chromium.launch({ headless: true, channel: process.argv.includes('--chrome') ? 'chrome' : undefined })
try {
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, locale: 'en-US' })
  page.setDefaultTimeout(6000)
  const errors = []
  let calls = 0,
    saves = 0
  const updates = []
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('error', e.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('Simulated save failure')) errors.push(msg.text().slice(0, 240))
  })
  await page.addInitScript((user) => localStorage.setItem('wristo-user', JSON.stringify({ token: 'local-only', userInfo: user })), user)
  await page.route('**/*', async (route) => {
    const u = new URL(route.request().url()),
      p = u.pathname
    const file = resolve('dist', '.' + p)
    if (u.origin === 'https://studio.test' && file.startsWith(resolve('dist') + '/') && existsSync(file) && /\.\w+$/.test(file)) return route.fulfill({ path: file })
    if (route.request().resourceType() === 'document' && u.origin === 'https://studio.test') return route.fulfill({ path: 'dist/app.html' })
    if (!['fetch', 'xhr'].includes(route.request().resourceType())) return route.fulfill({ status: 204 })

    let data = []
    if (p.endsWith('/design/cards')) data = { list: [], total: 1, pages: 1 }
    if (p.endsWith('/users/info')) data = user
    if (p.endsWith('/data-catalog')) data = catalog
    if (p.includes('/design/uid/'))
      data = {
        id: 1,
        userId: 777,
        cover: { url: '/screen-default.png' },
        product: { id: 123, appId: 123, name: 'Regression' },
        name: 'Regression',
        designUid: p.split('/').pop(),
        version: 1,
        configJson
      }
    if (p.endsWith('/uid/clock'))
      data.configJson = {
        ...configJson,
        orderIds: ['clock1'],
        elements: [{ id: 'clock1', eleType: 'time', fontFamily: 'roboto-condensed-regular', fontSize: 72, formatter: 0, fill: '#ffffff', left: 220, top: 220, originX: 'center', originY: 'center' }]
      }
    if (p.endsWith('/faces/123')) data = { appId: 123, designId: 'test123', name: 'Regression', ownerId: 777, user, configJson }
    if (p.endsWith('/product-tags/page')) data = { list: [], total: 0, pages: 0 }
    if (p.endsWith('/design/update')) {
      updates.push(route.request().postDataJSON())
      if (++saves === 1) return route.fulfill({ json: { code: 503, msg: 'Simulated save failure' } })
      data = { designUid: 'test123', version: 2 }
    }
    if (p.endsWith('/prices')) data = { WATCHFACE_ADJUST: 5 }
    if (p.endsWith('/studio-credits')) data = { balance: 100 }
    if (p.includes('/adjustments')) {
      const req = route.request().postDataJSON()
      if (req) {
        calls++
        assert.deepEqual(req.selectedIds, ['box1'])
      }
      data = {
        id: route.request().headers()['x-ai-request-id'],
        projectId: 'test123',
        status: 'succeeded',
        creditCost: 5,
        result: { summary: 'Move right', changes: [{ id: 'box1', patch: { left: 210 } }] }
      }
    }
    if (p.endsWith('/capabilities')) data = { WATCHFACE_ADJUST: true }
    return route.fulfill({ json: { code: 0, data }, headers: { 'access-control-allow-origin': 'https://studio.test', 'access-control-allow-credentials': 'true' } })
  })
  await page.addInitScript(() => sessionStorage.setItem('wristo-studio-custom-order-prompt-shown', '1'))
  await page.addInitScript(() => {
    localStorage.setItem('last-viewed-changelog-version', '1.0.0')
    localStorage.setItem('cookieConsent', 'accepted')
  })
  await page.goto('https://studio.test/design?id=test123')
  const loc = (selector) => page.locator(selector)
  const text = (t) => page.getByText(t, { exact: true }).first()
  const click = async (t) => {
    console.log('STEP', t)
    await text(t).click()
  }
  const close = async () => {
    await page.keyboard.press('Escape')
    await loc('.el-dialog:visible').waitFor({ state: 'hidden' })
  }
  await text('History').waitFor()

  if (await loc('.accept-button').isVisible()) await loc('.accept-button').click()
  await loc('.layer-row').filter({ hasText: 'Rectangle' }).waitFor()
  await loc('.layer-search').pressSequentially('abcd')
  await page.keyboard.press('Meta+z')
  assert.ok((await loc('.layer-search').inputValue()).length < 4)
  await loc('.layer-search').fill('missing')
  await text('No matching layers').waitFor()
  await loc('.layer-search').fill('box1')
  assert.equal(await loc('.layer-row:visible').count(), 1)
  await loc('.layer-search').fill('rect')
  assert.equal(await loc('.layer-row:visible').count(), 1)
  await loc('.layer-search').fill('')
  await loc('.display-tab').last().click()
  await loc('.display-tab').first().click()
  await click('Rectangle')
  await text('X 180 · Y 180').waitFor()
  await page.setViewportSize({ width: 1100, height: 780 })
  await click('Screen sizes')
  assert.equal(await loc('figure img').count(), 6)
  for (const width of [454, 416, 390, 360, 260, 240]) assert.ok(await loc('figure img[alt="' + width + '"]').evaluate((img) => img.naturalWidth === Number(img.alt)))
  await loc('.preview').first().click()
  await loc('figure.expanded').waitFor()
  await close()
  await page.setViewportSize({ width: 1500, height: 940 })
  await click('My components')
  await loc('.contents input').fill('Reusable')
  await click('Save selection')
  await loc('.contents').getByText('Insert', { exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 3)
  await text('Saved locally').waitFor()
  await click('History')
  await loc('.contents').getByText('Undo', { exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 2)
  await loc('.contents').getByText('Redo', { exact: true }).click()
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 3)
  await click('Restore')
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 2)
  await loc('.el-dialog:visible').waitFor({ state: 'hidden' })

  await page.keyboard.press('Meta+Shift+z')
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 3)
  await page.waitForTimeout(180)
  await page.keyboard.press('Meta+z')
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 2)
  await page.waitForTimeout(180)
  await page.keyboard.press('Control+y')
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 3)
  await page.waitForTimeout(180)
  await page.keyboard.press('Control+z')
  await page.waitForFunction(() => document.querySelectorAll('.layer-row').length === 2)
  await page.waitForTimeout(180)
  await click('Rectangle')
  await click('✦ AI Adjust')
  await loc('textarea#ai-adjust-prompt').fill('Move right')
  await loc('.ai-adjust .send').click()
  await loc('.changes').getByText('210').waitFor()
  await click('Discard')
  await click('Rectangle')
  await loc('#ai-adjust-scope').selectOption('selected')
  await loc('textarea#ai-adjust-prompt').fill('Try again')
  await loc('.ai-adjust .send').click()
  await click('Apply')
  await loc('.ai-adjust')
    .getByText(/Applied · undo/)
    .waitFor()
  await click('Properties')
  await click('Rectangle')
  await text('X 210 · Y 180').waitFor()
  assert.equal(calls, 2)
  await click('Save')
  await text('Saving to cloud…').waitFor()
  await text('Keep existing preview image').click()
  await text('Cloud save failed · retry Save').waitFor()
  await click('Save')
  await text('Keep existing preview image').click()

  await page.waitForURL('**/designs')
  assert.equal(saves, 3)
  assert.ok(updates.every((u) => !u.coverImage))
  assert.ok(updates.some((u) => u.configJson?.elements?.some((e) => e.id === 'box1' && e.left === 210)))
  await page.goto('https://studio.test/design?id=test456')
  await click('History')
  assert.equal(await loc('.contents .row').count(), 2)
  await loc('.el-dialog:visible .el-dialog__headerbtn').click()
  await click('My components')
  await loc('.contents')
    .getByText(/Reusable/)
    .waitFor()
  page.once('dialog', (dialog) => dialog.accept())
  await click('Delete')
  assert.equal(await loc('.contents .row').count(), 1)
  await loc('.el-dialog:visible .el-dialog__headerbtn').click()
  await page.goto('https://studio.test/design?id=clock')
  await loc('.layer-row').filter({ hasText: /time/i }).first().click()
  await text('X 220 · Y 220').waitFor()
  const before = await loc('.lower-canvas')
    .first()
    .evaluate((c) => c.toDataURL())
  await page.keyboard.press('ArrowRight')
  await text('X 221 · Y 220').waitFor()
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r))))
  assert.notEqual(
    before,
    await loc('.lower-canvas')
      .first()
      .evaluate((c) => c.toDataURL())
  )
  await text('Saved locally').waitFor()
  configJson.elements.push({ ...configJson.elements[0] })
  await page.goto('https://studio.test/designs/test123?section=listing')
  await loc('#detail-tab-listing').click()
  await loc('details')
    .getByText(/Duplicate ID/)
    .first()
    .waitFor()
  await loc('#detail-tab-media').click()
  await loc('#detail-tab-distribution').click()
  await loc('#detail-tab-overview').click()

  assert.deepEqual(errors, [])
  console.log('PASS editor to publishing')
} catch (e) {
  console.log((await browser.contexts()[0].pages()[0].locator('body').innerText()).slice(-850))
  throw e
} finally {
  await browser.close()
}
