import { chromium } from 'playwright'
import { resolve } from 'node:path'

const root = resolve(process.env.PALETTE_DIST || 'dist-palette')
const origin = 'https://palette.invalid'
const resources = new Set(['cdn.wristo.io','img.wristo.cn'])
export async function render(job) {
  const browser = await chromium.launch({args:['--disable-accelerated-2d-canvas']})
  const timer = setTimeout(() => browser.close(), 45000)
  try {
    const page = await browser.newPage({serviceWorkers:'block'})
    let skipped = false
    let unknownElement = false
    page.on('console', message => {
      if (message.text().includes('Unknown element type:')) unknownElement = true
      if (/已跳过加载失败的元素|Unknown element type:|Failed to apply BMFont/.test(message.text())) skipped = true
      if (process.env.DEBUG_PALETTE) console.log(message.text().slice(0,180))
    })
    page.on('pageerror', error => { skipped = true; console.error(error.message) })
    await page.route('**/*', async route => {
      const url = new URL(route.request().url())
      const path = url.pathname
      if (route.request().method() !== 'GET') return route.abort()
      const bundledTick = route.request().resourceType() === 'image' &&
          /^\/assets\/analog\/dials\/ticks-(?:12|60)\/[\w-]+\.svg$/.test(path)
      if (url.origin === origin && (path === '/palette-worker/index.html' || /^\/assets\/[\w.-]+$/.test(path) || bundledTick)) {
        return route.fulfill({path:root+path})
      }
      if (url.origin === origin && /^\/wristo-api\/public\/fonts\/get-by-slug\/[\w.-]+$/.test(path)) {
        url.href = 'https://api.wristo.io/api'+path.slice('/wristo-api'.length)+'?populate=ttf'
      } else if (url.protocol !== 'https:' || url.port || !resources.has(url.hostname) ||
          !['image','font','fetch','xhr'].includes(route.request().resourceType())) return route.abort()
      try {
        const response = await route.fetch({url:url.href, maxRedirects:0, timeout:12000})
        if (response.status() >= 300 && response.status() < 400) return route.abort()
        return route.fulfill({response,headers:{'access-control-allow-origin':origin,'content-type':response.headers()['content-type'] || 'application/octet-stream'}})
      } catch { return route.abort() }
    })
    await page.goto(origin+'/palette-worker/index.html')
    const data = await page.evaluate(input => window.renderPalette(input), job)
    if (unknownElement) throw Object.assign(Error('Unsupported palette element'), {name:'UnsupportedElementError'})
    if (skipped) throw Error('Incomplete render')
    return data
  } finally {
    clearTimeout(timer)
    await browser.close()
  }
}
