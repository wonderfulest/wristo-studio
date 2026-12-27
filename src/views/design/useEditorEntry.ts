import { createdOnboardingDesign, onboarding, setOnboardingOwner } from '@/features/onboarding/progress'
import { onScopeDispose, ref, watch } from 'vue'
import { customAlphabet } from 'nanoid'
import type { LocationQuery, RouteLocationRaw } from 'vue-router'
import { designApi } from '@/api/wristo/design'
import type { UnsavedDesign } from '@/engine/services/unsavedDesigns'
import { BizErrorCode } from '@/config/errorCode'
import { useUserStore } from '@/stores/user'

export interface NewProjectOptions {
  platform?: 'garmin' | 'apple'
  templateUid?: string
  nativeWatchfaceId?: string
  importedTemplate?: string
  importedDesignId?: string
  name: string
  appLanguage: 'eng' | 'zhs'
  publiclyVisible: boolean
  allowRemix: boolean
  useAi: boolean
}

const randomNameSuffix = customAlphabet('ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz', 6)

export function useEditorEntry(options: {
  route: { path: string; query: LocationQuery }
  replace: (to: RouteLocationRaw) => Promise<unknown>
  load: (id: string) => Promise<unknown>
  flush: () => Promise<unknown>
  currentId: () => string
  findUnsaved?: () => UnsavedDesign | undefined
  chooseUnsaved?: (draft: UnsavedDesign) => Promise<'resume' | 'new' | 'dismiss'>
  chooseProject?: () => Promise<NewProjectOptions | null>
  onInitialized?: (settings: NewProjectOptions) => Promise<void>
  onCreationError?: () => void
  chooseVisibility?: () => Promise<{ publiclyVisible: boolean; allowRemix: boolean } | null>
  onCreated?: (id: string, name: string) => void
}) {
  const user = useUserStore()
  const creating = ref(false)
  const error = ref('')
  let retrySettings: NewProjectOptions | undefined
  let retryProject: { id: string; settings: NewProjectOptions } | undefined
  let active = true
  let generation = 0
  const routeId = () => {
    const raw = options.route.query.id || options.route.query.designId || options.route.query.from
    return String(Array.isArray(raw) ? raw[0] || '' : raw || '').trim()
  }
  const open = async () => {
    if (!active || options.route.path !== '/design') return
    const id = routeId()
    if (!id && creating.value) return
    if (id && id === options.currentId()) return
    const current = ++generation
    error.value = ''
    if (!id) creating.value = true
    try {
      await options.flush()
      if (!active || current !== generation) return
      if (id) {
        await options.load(id)
        return
      }
      const startingGuide = onboarding.progress.status === 'active' && onboarding.progress.step === 'create' && !onboarding.progress.designId
      const draft = startingGuide || retrySettings ? undefined : options.findUnsaved?.()
      if (draft && options.chooseUnsaved) {
        const choice = await options.chooseUnsaved(draft)
        if (!active || current !== generation || options.route.path !== '/design') return
        if (choice === 'dismiss') {
          const previousId = options.currentId()
          await options.replace(previousId ? { path: '/design', query: { id: previousId } } : '/designs')
          return
        }
        if (choice === 'resume') {
          await options.replace({ path: '/design', query: { id: draft.designId } })
          return
        }
      }
      if (!retryProject && !user.canCreateDesign) {
        if (user.isStudioConsumer) window.dispatchEvent(new Event('studio-design-limit-reached'))
        await options.replace(user.isStudioConsumer ? '/designs' : '/design-slots')
        return
      }
      const settings = retrySettings ?? (options.chooseProject ? await options.chooseProject() : undefined)
      if (settings === null) {
        if (active && current === generation) await options.replace('/designs')
        return
      }
      if (settings?.platform === 'apple') {
        await options.replace(settings.importedTemplate && settings.importedDesignId
          ? { path: `/apple-watch/${settings.importedTemplate}`, query: { new: settings.importedDesignId } }
          : settings.nativeWatchfaceId
          ? { path: '/apple-watch/imported', query: { native: settings.nativeWatchfaceId } }
          : { path: '/apple-watch/templates', query: { name: settings.name } })
        return
      }
      retrySettings = settings
      const sharing = settings ?? (options.chooseVisibility ? await options.chooseVisibility() : { publiclyVisible: true, allowRemix: false })
      if (!active || current !== generation || options.route.path !== '/design') return
      if (sharing === null) {
        await options.replace('/designs')
        return
      }
      const name = settings?.name.trim() || `App${randomNameSuffix()}`
      const response = retryProject
        ? { code: 0, data: { designUid: retryProject.id }, msg: '' }
        : settings?.templateUid
          ? await designApi.createDesignByCopy({ uid: settings.templateUid, publiclyVisible: sharing.publiclyVisible, allowRemix: sharing.allowRemix })
          : await designApi.createDesign({ name, description: '', originalType: 'original', publiclyVisible: sharing.publiclyVisible, allowRemix: sharing.allowRemix })
      if (response.code === BizErrorCode.STUDIO_CREATE_LIMIT_REACHED) throw response
      if (response.code !== 0 || !response.data?.designUid) throw new Error(response.msg || 'Unable to create a project. Please try again.')
      if (settings) {
        retryProject = { id: response.data.designUid, settings }
        if (!active || current !== generation) return
        // Sending a partial config to a copy would overwrite the template layers and localization.
        const initialized = await designApi.updateDesign(settings.templateUid
          ? { uid: response.data.designUid, name }
          : { uid: response.data.designUid, configJson: { localization: { appLanguage: settings.appLanguage } } })
        if (initialized.code !== 0) throw new Error(initialized.msg || 'Unable to initialize project.')
        if (!active || current !== generation) return
        await options.load(response.data.designUid)
        if (!active || current !== generation) return
      }
      setOnboardingOwner(String(user.userInfo?.id || ''))
      createdOnboardingDesign(response.data.designUid)
      options.onCreated?.(response.data.designUid, name)
      if (active && current === generation) {
        await options.replace({ path: '/design', query: { id: response.data.designUid } })
        retryProject = undefined
        retrySettings = undefined
        if (settings && active) await options.onInitialized?.(settings)
      }
    } catch (cause) {
      options.onCreationError?.()
      const failure = cause as { code?: number; response?: { data?: { code?: number } } } | null
      if ((failure?.code ?? failure?.response?.data?.code) === BizErrorCode.STUDIO_CREATE_LIMIT_REACHED) {
        if (active && current === generation) await options.replace(user.isStudioConsumer ? '/designs' : '/design-slots')
        return
      }
      if (active && current === generation) error.value = cause instanceof Error ? cause.message : 'Unable to open this project.'
    } finally {
      if (!id) creating.value = false
    }
  }
  watch(() => [routeId(), options.route.query.onboarding], () => { void open() })
  onScopeDispose(() => { active = false; generation += 1 })
  return { creating, error, open }
}
