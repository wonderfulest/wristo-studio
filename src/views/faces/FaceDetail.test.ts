// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { useI18n } from '@/i18n'
import { nextTick } from 'vue'
import FaceDetail from './FaceDetail.vue'
import { startProductSync, getProductSync } from '@/api/products'
vi.mock('@/api/products', () => ({ startProductSync: vi.fn(), getProductSync: vi.fn() }))
import { designApi } from '@/api/wristo/design'
vi.mock('@/api/wristo/design', () => ({ designApi: { getDesignByUid: vi.fn() } }))
import { loadShareRewardProfile, type ShareRewardProfile } from '@/api/wristo/shareRewards'
vi.mock('@/api/wristo/shareRewards', () => ({ loadShareRewardProfile: vi.fn() }))
import { remixFace, updateFaceSharing, wechatEarlyRelease } from './permissions'
import { getDesignSharing, updateDesignSharing } from '@/api/wristo/designSharing'
vi.mock('@/api/wristo/designSharing', () => ({ getDesignSharing: vi.fn(), updateDesignSharing: vi.fn() }))
vi.mock('@/i18n', async () => { const actual = await vi.importActual<typeof import('@/i18n')>('@/i18n'); const { ref } = await import('vue'); const locale = ref('en'); return { ...actual, useI18n: () => ({ locale, t: (key: string, params?: Record<string, string | number>) => key.startsWith('faceDetail.') ? actual.translate(key, locale.value as 'en' | 'zh', params) : key }) } })
const auth = vi.hoisted(() => ({ isStudioConsumer: true, isAdminUser: false, isMerchantUser: false, isAuthenticated: false, userInfo: { id: 7 } as { id: number; premium?: { active: boolean; lifetime: boolean; expiresAt: string | null } } | null }))
vi.mock('@/stores/theme', () => ({ useThemeStore: () => ({ currentTheme: 'light' }) }))
vi.mock('@/stores/user', () => ({ useUserStore: () => auth }))
vi.mock('./permissions', () => ({ updateFaceSharing: vi.fn(), remixFace: vi.fn(), wechatEarlyRelease: vi.fn() }))
import { loadFaceDetail, type FaceDetail as FaceDetailData } from './catalog'

vi.mock('@/views/designs/DesignManagement.vue', () => ({ default: { name: 'DesignManagement', props: ['designUid', 'informationTarget'], template: '<div data-testid="management"><a class="primary-button" :href="`/design?id=${designUid}`" @click.prevent="$router.push(`/design?id=${designUid}`)">Edit in Builder</a></div>' } }))
vi.mock('@/components/layout/GlobalHeader.vue', () => ({ default: { template: '<header>Public navigation</header>' } }))
vi.mock('./catalog', async () => ({ ...await vi.importActual<any>('./catalog'), loadFaceDetail: vi.fn() }))
const fixture = { appId: 123, ownerId: 7, publiclyVisible: false, allowRemix: false, name: 'Test face', designId: 'actual-design', price: 0, description: '<script>unsafe()</script>', devices: [], previewImageUrl: '/test.png' }
const wrappers: ReturnType<typeof mount>[] = []
beforeEach(() => { auth.isMerchantUser = false; vi.mocked(getProductSync).mockResolvedValue({ code: 0, msg: 'success', data: null });  (useI18n().locale as { value: string }).value = 'en'; auth.isStudioConsumer = true; auth.isAuthenticated = false; vi.mocked(loadShareRewardProfile).mockReset(); auth.isAdminUser = false; auth.userInfo = { id: 7 }; vi.mocked(getDesignSharing).mockReset().mockResolvedValue({ publiclyVisible: false, allowRemix: false }); vi.mocked(updateDesignSharing).mockReset(); vi.mocked(remixFace).mockReset(); vi.mocked(loadFaceDetail).mockReset().mockResolvedValue({ ...fixture }) })
afterEach(() => { wrappers.splice(0).forEach(wrapper => wrapper.unmount()) })
async function setup(path = '/faces/123') {
  const router = createRouter({ history: createMemoryHistory(), routes: [
    { path: '/faces/:appId', component: FaceDetail },
    { path: '/designs/:designUid', component: FaceDetail },
    { path: '/faces', component: { template: '<div>Gallery</div>' } },
    { path: '/design', component: { template: '<div>Editor</div>' } },
  ] })
  await router.push(path)
  const wrapper = mount(FaceDetail, { global: { plugins: [router], stubs: { Icon: true } } })
  wrappers.push(wrapper)
  await flushPromises()
  return { wrapper, router }
}
describe('watch face details', () => {
  beforeEach(() => { vi.mocked(wechatEarlyRelease).mockReset().mockResolvedValue(false) })
  it.each([null, { id: 8 }])('shows read-only build records to non-owners: %j', async user => {
    auth.userInfo = user
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, buildRecords: [
      { type: 'prg', releaseVersion: '3.1.10', status: 'complete', deviceId: 'venu3' },
      { type: 'iq', releaseVersion: '3.1.11', status: 'pending' },
    ] })
    const { wrapper } = await setup()
    const records = wrapper.get('.public-build-records')
    expect(records.text()).toContain('PRG')
    expect(records.text()).toContain('3.1.10')
    expect(records.text()).toContain('IQ')
    expect(records.text()).toContain('3.1.11')
    expect(records.find('button, a').exists()).toBe(false)
    expect(wrapper.find('[data-testid="management"]').exists()).toBe(false)
  })
  it('offers consumers lifetime membership through the public membership page', async () => {
    auth.userInfo = null
    const { wrapper } = await setup()
    const link = wrapper.get('.membership-promotion a')
    expect(link.attributes('href')).toBe('https://www.wristo.io/membership')
    expect(link.attributes('target')).toBe('_blank')
    expect(link.attributes('rel')).toBe('noopener noreferrer')
    expect(wrapper.get('.membership-promotion').text()).toContain('Unlock all watch faces forever')
  })

  it.each([true, false])('hides the promotion for active Premium members (lifetime: %s)', async (lifetime) => {
    auth.userInfo = { id: 7, premium: { active: true, lifetime, expiresAt: null } }
    const { wrapper } = await setup()
    expect(wrapper.find('.membership-promotion').exists()).toBe(false)
  })

  it('offers membership when Premium is inactive', async () => {
    auth.userInfo = { id: 7, premium: { active: false, lifetime: true, expiresAt: null } }
    const { wrapper } = await setup()
    expect(wrapper.find('.membership-promotion').exists()).toBe(true)
  })

  it('hides the consumer membership promotion for non-consumers', async () => {
    auth.isStudioConsumer = false
    const { wrapper } = await setup()
    expect(wrapper.find('.membership-promotion').exists()).toBe(false)
  })

  it('shows creation and update dates separately in the byline', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, createdAt: '2024-05-10', updatedAt: '2026-12-21' })
    const { wrapper } = await setup()
    expect(wrapper.get('.byline').text()).toMatch(/Created.*2024.*Updated.*2026/)
  })

  it('links the creator name to their public profile', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, user: { nickname: 'Maisie' } })
    const { wrapper } = await setup()
    expect(wrapper.get('a.creator').attributes('href')).toBe('/authors/7')
    expect(wrapper.get('a.creator').text()).toContain('Maisie')
  })

  it('opens the requested publishing section and follows section navigation', async () => {
    const { wrapper, router } = await setup('/faces/123?section=distribution')
    expect(wrapper.get('#detail-tab-distribution').attributes('aria-selected')).toBe('true')
    await wrapper.get('#detail-tab-overview').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.query.section).toBeUndefined()
    await router.push('/faces/123?section=distribution')
    await flushPromises()
    expect(wrapper.get('#detail-tab-distribution').attributes('aria-selected')).toBe('true')
    expect(loadFaceDetail).toHaveBeenCalledTimes(1)
    expect(wrapper.get('#detail-panel-overview').isVisible()).toBe(false)
    await router.push('/faces/123?section=listing')
    await flushPromises()
    expect(wrapper.get('#detail-tab-listing').attributes('aria-selected')).toBe('true')
    await router.push('/faces/123?section=invalid')
    await flushPromises()
    expect(wrapper.get('#detail-tab-overview').attributes('aria-selected')).toBe('true')
  })

  it('renders the saved design cover when the product has no published images', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, previewImageUrl: null, fallbackImageUrl: '/saved-design-cover.png' })
    const { wrapper } = await setup()
    expect(wrapper.get('.preview-stage > img').attributes('src')).toBe('/saved-design-cover.png')
    expect(wrapper.find('.preview-placeholder').exists()).toBe(false)
  })

  it('opens the Facebook preparation dialog instead of navigating away', async () => {
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    const { wrapper, router } = await setup()
    await wrapper.findAll('button[aria-haspopup="dialog"]').find(button => button.text() === 'Facebook')!.trigger('click'); await flushPromises()
    expect(HTMLDialogElement.prototype.showModal).toHaveBeenCalled()
    expect((wrapper.get('dialog textarea').element as HTMLTextAreaElement).value).toContain('Test face')
    expect(router.currentRoute.value.path).toBe('/faces/123')
    await wrapper.get('dialog .close').trigger('click')
    expect(wrapper.find('dialog').exists()).toBe(false)
  })
  it('shares the signed-in user code through caption, Facebook preview and copy link', async () => {
    auth.isAuthenticated = true
    vi.mocked(loadShareRewardProfile).mockResolvedValue({ code: 'abcdefgh12345678', enabled: true, creditsPerVisit: 1, minimumVisibleSeconds: 10, userDailyCredits: 20, earnedToday: 0 })
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    const { wrapper } = await setup()
    await wrapper.findAll('button[aria-haspopup="dialog"]').find(button => button.text() === 'Facebook')!.trigger('click'); await flushPromises()
    expect((wrapper.get('textarea').element as HTMLTextAreaElement).value).toContain('?ref=abcdefgh12345678&via=Facebook')
    const facebookShareHref = wrapper.get('.link-only').attributes('href')
    if (!facebookShareHref) throw new Error('Facebook share link is missing its href')
    expect(new URL(facebookShareHref).searchParams.get('u')).toContain('?ref=abcdefgh12345678&via=Facebook')
    await wrapper.get('dialog .close').trigger('click')
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue(undefined) } })
    await wrapper.get('.share-button:not([aria-haspopup])').trigger('click'); await flushPromises()
    expect(navigator.clipboard.writeText).toHaveBeenCalledWith(expect.stringContaining('?ref=abcdefgh12345678&via=copy'))
    expect(loadShareRewardProfile).toHaveBeenCalledTimes(1)
    Reflect.deleteProperty(navigator, 'clipboard')
  })
  it('does not silently share an untracked link when personal code loading fails', async () => {
    auth.isAuthenticated = true
    vi.mocked(loadShareRewardProfile).mockRejectedValue(new Error('Unavailable'))
    const { wrapper } = await setup()
    await wrapper.findAll('button[aria-haspopup="dialog"]').find(button => button.text() === 'X')!.trigger('click'); await flushPromises()
    expect(wrapper.find('dialog').exists()).toBe(false)
    expect(wrapper.get('.share-row [role="status"]').text()).toContain('Could not prepare your personal sharing link')
  })
  it.each(['dialog', 'copy', 'failure'])('ignores late sharing results after changing apps (%s)', async mode => {
    auth.isAuthenticated = true
    let finish!: () => void
    vi.mocked(loadShareRewardProfile).mockImplementationOnce(() => new Promise<ShareRewardProfile>((resolve, reject) => {
      finish = () => mode === 'failure' ? reject(new Error('offline')) : resolve({
        code: 'abcdefgh12345678', enabled: true, creditsPerVisit: 1, minimumVisibleSeconds: 10, userDailyCredits: 20, earnedToday: 0,
      })
    }))
    const writeText = vi.fn()
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    try {
      const { wrapper, router } = await setup()
      await wrapper.get(mode === 'copy' ? '.share-button:not([aria-haspopup])' : '.share-button[aria-haspopup]').trigger('click')
      expect(loadShareRewardProfile).toHaveBeenCalledTimes(1)
      vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, appId: 456, name: 'Second face' })
      await router.push('/faces/456')
      await flushPromises()
      finish()
      await flushPromises()
      expect(wrapper.get('h1').text()).toBe('Second face')
      expect(writeText).not.toHaveBeenCalled()
      expect(wrapper.find('dialog').exists()).toBe(false)
      expect(wrapper.get('.share-row [role="status"]').text()).toBe('')
      expect(wrapper.get('.share-button').attributes('disabled')).toBeUndefined()
    } finally { Reflect.deleteProperty(navigator, 'clipboard') }
  })
  it('lets an administrator edit another author’s app without remixing', async () => {
    auth.userInfo = { id: 8 }
    auth.isAdminUser = true
    const { wrapper, router } = await setup()
    expect(wrapper.find('[data-testid="management"]').exists()).toBe(true)
    expect(wrapper.find('input[type=file]').exists()).toBe(false)
    expect(wrapper.text()).toContain('Edit description')
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(3)
    expect(wechatEarlyRelease).toHaveBeenCalledWith(123, undefined)
    const early = wrapper.get('[role="switch"][id$="-early"]')
    vi.mocked(wechatEarlyRelease).mockResolvedValueOnce(true)
    await early.trigger('click')
    await flushPromises()
    expect(wechatEarlyRelease).toHaveBeenCalledWith(123, true)
    expect(early.attributes('aria-checked')).toBe('true')
    expect(updateDesignSharing).not.toHaveBeenCalled()
    expect(getDesignSharing).toHaveBeenCalledWith('actual-design')
    vi.mocked(updateDesignSharing).mockResolvedValueOnce({ publiclyVisible: false, allowRemix: true })
    await wrapper.findAll('[role="switch"]')[1].trigger('click'); await flushPromises()
    expect(updateDesignSharing).toHaveBeenCalledWith('actual-design', { allowRemix: true })
    expect(wrapper.findAll('[role="switch"]')[1].attributes('aria-checked')).toBe('true')
    await wrapper.get('a.primary-button').trigger('click'); await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/design?id=actual-design')
    expect(remixFace).not.toHaveBeenCalled()
  })
  it.each(['owner', 'administrator'])('lets the %s save both switches for an app without a design', async (role) => {
    auth.userInfo = { id: role === 'owner' ? 7 : 8 }
    auth.isAdminUser = role === 'administrator'
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, designId: null })
    const { wrapper } = await setup()
    expect(wrapper.find('[role="switch"][id$="-early"]').exists()).toBe(role === 'administrator')
    const switches = wrapper.findAll('[role="switch"]:not([id$="-early"])')
    expect(switches).toHaveLength(2)
    expect(getDesignSharing).not.toHaveBeenCalled()
    vi.mocked(updateFaceSharing).mockResolvedValueOnce({ publiclyVisible: true, allowRemix: false })
    await switches[0].trigger('click'); await flushPromises()
    expect(updateFaceSharing).toHaveBeenLastCalledWith(123, { publiclyVisible: true })
    vi.mocked(updateFaceSharing).mockResolvedValueOnce({ publiclyVisible: true, allowRemix: true })
    await switches[1].trigger('click'); await flushPromises()
    expect(updateFaceSharing).toHaveBeenLastCalledWith(123, { allowRemix: true })
    expect(switches.every(toggle => toggle.attributes('aria-checked') === 'true')).toBe(true)
    vi.mocked(updateFaceSharing).mockRejectedValueOnce(new Error('Denied'))
    await switches[0].trigger('click'); await flushPromises()
    expect(switches[0].attributes('aria-checked')).toBe('true')
    expect(wrapper.get('.sharing-error').text()).toContain('designSharing.saveFailed')
  })
  it.each([null, { id: 8 }])('hides sharing for non-owners of apps without a design: %s', async (user) => {
    auth.userInfo = user
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, designId: null })
    const { wrapper } = await setup()
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
  })
  it('does not allow a signed-in non-owner to edit', async () => {
    auth.userInfo = { id: 8 }
    const { wrapper } = await setup()
    expect(wrapper.find('.primary-actions .primary-button').exists()).toBe(false)
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.find('input[type=file]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Edit description')
  })
  it('shows independent author controls and only applies successful saves', async () => {
    const { wrapper } = await setup()
    const switches = wrapper.findAll('.app-heading [role="switch"]')
    expect(switches).toHaveLength(2)
    expect(switches.every(toggle => toggle.isVisible())).toBe(true)
    await wrapper.get('#detail-tab-distribution').trigger('click')
    expect(wrapper.findAll('[role="switch"]')).toHaveLength(2)
    expect(switches.every(toggle => toggle.isVisible())).toBe(true)
    vi.mocked(updateDesignSharing).mockResolvedValueOnce({ publiclyVisible: true, allowRemix: false })
    await switches[0].trigger('click'); await flushPromises()
    expect(updateDesignSharing).toHaveBeenCalledWith('actual-design', { publiclyVisible: true })
    expect(switches[0].attributes('aria-checked')).toBe('true')
    expect(switches[1].attributes('aria-checked')).toBe('false')
    vi.mocked(updateDesignSharing).mockRejectedValueOnce(new Error('Save failed'))
    await switches[1].trigger('click'); await flushPromises()
    expect(switches[1].attributes('aria-checked')).toBe('false')
    expect(wrapper.get('.sharing-error').text()).toContain('designSharing.saveFailed')
  })
  it('hides controls and editing from visitors when remix is disabled', async () => {
    auth.userInfo = null
    const { wrapper } = await setup()
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    expect(wrapper.find('.primary-actions .primary-button').exists()).toBe(false)
    expect(wrapper.find('input[type=file]').exists()).toBe(false)
    expect(wrapper.text()).not.toContain('Edit description')
  })
  it('creates a new design before opening the builder for a visitor', async () => {
    auth.userInfo = { id: 8 }
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, allowRemix: true })
    vi.mocked(remixFace).mockResolvedValue('copied-design')
    const { wrapper, router } = await setup()
    expect(wrapper.find('[role="switch"]').exists()).toBe(false)
    await wrapper.get('button.primary-button').trigger('click'); await flushPromises()
    expect(remixFace).toHaveBeenCalledWith('actual-design')
    expect(router.currentRoute.value.fullPath).toBe('/design?id=copied-design')
  })
  it('shows supported data fields and hides the card for an app without configuration', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, configJson: {
      dataOptions: { ':FIELD_TYPE_STEPS': { label: { eng: { long: 'Daily Steps' } } } },
    } })
    const { wrapper, router } = await setup()
    expect(wrapper.get('.supported-data-fields').text()).toContain('1 supported data fields')
    expect(wrapper.get('.data-field-list li').text()).toBe('Daily Steps')
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, appId: 456 })
    await router.push('/faces/456')
    await flushPromises()
    expect(wrapper.find('.supported-data-fields').exists()).toBe(false)
  })
  it('keeps the phone QR and universal link in sync across faces', async () => {
    const { wrapper, router } = await setup()
    const code = () => wrapper.get('.product-qr svg').html()
    const first = code()
    expect(wrapper.get('.product-qr a').attributes('href')).toBe('https://www.wristo.io/app/123')
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, appId: 247099 })
    await router.push('/faces/247099')
    await flushPromises()
    expect(wrapper.get('.product-qr a').attributes('href')).toBe('https://www.wristo.io/app/247099')
    expect(code()).not.toBe(first)
  })
  it('opens the actual design and renders untrusted descriptions as text', async () => {
    const { wrapper, router } = await setup()
    expect(wrapper.get('h1').text()).toBe('Test face')
    expect(wrapper.find('script').exists()).toBe(false)
    expect(wrapper.get('.description').text()).toBe(fixture.description)
    await wrapper.get('a.primary-button').trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/design?id=actual-design')
  })
  it('renders Markdown formatting while rejecting HTML and unsafe links', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, description: '## Heading\n\n**Bold**\n\n[unsafe](javascript:alert(1))\n\n<img src=x onerror=alert(1)>' })
    const { wrapper } = await setup()
    expect(wrapper.get('.description h2').text()).toBe('Heading')
    expect(wrapper.get('.description strong').text()).toBe('Bold')
    expect(wrapper.find('.description img').exists()).toBe(false)
    expect(wrapper.find('.description a[href^="javascript:"]').exists()).toBe(false)
  })
  it('does not offer an editor link when there is no design source', async () => {
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, designId: null })
    const { wrapper } = await setup()
    expect(wrapper.find('.primary-actions a.primary-button').exists()).toBe(false)
    expect(wrapper.text()).toContain('not available in the builder')
  })
  it('offers guided sharing for every platform and resets on navigation', async () => {
    HTMLDialogElement.prototype.showModal = vi.fn()
    HTMLDialogElement.prototype.close = vi.fn()
    const { wrapper, router } = await setup()
    const buttons = wrapper.findAll('.share-row button[aria-haspopup="dialog"]')
    expect(buttons.map(button => button.text())).toEqual(['X', 'Facebook', 'Reddit'])
    for (const button of buttons) {
      await button.trigger('click')
      expect(wrapper.get('dialog .eyebrow').text()).toBe(button.text())
      await wrapper.get('.close').trigger('click')
    }
    await buttons[0].trigger('click')
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, appId: 456, name: 'Second & face' })
    await router.push('/faces/456?tracking=private#preview')
    await flushPromises()
    expect(wrapper.find('dialog').exists()).toBe(false)
    await buttons[0].trigger('click')
    expect(wrapper.get('textarea').element.value).toContain('/faces/456')
  })
  it('copies the detail link and reports clipboard failure', async () => {
    const writeText = vi.fn().mockResolvedValue(undefined)
    Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText } })
    const { wrapper } = await setup()
    await wrapper.get('.share-button:not([aria-haspopup])').trigger('click')
    await flushPromises()
    expect(writeText).toHaveBeenCalledWith(new URL('/faces/123', window.location.origin).href)
    expect(wrapper.get('.share-row [role="status"]').text()).toBe('Link copied')
    writeText.mockRejectedValueOnce(new Error('Denied'))
    await wrapper.get('.share-button:not([aria-haspopup])').trigger('click')
    await flushPromises()
    expect(wrapper.get('.share-row [role="status"]').text()).toContain('Could not copy')
    Reflect.deleteProperty(navigator, 'clipboard')
  })
  it('keeps the page and editing controller mounted when a background refresh fails', async () => {
    const { wrapper } = await setup()
    await wrapper.get('#detail-tab-media').trigger('click')
    const article = wrapper.get('article').element
    const controller = wrapper.get('[data-testid="management"]').element
    vi.mocked(loadFaceDetail).mockRejectedValueOnce(new Error('Temporary network failure'))
    wrapper.findComponent({ name: 'DesignManagement' }).vm.$emit('updated')
    await flushPromises()
    expect(loadFaceDetail).toHaveBeenCalledTimes(2)
    expect(wrapper.get('article').element).toBe(article)
    expect(wrapper.get('[data-testid="management"]').element).toBe(controller)
    expect(wrapper.get('#detail-tab-media').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('h1').text()).toBe('Test face')
    vi.mocked(loadFaceDetail).mockResolvedValueOnce({ ...fixture, name: 'Updated face' })
    wrapper.findComponent({ name: 'DesignManagement' }).vm.$emit('updated')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Updated face')
    expect(wrapper.get('[data-testid="management"]').element).toBe(controller)
  })

  it('shows errors and retries', async () => {
    vi.mocked(loadFaceDetail).mockRejectedValueOnce(new Error('Offline'))
    const { wrapper } = await setup()
    expect(wrapper.get('[role="alert"]').text()).toContain('Offline')
    await wrapper.get('button').trigger('click')
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Test face')
  })
  it('ignores a stale response after changing apps', async () => {
    let finish!: (value: any) => void
    vi.mocked(loadFaceDetail).mockImplementationOnce(() => new Promise<FaceDetailData>(resolve => { finish = resolve }))
    const { wrapper, router } = await setup()
    vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, appId: 456, name: 'Second face', designId: 'second' })
    await router.push('/faces/456')
    await flushPromises()
    finish(fixture)
    await flushPromises()
    expect(wrapper.get('h1').text()).toBe('Second face')
    expect(wrapper.get('a.primary-button').attributes('href')).toBe('/design?id=second')
  })
})


describe('unpublished design details', () => {
  it('keeps a draft without an App ID manageable without public product controls', async () => {
    vi.mocked(designApi.getDesignByUid).mockResolvedValue({ code: 0, data: { designUid: 'draft', name: 'Draft', user: { id: 7 }, product: null } } as any)
    const { wrapper } = await setup('/designs/draft')
    expect(wrapper.get('h1').text()).toBe('Draft')
    expect(wrapper.find('[data-testid="management"]').exists()).toBe(true)
    expect(wrapper.find('.share-row').exists()).toBe(false)
    expect(wrapper.find('input[type=file]').exists()).toBe(false)
  })
  it('does not redirect to an old draft’s application after navigating away', async () => {
    let resolve!: (value: any) => void
    vi.mocked(designApi.getDesignByUid).mockReturnValue(new Promise(done => { resolve = done }))
    const { router, wrapper } = await setup('/designs/draft')
    await router.push('/faces/456'); await flushPromises()
    resolve({ code: 0, data: { designUid: 'draft', name: 'Old draft', user: { id: 7 }, product: { appId: 123 } } })
    await flushPromises()
    expect(router.currentRoute.value.path).toBe('/faces/456')
    expect(wrapper.get('h1').text()).toBe('Test face')
  })
})


describe('application information navigation', () => {
  it('groups information into tabs and preserves the mounted management controller', async () => {
    const { wrapper } = await setup()
    expect(wrapper.findAll('[role="tab"]').map(tab => tab.text())).toEqual(['Overview', 'Store listing', 'Media', 'Availability'])
    const controller = wrapper.get('[data-testid="management"]').element
    await wrapper.get('#detail-tab-media').trigger('click')
    expect(wrapper.get('#detail-tab-media').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('#detail-panel-overview').isVisible()).toBe(false)
    expect(wrapper.get('[data-testid="management"]').element).toBe(controller)
    await wrapper.get('#detail-tab-media').trigger('keydown', { key: 'ArrowRight' })
    expect(wrapper.get('#detail-tab-distribution').attributes('aria-selected')).toBe('true')
    expect(wrapper.get('[role="switch"]').isVisible()).toBe(true)
    await wrapper.get('#detail-tab-distribution').trigger('keydown', { key: 'Home' })
    expect(wrapper.get('#detail-tab-overview').attributes('aria-selected')).toBe('true')
  })
  it('does not expose management tabs to other users', async () => {
    auth.userInfo = { id: 99 }
    const { wrapper } = await setup()
    expect(wrapper.find('[role="tablist"]').exists()).toBe(false)
    expect(wrapper.get('.overview-content').isVisible()).toBe(true)
  })
})

 describe('application information editing permissions', () => {
  it.each(['owner', 'administrator'])('opens the information editor for the %s', async (role) => {
    auth.userInfo = { id: role === 'owner' ? 7 : 8 }
    auth.isAdminUser = role === 'administrator'
    const { wrapper } = await setup()
    await wrapper.get('.edit-app-information').trigger('click')
    expect(wrapper.get('#detail-tab-listing').attributes('aria-selected')).toBe('true')
    await wrapper.get('#detail-tab-overview').trigger('click')
    await wrapper.get('.description-header button').trigger('click')
    expect(wrapper.get('#detail-tab-listing').attributes('aria-selected')).toBe('true')
  })
  it.each([null, { id: 8 }])('hides information editing for a visitor %s', async (user) => {
    auth.userInfo = user
    const { wrapper } = await setup()
    expect(wrapper.find('.edit-app-information').exists()).toBe(false)
    expect(wrapper.find('.description-header button').exists()).toBe(false)
  })
})

it('updates detail labels immediately when switching language', async () => {
  const { wrapper } = await setup()
  expect(wrapper.text()).toContain('Overview')
  ;(useI18n().locale as { value: string }).value = 'zh'
  await nextTick()
  expect(wrapper.text()).toContain('概览')
  expect(wrapper.text()).toContain('编辑应用信息')
  expect(wrapper.text()).toContain('设备兼容性')
  expect(wrapper.text()).toContain('编辑描述')
  expect(wrapper.text()).not.toContain('Store listing')
})

it('switches description language immediately and preserves the mounted editor', async () => {
  vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, description: 'Default description', descriptions: { en: 'English description', zh: '中文描述' } })
  const { wrapper } = await setup()
  const controller = wrapper.get('[data-testid="management"]').element
  expect(wrapper.get('.description').text()).toBe('English description')
  ;(useI18n().locale as { value: string }).value = 'zh'
  await flushPromises()
  await new Promise(resolve => setTimeout(resolve, 250))
  expect(wrapper.get('.description').text()).toBe('中文描述')
  ;(useI18n().locale as { value: string }).value = 'en'
  await flushPromises()
  await new Promise(resolve => setTimeout(resolve, 250))
  expect(wrapper.get('.description').text()).toBe('English description')
  expect(wrapper.get('[data-testid="management"]').element).toBe(controller)
  expect(loadFaceDetail).toHaveBeenCalledTimes(1)
})

it.each<(Record<string, string> | null)>([null, {}, { zh: '  ' }])('falls back to the default description when translation is missing: %s', async (descriptions) => {
  ;(useI18n().locale as { value: string }).value = 'zh'
  vi.mocked(loadFaceDetail).mockResolvedValue({ ...fixture, description: 'Default description', descriptions })
  const { wrapper } = await setup()
  expect(wrapper.get('.description').text()).toBe('Default description')
})

describe('one-click synchronization access', () => {
  it('hides the action from ordinary owners', async () => {
    const { wrapper } = await setup()
    expect(wrapper.find('.face-sync').exists()).toBe(false)
  })
  it('allows administrators to synchronize the current app', async () => {
    auth.isAdminUser = true
    vi.mocked(startProductSync).mockResolvedValue({ code: 0, msg: 'success', data: { id: 'job', appId: 123, status: 'succeeded', steps: [], startedAt: 1 } })
    const { wrapper } = await setup()
    await wrapper.get('.sync-button').trigger('click')
    await flushPromises()
    expect(startProductSync).toHaveBeenCalledWith(123)
    expect(wrapper.get('.sync-button').attributes('disabled')).toBeUndefined()
  })
  it('allows merchant owners and hides the action for other merchants', async () => {
    auth.isMerchantUser = true
    const { wrapper } = await setup()
    expect(wrapper.find('.face-sync').exists()).toBe(true)
    auth.userInfo = { id: 99 }
    const other = await setup()
    expect(other.wrapper.find('.face-sync').exists()).toBe(false)
  })
})
