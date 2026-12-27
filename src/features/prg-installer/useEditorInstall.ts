import { computed, onScopeDispose, ref, shallowRef, watch } from 'vue'
import { designApi } from '@/api/wristo/design'
import { designUnlocksApi } from '@/api/wristo/designUnlocks'
import { isLocalProject } from '@/auth/guestProject'
import { useStudioMembershipGate } from '@/composables/useStudioMembershipGate'
import { getDesignSaveVersion } from '@/engine/services/designSaveVersion'
import { downloadedOnboardingPrg, observeOnboardingDesign, readyOnboardingPrg, submittedOnboardingBuild } from '@/features/onboarding/progress'
import { useI18n } from '@/i18n'
import { useHistoryStore } from '@/stores/historyStore'
import { useMessageStore } from '@/stores/message'
import { useUserStore } from '@/stores/user'
import type { Design } from '@/types/api/design'
import { downloadPackageFile } from '@/utils/packageDownload'
import { installBuildState, matchingRelease, prgRevision, savePrgToFolder, type BuildState, type InstallBaseline } from './editorInstall'

export type InstallPhase = BuildState | 'device' | 'checking' | 'saving' | 'submitting' | 'locked' | 'error' | 'transfer' | 'writing' | 'saved'
export function useEditorInstall(props: { modelValue: boolean; designUid: string; save: () => Promise<boolean> }) {
  const user = useUserStore()
  const history = useHistoryStore()
  const gate = useStudioMembershipGate()
  const messages = useMessageStore()
  const { t } = useI18n()
  const device = computed(() => user.editorDevice?.deviceId || '')
  const phase = ref<InstallPhase>('device')
  const design = shallowRef<Design>()
  const release = computed(() => design.value && matchingRelease(design.value, device.value))
  const task = computed(() => design.value?.product?.prgPackagingLog?.deviceId === device.value ? design.value.product.prgPackagingLog : undefined)
  const error = ref('')
  const busy = computed(() => ['saving', 'submitting', 'writing'].includes(phase.value))
  const dirty = ref(false)
  let generation = 0
  let timer: ReturnType<typeof setTimeout> | undefined
  let baseline: InstallBaseline | undefined
  let startedAt = 0
  let failures = 0
  let authorized = false
  function invalidate() {
    clearTimeout(timer)
    generation++
  }
  function fail(reason: string) {
    phase.value = 'error'
    error.value = reason
  }
  const changed = () => history.hasUnsavedChanges() || getDesignSaveVersion(props.designUid) === undefined
  async function load(current: number) {
    const result = await designApi.getDesignByUid(props.designUid, { device: device.value, populate: 'user,product,release,package_log' })
    if (current !== generation) return
    const item = result.data
    if (result.code !== 0 || !item || item.designUid !== props.designUid) throw new Error(t('project.loadDesignFailed'))
    if (!user.isAdminUser && (user.userInfo?.id == null || String(item.user?.id) !== String(user.userInfo.id))) {
      fail(t('auth.forbidden'))
      return
    }
    const version = getDesignSaveVersion(props.designUid)
    if (version !== undefined && item.version !== version) {
      fail(t('install.version'))
      return
    }
    if (!authorized && user.isStudioConsumer) {
      const access = await designUnlocksApi.status(props.designUid)
      if (current !== generation) return
      if (access.code !== 0 || !access.data) throw new Error(t('project.loadDesignFailed'))
      if (!access.data.canInstall) { phase.value = 'locked'; return }
      authorized = true
    }
    design.value = item
    observeOnboardingDesign(item, device.value)
    return item
  }

  function schedule(current: number) {
    if (!startedAt) startedAt = Date.now()
    if (Date.now() - startedAt > 20 * 60_000) {
      fail(t('install.timeout'))
      return
    }
    clearTimeout(timer)
    timer = setTimeout(() => void check(current), 4000)
  }

  function setBuildState(next: BuildState) {
    dirty.value = changed()
    phase.value = dirty.value && (next === 'ready' || next === 'cooldown') ? 'confirm' : next
    if (phase.value === 'ready' && release.value) {
      readyOnboardingPrg(props.designUid, device.value, release.value.id, task.value?.id)
    }
  }

  async function check(current: number) {
    if (current !== generation) return
    try {
      const item = await load(current)
      if (!item || current !== generation) return
      failures = 0
      const next = installBuildState(item, device.value, baseline)
      if (next === 'waiting') {
        phase.value = 'waiting'
        schedule(current)
        return
      }
      baseline = undefined
      const background = !props.modelValue && phase.value === 'waiting'
      setBuildState(next)
      if (background && next === 'ready' && !dirty.value) messages.success(t('install.ready'))
      if (background && next === 'failed') messages.error(t('install.failed'))
    } catch {
      if (current !== generation) return
      if (phase.value === 'waiting' && ++failures < 3) schedule(current)
      else fail(t('install.checkFailed'))
    }
  }
  function refresh() {
    if (busy.value) return
    invalidate()
    error.value = ''
    failures = 0
    startedAt = 0
    authorized = false
    design.value = undefined
    if (!device.value) { phase.value = 'device'; return }
    dirty.value = changed()
    if (isLocalProject(props.designUid)) { phase.value = 'confirm'; return }
    phase.value = 'checking'
    void check(generation)
  }
  async function build() {
    if (!device.value || !['confirm', 'failed', 'cancelled'].includes(phase.value)) return
    if (!user.isStudioConsumer && !gate.requireExport()) return
    if (user.isStudioConsumer && !authorized && !isLocalProject(props.designUid)) return
    const current = generation
    error.value = ''
    try {
      if (changed()) {
        phase.value = 'saving'
        const saved = await props.save()
        if (current !== generation) return
        if (!saved) { phase.value = 'confirm'; error.value = t('install.notSaved'); return }
      }
      phase.value = 'submitting'
      const item = await load(current)
      if (!item || current !== generation) return
      if (changed()) { phase.value = 'confirm'; dirty.value = true; return }
      const state = installBuildState(item, device.value)
      if (state === 'waiting') { phase.value = state; schedule(current); return }
      if (state === 'ready' || state === 'cooldown') { setBuildState(state); return }
      const previous = { taskId: task.value?.id, revision: prgRevision(release.value) }
      const result = await designApi.submitPrgPackageTask(props.designUid, device.value)
      if (current !== generation) return
      if (result.code !== 0 || !result.data) { fail(result.msg || t('project.prgBuildFailed')); return }
      baseline = previous
      submittedOnboardingBuild(props.designUid, device.value)
      phase.value = 'waiting'
      startedAt = Date.now()
      await check(current)
    } catch (cause) {
      if (current === generation) fail(cause instanceof Error ? cause.message : t('project.prgBuildFailed'))
    }
  }

  async function download(direct: boolean) {
    const file = release.value
    const item = design.value
    if (!item || !file || !['ready', 'transfer', 'saved'].includes(phase.value)) return
    if (changed() || getDesignSaveVersion(props.designUid) !== item.version) { refresh(); return }
    const current = generation
    const before = phase.value
    error.value = ''
    phase.value = 'writing'
    try {
      if (direct) {
        const done = await savePrgToFolder(file, () => current === generation && getDesignSaveVersion(props.designUid) === item.version && !changed())
        if (current !== generation) return
        if (!done) { fail(t('install.version')); return }
      } else {
        await downloadPackageFile(file.prgUrl, item.name, 'prg', item.product.id)
        if (current !== generation) return
      }
      downloadedOnboardingPrg(item.designUid, file.id)
      phase.value = direct ? 'saved' : 'transfer'
    } catch (cause) {
      if (current !== generation) return
      phase.value = before
      if ((cause as Error)?.name !== 'AbortError') error.value = t('install.downloadFailed')
    }
  }

  watch([() => props.designUid, device, () => user.userInfo?.id], () => {
    invalidate()
    baseline = undefined
    design.value = undefined
    phase.value = 'device'
    if (props.modelValue) refresh()
  }, { flush: 'sync' })
  watch(() => props.modelValue, open => {
    if (phase.value === 'waiting') return
    if (open) refresh()
    else invalidate()
  }, { immediate: true })
  onScopeDispose(invalidate)
  return { phase, dirty, error, busy, device, task, release, build, refresh, download }
}
