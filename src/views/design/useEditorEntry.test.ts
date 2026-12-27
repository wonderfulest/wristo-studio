import { effectScope, nextTick, reactive } from 'vue'
import { beforeEach, describe, expect, it, vi } from 'vitest'
import { useEditorEntry } from './useEditorEntry'
import { onboarding, startOnboarding } from '@/features/onboarding/progress'
import { freshProgress } from '@/features/onboarding/model'

const mocks = vi.hoisted(() => ({ copy: vi.fn(), createDesign: vi.fn(), updateDesign: vi.fn(), user: { canCreateDesign: true }, replace: vi.fn() }))
vi.mock('@/api/wristo/design', () => ({ designApi: { createDesignByCopy: mocks.copy, createDesign: mocks.createDesign, updateDesign: mocks.updateDesign } }))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))

beforeEach(() => {
  vi.clearAllMocks()
  onboarding.progress = freshProgress()
  mocks.user.canCreateDesign = true
  mocks.createDesign.mockResolvedValue({ code: 0, data: { designUid: 'created-design' } })
  mocks.replace.mockResolvedValue(undefined)
  mocks.updateDesign.mockResolvedValue({ code: 0 })
})
function setup(id = '', recovery: Record<string, any> = {}) {
  const scope = effectScope()
  const route = reactive({ query: { id }, path: '/design' })
  const load = vi.fn().mockResolvedValue(undefined)
  const flush = vi.fn().mockResolvedValue(undefined)
  const entry = scope.run(() => useEditorEntry({ route, replace: mocks.replace, load, flush, currentId: () => '', ...recovery }))!
  return { scope, route, load, flush, ...entry }
}
describe('direct Studio entry', () => {
  it('loads the supplied design without creating another project', async () => {
    const s = setup('existing-id')
    await s.open()
    expect(s.load).toHaveBeenCalledWith('existing-id')
    expect(mocks.createDesign).not.toHaveBeenCalled()
    s.scope.stop()
  })
  it('creates one blank project and replaces the URL before loading it', async () => {
    const s = setup()
    await Promise.all([s.open(), s.open()])
    expect(mocks.createDesign).toHaveBeenCalledTimes(1)
    expect(mocks.createDesign).toHaveBeenCalledWith({ name: expect.stringMatching(/^App[A-Za-z]{6}$/), description: '', originalType: 'original', publiclyVisible: true, allowRemix: false })
    expect(mocks.replace).toHaveBeenCalledWith({ path: '/design', query: { id: 'created-design' } })
    s.route.query.id = 'created-design'
    await nextTick()
    await vi.waitFor(() => expect(s.load).toHaveBeenCalledWith('created-design'))
    s.scope.stop()
  })
  it('keeps creation failures in the editor and allows retry', async () => {
    mocks.createDesign.mockRejectedValueOnce(new Error('Service unavailable'))
    const s = setup()
    await s.open()
    expect(s.error.value).toBe('Service unavailable')
    expect(mocks.replace).not.toHaveBeenCalled()
    await s.open()
    expect(mocks.replace).toHaveBeenCalledOnce()
    s.scope.stop()
  })
  it('respects membership limits without creating an empty cloud record', async () => {
    mocks.user.canCreateDesign = false
    const s = setup()
    await s.open()
    expect(s.error.value).toBe('')
    expect(mocks.replace).toHaveBeenCalledWith('/design-slots')
    expect(mocks.createDesign).not.toHaveBeenCalled()
    s.scope.stop()
  })
  it('does not navigate when creation finishes after leaving the editor', async () => {
    let finish!: (value: unknown) => void
    mocks.createDesign.mockImplementation(() => new Promise(resolve => { finish = resolve }))
    const s = setup()
    const pending = s.open()
    await vi.waitFor(() => expect(mocks.createDesign).toHaveBeenCalledOnce())
    s.scope.stop()
    finish({ code: 0, data: { designUid: 'created-design' } })
    await pending
    expect(mocks.replace).not.toHaveBeenCalled()
  })
})

describe('unsaved Studio entry', () => {
  it.each(['resume', 'new', 'dismiss'])('handles %s without implicit creation', async (choice) => {
    const draft = { designId: 'previous', name: 'My draft', savedAt: 10 }
    const choose = vi.fn().mockResolvedValue(choice)
    const s = setup('', { findUnsaved: () => draft, chooseUnsaved: choose })
    await s.open()
    expect(choose).toHaveBeenCalledWith(draft)
    expect(mocks.createDesign).toHaveBeenCalledTimes(choice === 'new' ? 1 : 0)
    expect(mocks.replace).toHaveBeenCalledWith(choice === 'dismiss' ? '/designs' : { path: '/design', query: { id: choice === 'resume' ? 'previous' : 'created-design' } })
    s.scope.stop()
  })
  it('can resume when project creation is disallowed', async () => {
    mocks.user.canCreateDesign = false
    const s = setup('', { findUnsaved: () => ({ designId: 'previous' }), chooseUnsaved: async () => 'resume' })
    await s.open()
    expect(mocks.replace).toHaveBeenCalledWith({ path: '/design', query: { id: 'previous' } })
    expect(s.error.value).toBe('')
    s.scope.stop()
  })
  it('bypasses the choice for an explicit design link', async () => {
    const findUnsaved = vi.fn()
    const s = setup('explicit', { findUnsaved })
    await s.open()
    expect(findUnsaved).not.toHaveBeenCalled()
    s.scope.stop()
  })
  it('does not create after leaving while the dialog is open', async () => {
    let choose!: (value: string) => void
    const s = setup('', { findUnsaved: () => ({ designId: 'previous' }), chooseUnsaved: () => new Promise(resolve => { choose = resolve }) })
    const pending = s.open()
    await vi.waitFor(() => expect(choose).toBeTypeOf('function'))
    s.scope.stop()
    choose('new')
    await pending
    expect(mocks.createDesign).not.toHaveBeenCalled()
  })
})

it('records new projects and flushes changes before looking for drafts', async () => {
  const onCreated = vi.fn()
  const findUnsaved = vi.fn()
  const s = setup('', { onCreated, findUnsaved })
  await s.open()
  expect(s.flush.mock.invocationCallOrder[0]).toBeLessThan(findUnsaved.mock.invocationCallOrder[0])
  expect(onCreated).toHaveBeenCalledWith('created-design', mocks.createDesign.mock.calls[0][0].name)
  s.scope.stop()
})
it('keeps the current design when closing the entry dialog', async () => {
  const s = setup('', { currentId: () => 'current', findUnsaved: () => ({ designId: 'current' }), chooseUnsaved: async () => 'dismiss' })
  await s.open()
  expect(mocks.replace).toHaveBeenCalledWith({ path: '/design', query: { id: 'current' } })
  expect(mocks.createDesign).not.toHaveBeenCalled()
  s.scope.stop()
})

it.each([{ code: 2004 }, { response: { data: { code: 2004 } } }])('redirects backend quota failures to membership upgrades', async failure => {
  mocks.createDesign.mockRejectedValueOnce(failure)
  const s = setup()
  await s.open()
  expect(mocks.replace).toHaveBeenCalledWith('/design-slots')
  expect(s.error.value).toBe('')
  s.scope.stop()
})
it('allows existing designs to load at the creation limit', async () => {
  mocks.user.canCreateDesign = false
  const s = setup('existing-id')
  await s.open()
  expect(s.load).toHaveBeenCalledWith('existing-id')
  expect(mocks.replace).not.toHaveBeenCalled()
  s.scope.stop()
})

it('creates a separate practice design without restoring or overwriting an existing draft', async () => {
  startOnboarding()
  const choose = vi.fn()
  const s = setup('', { findUnsaved: () => ({ designId: 'old-draft' }), chooseUnsaved: choose })
  await s.open()
  expect(choose).not.toHaveBeenCalled()
  expect(s.flush).toHaveBeenCalledOnce()
  expect(onboarding.progress.designId).toBe('created-design')
  expect(mocks.replace).toHaveBeenCalledWith({ path: '/design', query: { id: 'created-design' } })
  s.scope.stop()
})

it('waits for visibility choice and preserves an explicit private choice', async () => {
  let choose!: (value: { publiclyVisible: boolean; allowRemix: boolean }) => void
  const s = setup('', { chooseVisibility: () => new Promise<{ publiclyVisible: boolean; allowRemix: boolean }>(resolve => { choose = resolve }) })
  const opening = s.open()
  await vi.waitFor(() => expect(choose).toBeDefined())
  expect(mocks.createDesign).not.toHaveBeenCalled()
  choose({ publiclyVisible: false, allowRemix: true })
  await opening
  expect(mocks.createDesign).toHaveBeenCalledWith(expect.objectContaining({ publiclyVisible: false, allowRemix: true }))
  s.scope.stop()
})
it('does not create when the visibility prompt is cancelled', async () => {
  const s = setup('', { chooseVisibility: async () => null })
  await s.open()
  expect(mocks.createDesign).not.toHaveBeenCalled()
  expect(mocks.replace).toHaveBeenCalledWith('/designs')
  s.scope.stop()
})

const projectSettings = { name: '  My Watch  ', appLanguage: 'zhs' as const, publiclyVisible: false, allowRemix: true, useAi: true }
it('persists all project options and loads the project before starting AI', async () => {
  const initialized = vi.fn()
  const s = setup('', { chooseProject: async () => projectSettings, onInitialized: initialized })
  await s.open()
  expect(mocks.createDesign).toHaveBeenCalledWith({ name: 'My Watch', description: '', originalType: 'original', publiclyVisible: false, allowRemix: true })
  expect(mocks.updateDesign).toHaveBeenCalledWith({ uid: 'created-design', configJson: { localization: { appLanguage: 'zhs' } } })
  expect(s.load).toHaveBeenCalledWith('created-design')
  expect(initialized).toHaveBeenCalledWith(projectSettings)
  expect(s.load.mock.invocationCallOrder[0]).toBeLessThan(initialized.mock.invocationCallOrder[0])
  s.scope.stop()
})
it('does not create a project when unified creation is cancelled', async () => {
  const s = setup('', { chooseProject: async () => null })
  await s.open()
  expect(mocks.createDesign).not.toHaveBeenCalled()
  expect(mocks.updateDesign).not.toHaveBeenCalled()
  s.scope.stop()
})
it('retries initialization without creating another cloud project or losing selected options', async () => {
  mocks.updateDesign.mockResolvedValueOnce({ code: 1, msg: 'Save failed' })
  const chooseProject = vi.fn().mockResolvedValue(projectSettings)
  const initialized = vi.fn()
  const s = setup('', { chooseProject, onInitialized: initialized })
  await s.open()
  expect(s.error.value).toBe('Save failed')
  expect(initialized).not.toHaveBeenCalled()
  await s.open()
  expect(mocks.createDesign).toHaveBeenCalledOnce()
  expect(chooseProject).toHaveBeenCalledOnce()
  expect(initialized).toHaveBeenCalledOnce()
  s.scope.stop()
})

it('opens Apple templates without creating or loading a Garmin cloud design', async () => {
  const s = setup('', { chooseProject: async () => ({ platform: 'apple', name: 'Apple Test', appLanguage: 'eng', publiclyVisible: false, allowRemix: false, useAi: false }) })
  await s.open()
  expect(mocks.replace).toHaveBeenCalledWith({ path: '/apple-watch/templates', query: { name: 'Apple Test' } })
  expect(mocks.createDesign).not.toHaveBeenCalled(); expect(s.load).not.toHaveBeenCalled()
  s.scope.stop()
})

it('copies only the selected template, keeps its configuration and retries the copy initialization in place', async () => {
  mocks.copy.mockResolvedValue({ code: 0, data: { designUid: 'copy-id' } })
  mocks.updateDesign.mockResolvedValueOnce({ code: 1, msg: 'Rename failed' })
  const s = setup('', { chooseProject: async () => ({ ...projectSettings, useAi: false, templateUid: 'source' }) })
  await s.open()
  expect(s.error.value).toBe('Rename failed')
  await s.open()
  expect(mocks.copy).toHaveBeenCalledOnce()
  expect(mocks.copy).toHaveBeenCalledWith({ uid: 'source', publiclyVisible: false, allowRemix: true })
  expect(mocks.createDesign).not.toHaveBeenCalled()
  expect(mocks.updateDesign).toHaveBeenCalledWith({ uid: 'copy-id', name: 'My Watch' })
  expect(s.load).toHaveBeenCalledWith('copy-id')
  s.scope.stop()
})
