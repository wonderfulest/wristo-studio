// Run after npm run build with Playwright Chromium installed. All network requests are intercepted.
import { createRequire } from 'node:module'
import { existsSync, readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import assert from 'node:assert/strict'
const require = createRequire(import.meta.url)
const build = resolve(process.env.STUDIO_TEST_DIST || 'dist')
const { chromium } = require(require.resolve('playwright', { paths: [process.cwd(), resolve('../wristo-store')] }))
const JSZip = require('jszip')
const starter = await JSZip.loadAsync(readFileSync('public/downloads/Wristo-Starter.zip'))
const ember = await JSZip.loadAsync(await starter.file('Wristo-Starter/Ember.wrt').async('nodebuffer'))
const emberFont = await ember.file('fonts/barlow-condensed-semibold.ttf').async('nodebuffer')
const sample = JSON.parse(await ember.file('config/config.json').async('text'))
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
catalog.dataTypeOptions.push(sample.dataOptions[':FIELD_TYPE_STEPS'])
catalog.unitDefinitions.push({
  unitKey: 'count', name: 'Steps', defaultVariant: 'steps',
  selectionPolicy: { type: 'fixed', variant: 'steps' },
  variants: { steps: { aliases: ['steps'], label: { eng: 'steps', zhs: '步' } } },
  isActive: 1, sortOrder: 11, description: null
})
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
  const page = await browser.newPage({ viewport: { width: 1500, height: 940 }, locale: 'en-US', serviceWorkers: 'block' })
  await page.context().routeWebSocket(/.*/, socket => socket.close())
  const capture = async (label) => {
    if (process.env.STUDIO_SCREENSHOTS) {
      await page.waitForTimeout(400)
      await page.screenshot({ path: resolve(process.env.STUDIO_SCREENSHOTS, label + '.png') })
    }
  }
  page.setDefaultTimeout(10000)
  const errors = []
  let calls = 0,
    saves = 0
  const updates = []
  let submitted = 0, polls = 0, copied = 0, starterMode = true
  const releaseUrl = 'https://studio.test/fixture.prg'
  const deviceId = user.device.deviceId
  page.on('pageerror', (e) => {
    errors.push(e.message)
    console.log('error', e.message)
  })
  page.on('console', (msg) => {
    if (msg.type() === 'error' && !msg.text().includes('Simulated save failure')) errors.push(msg.text().slice(0, 240))
  })
  await page.addInitScript((user) => localStorage.setItem('wristo-user', JSON.stringify({ token: 'local-only', userInfo: user })), user)
  await page.context().route('**/*', async (route) => {
    const u = new URL(route.request().url()),
      p = u.pathname
    if (p.endsWith('/wristo-mark.svg')) return route.fulfill({ path: 'src/assets/favicon.svg' })
    if (p.includes('/test/avatar/')) return route.fulfill({ body: '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48"><circle cx="24" cy="24" r="24" fill="#28434b"/><text x="24" y="31" font-size="21" text-anchor="middle" fill="white">R</text></svg>', contentType: 'image/svg+xml' })
    if (p === '/ember.ttf') return route.fulfill({ body: emberFont, contentType: 'font/ttf' })
    if (u.href === releaseUrl) return route.fulfill({ body: 'abc', headers: { 'content-disposition': 'attachment; filename="fixture.prg"' } })
    const file = resolve(build, '.' + p)
    if (u.origin === 'https://studio.test' && file.startsWith(build + '/') && existsSync(file) && /\.\w+$/.test(file)) return route.fulfill({ path: file })
    if (route.request().resourceType() === 'document' && u.origin === 'https://studio.test') return route.fulfill({ path: resolve(build, 'app.html') })
    if (!['fetch', 'xhr'].includes(route.request().resourceType())) return route.fulfill({ status: 204 })

    let data = []
    if (p.endsWith('/fonts/get-by-slug/barlow-condensed-semibold')) data = {
      id: 4, fullName: 'Barlow Condensed', family: 'Barlow Condensed', slug: 'barlow-condensed-semibold', type: 'text_font',
      ttfFile: { url: 'https://studio.test/ember.ttf', name: 'barlow-condensed-semibold.ttf' }
    }
    if (p.endsWith('/design/templates')) data = starterMode ? [] : [{ designUid: 'starter', name: 'Starter' }]
    if (p.endsWith('/design/create')) {
      assert.equal(route.request().postDataJSON().name, 'Ember Demo')
      data = { designUid: 'ember' }
    }
    if (p.endsWith('/design/create-by-copy')) {
      assert.equal(route.request().postDataJSON().uid, 'starter')
      copied++
      data = { designUid: 'copy' }
    }
    if (p.endsWith('/design/submit-prg-package')) {
      assert.equal(u.searchParams.get('deviceId'), deviceId)
      assert.equal(u.searchParams.get('designUid'), 'test123')
      submitted++
      data = true
    }
    if (p.endsWith('/fonts/recent')) data = [{ id: 6, fullName: 'Roboto Condensed', family: 'Roboto Condensed', isSystem: 1, type: 'time_font', slug: 'roboto-condensed-regular' }]
    if (p.endsWith('/design/cards')) data = { list: [], total: 1, pages: 1 }
    if (p.endsWith('/users/info')) data = user
    if (p.endsWith('/data-catalog')) data = catalog
    if (p.includes('/design/uid/'))
      data = {
        id: 1,
        userId: 777,
        user,
        updatedAt: 100,
        cover: { url: '/screen-default.png' },
        product: { id: 123, appId: 123, name: 'Regression', description: 'Original listing copy' },
        name: 'Regression',
        designUid: p.split('/').pop(),
        version: saves ? 2 : 1,
        configJson
      }
    if (p.endsWith('/uid/ember')) {
      data.name = 'Ember Demo'
      data.configJson = { ...configJson, name: data.name, orderIds: [], elements: [] }
    }
    if (p.endsWith('/uid/test123') && submitted) {
      polls++
      data.product.prgPackagingLog = { id: 77, deviceId, createdAt: 110, packagingStatus: polls === 1 ? 'pending' : 'complete' }
      if (polls > 1) data.product.prgRelease = { id: 11, deviceId, updatedAt: 130, prgUrl: releaseUrl, packageSize: 3, packageMd5: '900150983cd24fb0d6963f7d28e17f72' }
    }
    if (p.endsWith('/uid/clock') || p.endsWith('/uid/copy'))
      data.configJson = {
        ...configJson,
        properties: { data_1: { type: 'data', title: 'Heart Rate', value: ':FIELD_TYPE_HEART_RATE', metricSymbols: [':FIELD_TYPE_HEART_RATE'] } },
        dataOptions: { ':FIELD_TYPE_HEART_RATE': catalog.dataTypeOptions[0] },
        orderIds: ['clock1', 'hr1'],
        elements: [
          { id: 'clock1', eleType: 'time', fontFamily: 'roboto-condensed-regular', fontSize: 72, formatter: 0, fill: '#ffffff', left: 220, top: 220, originX: 'center', originY: 'center' },
          { id: 'hr1', eleType: 'data', dataProperty: 'data_1', metricSymbol: ':FIELD_TYPE_HEART_RATE', fontFamily: 'roboto-condensed-regular', fontSize: 42, fill: '#28d4c5', left: 220, top: 305, originX: 'center', originY: 'center' }
        ]
      }
    if (p.endsWith('/faces/123')) data = { appId: 123, designId: 'test123', name: 'Regression', ownerId: 777, user, configJson }
    if (p.endsWith('/product-tags/page')) data = { list: [], total: 0, pages: 0 }
    if (p.endsWith('/design/update')) {
      const update = route.request().postDataJSON()
      if (update.uid === 'ember') return route.fulfill({ json: { code: 0, data: { designUid: 'ember', version: 1 } } })
      if (update.uid === 'copy') {
        assert.equal(update.configJson, undefined)
        return route.fulfill({ json: { code: 0, data: { designUid: 'copy', version: 1 } } })
      }
      updates.push(update)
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
    localStorage.setItem('wristo-studio-locale', JSON.stringify({ currentLocale: location.search === '?lang=zh' ? 'zh' : 'en' }))
    window.showSaveFilePicker = async ({ suggestedName }) => ({
      name: suggestedName,
      createWritable: async () => ({
        async write(data) { window.mockUsbWrite = new TextDecoder().decode(data) },
        async close() { window.mockUsbDone = true },
        async abort() { window.mockUsbDone = false }
      })
    })
  })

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
  await page.goto('https://studio.test/design?lang=zh')
  await loc('[data-method="template"]').waitFor()
  await text('从模板开始').waitFor()
  await capture('creation-zh')
  await loc('[data-method="template"]').click()
  await loc('.template-grid button').filter({ hasText: 'Ember' }).click()
  await loc('#new-project-name').fill('Ember Demo')
  await capture('template-zh')
  await click('创建副本')
  await page.waitForURL('**/design?id=ember')
  await loc('.create-project-dialog:visible').waitFor({ state: 'hidden' })
  await page.waitForFunction(() => window.__wristoCanvas?.getObjects().some(o => o.eleType === 'battery'))
  assert.equal(await loc('.document-name input').inputValue(), 'Ember Demo')
  const chargeWidth = () => page.evaluate(() => window.__wristoCanvas.getObjects().find(o => o.eleType === 'battery')._level.width)
  const originalCharge = await chargeWidth()
  const zoomBar = loc('.canvas-zoom')
  await zoomBar.locator('button').nth(1).click()
  await page.waitForFunction(() => document.querySelector('.canvas-zoom .zoom-level').textContent !== '100%')
  await zoomBar.locator('button').last().click()
  await page.waitForFunction(() => document.querySelector('.canvas-zoom .zoom-level').textContent === '100%')
  await loc('.layer-row').filter({ hasText: 'Time' }).first().click()
  if (process.env.STUDIO_SCREENSHOTS) await loc('.el-message:visible').first().waitFor({ state: 'hidden' })
  await capture('editor-zh')
  await page.setViewportSize({ width: 1280, height: 680 })
  await loc('.editor-settings-bar .zoom-controls').waitFor()
  await capture('editor-docked')
  await page.setViewportSize({ width: 1500, height: 940 })
  await loc('.canvas-zoom .zoom-controls').waitFor()
  assert.equal(await loc('.zoom-controls:visible').count(), 1)
  await loc('.layer-row').filter({ hasText: 'Battery' }).first().click()
  await click('动态预览')
  await loc('#preview-hr').fill('168')
  await page.waitForFunction(() => window.__wristoCanvas.getObjects().some(o => o.eleType === 'data' && o.text === '168'))
  await loc('#preview-hr').press('Enter')
  await loc('#preview-battery').fill('8')
  await loc('#preview-battery').press('Enter')
  assert.ok(Math.abs(await chargeWidth() - 48 * 0.08) < 0.01)
  if (process.env.STUDIO_SCREENSHOTS) await loc('.el-message:visible').first().waitFor({ state: 'hidden' })
  await capture('preview-zh')
  await loc('.layer-row').filter({ hasText: 'Time' }).first().click({ position: { x: 40, y: 20 } })
  await loc('.font-picker .font-preview').first().click()
  await loc('.font-panel .preview-text').first().waitFor()
  await capture('fonts-zh')
  await page.keyboard.press('Escape')
  await loc('.font-panel').waitFor({ state: 'hidden' })
  const runway = loc('.speed-slider .el-slider__runway')
  await runway.click({ position: { x: (await runway.boundingBox()).width * 0.8, y: 2 } })
  await page.waitForFunction(() => Number.parseInt(document.querySelector('.speed-value').textContent) >= 120)
  const firstFrame = await loc('.font-picker .preview-text').first().innerText()
  await page.waitForFunction(first => document.querySelector('.font-picker .preview-text').innerText !== first, firstFrame)
  const synced = await page.evaluate(() => {
    const objects = window.__wristoCanvas.getObjects()
    const steps = objects.find(o => o.metricSymbol === ':FIELD_TYPE_STEPS').text
    return {
      time: objects.find(o => o.eleType === 'time').text,
      panelTime: document.querySelector('.time-readout input').value.slice(-8, -3),
      steps: Number(steps.replace(/,/g, '')),
      panelSteps: document.querySelector('#preview-steps').valueAsNumber,
    }
  })
  assert.equal(synced.time, synced.panelTime)
  assert.equal(synced.steps, synced.panelSteps)
  await loc('.time-simulator-panel .close').click()
  await loc('.time-simulator-panel').waitFor({ state: 'hidden' })
  assert.ok(Math.abs(await chargeWidth() - originalCharge) < 0.01)
  await loc('.install-button').click()
  await text('保存并打包').waitFor()
  await capture('install-zh')
  await close()
  assert.equal(submitted, 0)
  starterMode = false
  await page.goto('https://studio.test/design')
  await click('Create new design')
  await loc('[data-method="template"]').waitFor()
  assert.equal(await loc('[data-method]').count(), 4)
  await capture('creation')
  await page.setViewportSize({ width: 390, height: 844 })
  await capture('creation-mobile')
  await page.setViewportSize({ width: 1500, height: 940 })
  await loc('[data-method="import"]').click()
  assert.ok(await loc('input[accept=".wrt"]').count())
  await loc('.back').click()
  await loc('[data-method="blank"]').click()
  await loc('#new-project-name').fill('Copy')
  await loc('.back').click()
  await loc('[data-method="template"]').click()
  await loc('.template-grid button').click()
  await click('Create copy')
  await page.waitForURL('**/design?id=copy')
  await loc('.layer-row').filter({ hasText: /time/i }).first().waitFor()
  assert.equal(copied, 1)
  await page.goto('https://studio.test/design?id=test123')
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
  await capture('editor-compact')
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
  const newName = 'Regression renamed'
  const nameInput = loc('.document-name input')
  await nameInput.fill(newName)
  await loc('.save-button').click()
  await loc('.preview-image-confirm .el-message-box__headerbtn').click()
  await loc('.save-button:enabled').waitFor()
  assert.equal(saves, 0, 'Closing the cover prompt must cancel the save')
  assert.equal(await nameInput.inputValue(), newName)
  await capture('rename-cancelled')
  await click('Save')
  await text('Saving to cloud…').waitFor()
  await text('Keep existing preview image').click()
  await text('Cloud save failed · retry Save').waitFor()
  await loc('.el-loading-mask:visible').waitFor({ state: 'hidden' })
  assert.equal(await nameInput.inputValue(), newName)
  await capture('rename-retry')
  await page.keyboard.press('Control+s')
  await text('Keep existing preview image').click()

  await text('Saved to cloud').waitFor()
  assert.equal(page.url(), 'https://studio.test/design?id=test123')
  assert.equal(saves, 3)
  assert.ok(updates.every((u) => !u.coverImage))
  await loc('.el-loading-mask:visible').waitFor({ state: 'hidden' })
  await loc('.save-button:enabled').waitFor()
  await capture('rename-saved')
  assert.equal(updates.at(-1).name, newName)
  assert.deepEqual(updates.filter(u => Object.hasOwn(u, 'description')).map(u => u.description), [],
    'Saving the canvas and a new name must not overwrite existing listing copy')
  assert.ok(updates.some((u) => u.configJson?.elements?.some((e) => e.id === 'box1' && e.left === 210)))
  await text('X 210 · Y 180').waitFor()
  await loc('.install-button').click()
  await loc('.el-dialog:visible [data-onboarding="build"]').click()
  await click('Continue editing')
  await loc('.install-button').filter({ hasText: 'Download PRG' }).waitFor({ timeout: 10000 })
  await loc('.install-button').click()
  await loc('.install .actions').waitFor()
  assert.equal(submitted, 1)
  await capture('install')
  await click('Save to GARMIN/APPS…')
  await page.waitForFunction(() => window.mockUsbDone)
  assert.equal(await page.evaluate(() => window.mockUsbWrite), 'abc')
  await loc('.install [data-onboarding="download"]').click()
  await text('I see it on my watch').waitFor()
  await close()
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
  await loc('[data-insert="rectangle"]').click()
  await page.waitForFunction(() => window.__wristoCanvas.getObjects().filter(o => o.eleType === 'rectangle').length >= 2)
  await page.goto('https://studio.test/design?id=clock')
  await loc('.layer-row').filter({ hasText: /time/i }).first().click({ position: { x: 40, y: 20 } })
  await text('X 220 · Y 220').waitFor()
  await click('Live preview')
  await loc('#preview-hr').fill('168')
  await loc('#preview-hr').press('Enter')
  await loc('.metric.pinned').waitFor()
  await page.waitForFunction(() => window.__wristoCanvas?.getObjects().some(o => o.id === 'hr1' && o.visible && String(o.text) === '168'))
  await loc('.mode-control').getByText('Static').click()
  const shownTime = await loc('.font-picker .preview-text').first().innerText()
  assert.match(shownTime.trim(), /^\d{2}:\d{2}$/)
  await loc('.font-picker .font-preview').first().click()
  await loc('.font-panel .preview-text').first().waitFor()
  assert.equal((await loc('.font-panel .preview-text').first().innerText()).trim(), shownTime.trim())
  assert.equal(await page.evaluate(() => window.__wristoCanvas.getObjects().find(o => o.id === 'clock1' && o.visible)?.text), shownTime.trim())
  await capture('fonts-and-preview')
  await loc('.metric-footer button').click()
  await loc('.font-panel').waitFor({ state: 'hidden' })
  await loc('.scenario').selectOption('missing-data')
  await page.waitForFunction(() => window.__wristoCanvas.getObjects().find(o => o.id === 'hr1')?.text === '--')
  await loc('.metric-footer button').click()
  await page.waitForFunction(() => Number(window.__wristoCanvas.getObjects().find(o => o.id === 'hr1')?.text) > 0)
  await loc('.time-simulator-panel .close').click()
  await loc('.time-simulator-panel').waitFor({ state: 'hidden' })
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
  if (process.env.STUDIO_SCREENSHOTS) {
    await browser.contexts()[0]?.pages()[0]?.screenshot({ path: resolve(process.env.STUDIO_SCREENSHOTS, 'failed.png') }).catch(() => {})
  }
  console.log((await browser.contexts()[0].pages()[0].locator('body').innerText()).slice(-850))
  throw e
} finally {
  await browser.close()
}
