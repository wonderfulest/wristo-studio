// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import AppHeader from './AppHeader.vue'
import { onboarding, startOnboarding } from '@/features/onboarding/progress'
import { freshProgress } from '@/features/onboarding/model'

const mocks = vi.hoisted(() => ({
  base: { id: 'existing', canvas: {}, designLoading: false, watchFaceName: 'Test', inCanvasWorkarea: true, setWatchFaceName: vi.fn(), deactivateObject: vi.fn(), $reset: vi.fn() },
  history: { hasUnsavedChanges: vi.fn(), canUndo: () => false, canRedo: () => false, undo: vi.fn(), redo: vi.fn() },
  upload: vi.fn(), showBuild: vi.fn(), requireExport: vi.fn(), showError: vi.fn(),
}))
vi.mock('@/stores/baseStore', () => ({ useBaseStore: () => mocks.base }))
vi.mock('@/stores/exportStore', () => ({ useExportStore: () => ({ uploadApp: mocks.upload }) }))
vi.mock('@/stores/historyStore', () => ({ useHistoryStore: () => mocks.history }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ editorDevice: { deviceId: 'venu3' } }) }))
vi.mock('@/composables/useStudioMembershipGate', () => ({ useStudioMembershipGate: () => ({ requireExport: mocks.requireExport }) }))
vi.mock('@/utils/errorMessage', () => ({ showErrorOnce: mocks.showError }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('./AppMenu.vue', () => ({ default: { template: '<nav><slot name="file-actions" /><slot name="help-actions" /></nav>' } }))
vi.mock('@/components/common/DeviceDisplay.vue', () => ({ default: { template: '<button>Device</button>' } }))
vi.mock('@/components/ThemeSwitcher.vue', () => ({ default: { template: '<button>Theme</button>' } }))
vi.mock('@/components/LanguageSwitcher.vue', () => ({ default: { template: '<button>Language</button>' } }))
vi.mock('./UserMenu.vue', () => ({ default: { template: '<button>Account</button>' } }))
vi.mock('@/components/dialogs/SubmitDesignDialog.vue', () => ({ __esModule: true, default: { template: '<div />', methods: { show: mocks.showBuild } } }))
beforeEach(() => {
  vi.clearAllMocks()
  onboarding.progress = freshProgress()
  mocks.base.canvas = { getActiveObjects: () => [{ id: 'selected' }] }
  mocks.upload.mockResolvedValue(0)
  mocks.requireExport.mockReturnValue(true)
  mocks.history.hasUnsavedChanges.mockReturnValue(false)
})
async function setup() {
  const router = createRouter({ history: createMemoryHistory(), routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }] })
  await router.push('/design?id=existing')
  const wrapper = mount(AppHeader, { global: { plugins: [router], stubs: {
    ElMenuItem: { template: '<button><slot /></button>' }, ElDivider: true, ElDialog: true, ElButton: true,
  } } })
  await flushPromises()
  return { wrapper, router }
}
describe('Studio toolbar actions', () => {
  it('returns to designs after saving', async () => {
    const { wrapper, router } = await setup()
    await wrapper.get('.save-button').trigger('click')
    await flushPromises()
    expect(mocks.upload).toHaveBeenCalledOnce()
    expect(mocks.base.deactivateObject).not.toHaveBeenCalled()
    expect(router.currentRoute.value.fullPath).toBe('/designs')
    wrapper.unmount()
  })
  it('flushes relative selection coordinates and skips shortcuts inside a modal', async () => {
    mocks.base.canvas = { getActiveObjects: () => [{}, {}] }
    const { wrapper } = await setup()
    document.body.classList.add('el-popup-parent--hidden')
    window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', metaKey: true, cancelable: true }))
    document.body.classList.remove('el-popup-parent--hidden')
    expect(mocks.upload).not.toHaveBeenCalled()
    await wrapper.get('.save-button').trigger('click')
    expect(mocks.base.deactivateObject).toHaveBeenCalledOnce()
    expect(mocks.upload).toHaveBeenCalledOnce()
    wrapper.unmount()
  })
  it('advances the guide and returns to designs', async () => {
    startOnboarding('existing'); onboarding.progress.step = 'save'
    const { wrapper, router } = await setup()
    expect(wrapper.findAll('.studio-tools .save-button')).toHaveLength(1)
    expect(wrapper.find('.studio-tools .install-button').exists()).toBe(false)
    await wrapper.get('.save-button').trigger('click'); await flushPromises()
    expect(onboarding.progress.step).toBe('detail')
    expect(router.currentRoute.value.fullPath).toBe('/designs')
    wrapper.unmount()
  })
  it('keeps the editor open until save and exit succeeds', async () => {
    const { wrapper, router } = await setup()
    const exit = wrapper.get('[index="file/save-exit"]')
    mocks.upload.mockResolvedValueOnce(-1)
    await exit.trigger('click'); await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/design?id=existing')
    await exit.trigger('click'); await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/designs')
    wrapper.unmount()
  })
  it.each(['ctrlKey', 'metaKey'])('handles %s + S once and cleans up on exit', async key => {
    const { wrapper, router } = await setup()
    const save = () => window.dispatchEvent(new KeyboardEvent('keydown', { key: 's', [key]: true, cancelable: true }))
    expect(save()).toBe(false)
    save()
    await flushPromises()
    expect(mocks.upload).toHaveBeenCalledOnce()
    expect(router.currentRoute.value.fullPath).toBe('/designs')
    wrapper.unmount()
    expect(save()).toBe(true)
  })
  it('does not advance the guide after a failed save', async () => {
    startOnboarding('existing'); onboarding.progress.step = 'save'; mocks.upload.mockResolvedValue(-1)
    const { wrapper } = await setup()
    await wrapper.get('.save-button').trigger('click'); await flushPromises()
    expect(onboarding.progress.step).toBe('save')
    wrapper.unmount()
  })
  it('routes New Project to the project chooser', async () => {
    const { wrapper, router } = await setup()
    await wrapper.findAll('nav button').find(button => button.text() === 'nav.newProject')!.trigger('click')
    await flushPromises()
    expect(router.currentRoute.value.fullPath).toBe('/design')
    expect(mocks.base.$reset).not.toHaveBeenCalled()
    wrapper.unmount()
  })
})
