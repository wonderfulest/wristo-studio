<template>
  <header class="studio-header" aria-label="Studio toolbar">
    <div class="studio-leading">
      <button type="button" class="brand" :title="t('nav.workspace')" @click="showDesignsListConfirm">
        <img src="https://cdn.wristo.io/brands/wristo-logo/svg/wristo-mark.svg" alt="" />
        <span>WRISTO <strong>STUDIO</strong> · Garmin</span>
      </button>
      <AppMenu :disabled="!editorReady || busy">
        <template #file-actions>
          <el-menu-item index="file/new" :disabled="busy || !editorReady" @click="showDesignerConfirm">{{ t('nav.newProject') }}</el-menu-item>
          <el-menu-item index="file/workspace" @click="showDesignsListConfirm">{{ t('nav.workspace') }}</el-menu-item>
          <el-menu-item index="file/save" :disabled="busy || !editorReady" @click="saveDesign">{{ t('common.save') }} <span class="shortcut">{{ saveShortcut }}</span></el-menu-item>
          <el-menu-item index="file/save-exit" :disabled="busy || !editorReady" @click="confirmOpenDesignsList">{{ t('dialog.saveAndExit') }}</el-menu-item>
          <el-divider />
        </template>
        <template #help-actions>
          <el-menu-item index="help/installer" @click="openPrgInstallerGuide">{{ t('nav.prgInstaller') }}</el-menu-item>
        </template>
      </AppMenu>
    </div>
    <div class="studio-document">
      <div class="history-actions" :aria-label="`${t('canvas.undo')} / ${t('canvas.redo')}`">
        <button type="button" :disabled="!editorReady || !historyStore.canUndo()" :title="t('canvas.undo')" :aria-label="t('canvas.undo')" @click="historyStore.undo()"><Icon icon="material-symbols:undo-rounded" /></button>
        <button type="button" :disabled="!editorReady || !historyStore.canRedo()" :title="t('canvas.redo')" :aria-label="t('canvas.redo')" @click="historyStore.redo()"><Icon icon="material-symbols:redo-rounded" /></button>
      </div>
      <label data-onboarding="name" class="document-name">
        <input v-model="watchFaceName" :disabled="!editorReady" :aria-label="t('header.watchFaceName')" :placeholder="t('header.watchFaceName')" maxlength="50" />
        <Icon icon="material-symbols:edit-outline" />
      </label>
    </div>
    <div class="studio-tools">
      <DeviceDisplay ref="deviceDisplay" />
      <button type="button" data-onboarding="save" class="save-button" :disabled="busy || !editorReady" @click="saveDesign">{{ t('common.save') }}</button>
      <button type="button" class="install-button" data-onboarding="open-install" :disabled="busy || !editorReady" :title="t('install.title')" @click="openInstall">
        <svg aria-hidden="true" viewBox="0 0 24 24" width="17" height="17" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
          <rect x="5" y="5" width="14" height="14" rx="4"/><path d="m8 5 1-3h6l1 3M8 19l1 3h6l1-3M12 8v7m-3-3 3 3 3-3"/>
        </svg>
        <span>{{ t(installPhase === 'waiting' ? 'install.building' : installPhase === 'ready' ? 'install.download' : 'install.title') }}</span>
      </button>
      <div class="preferences"><ThemeSwitcher /><LanguageSwitcher /></div>
      <UserMenu />
    </div>
  </header>
  <InstallWatchDialog v-if="installMounted" v-model="installVisible" :design-uid="baseStore.id" :name="watchFaceName" :save="saveDesign"
    @select-device="deviceDisplay?.openSelector()" @phase="installPhase = $event" />
  <el-dialog v-model="designerDialogVisible" :title="t('dialog.confirm')" width="min(440px, 92vw)" append-to-body>
    <p>{{ t('studioMenu.newConfirm') }}</p>
    <template #footer>
      <el-button @click="designerDialogVisible = false">{{ t('common.cancel') }}</el-button>
      <el-button type="primary" @click="confirmNewDesign">{{ t('common.confirm') }}</el-button>
    </template>
  </el-dialog>
  <el-dialog v-model="designsListDialogVisible" :title="t('dialog.confirm')" width="min(480px, 92vw)" append-to-body>
    <p>{{ t('dialog.saveAndOpenWorkspace') }}</p>
    <template #footer>
      <div class="workspace-confirm-footer">
        <el-button type="danger" :disabled="busy" @click="discardAndOpenDesignsList">{{ t('dialog.discardAndExit') }}</el-button>
        <span>
          <el-button :disabled="busy" @click="designsListDialogVisible = false">{{ t('common.cancel') }}</el-button>
          <el-button type="primary" :loading="busy" @click="confirmOpenDesignsList">{{ t('dialog.saveAndExit') }}</el-button>
        </span>
      </div>
    </template>
  </el-dialog>
</template>

<script setup>
import { isGuidedDesign, savedOnboardingDesign } from '@/features/onboarding/progress'
import { computed, ref, onMounted, onBeforeUnmount, defineAsyncComponent } from 'vue'
import { Icon } from '@iconify/vue'
import { useRouter, useRoute } from 'vue-router'
import { useBaseStore } from '@/stores/baseStore'
import { useExportStore } from '@/stores/exportStore'
import { useHistoryStore } from '@/stores/historyStore'
import emitter from '@/utils/eventBus'
import { showErrorOnce } from '@/utils/errorMessage'
import { useI18n } from '@/i18n'
import AppMenu from './AppMenu.vue'
import DeviceDisplay from '@/components/common/DeviceDisplay.vue'
import ThemeSwitcher from '@/components/ThemeSwitcher.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import UserMenu from './UserMenu.vue'

const InstallWatchDialog = defineAsyncComponent(() => import('@/features/prg-installer/InstallWatchDialog.vue'))
const deviceDisplay = ref()
const installMounted = ref(false)
const installVisible = ref(false)
const installPhase = ref('')
const openInstall = () => {
  if (!editorReady.value || busy.value) return
  installMounted.value = true
  installVisible.value = true
}
const router = useRouter()
const route = useRoute()
const baseStore = useBaseStore()
const exportStore = useExportStore()
const historyStore = useHistoryStore()
const { t } = useI18n()
const designerDialogVisible = ref(false)
const designsListDialogVisible = ref(false)
const busy = ref(false)
const saveShortcut = /Mac|iPhone|iPad/.test(navigator.platform) ? '⌘ S' : 'Ctrl + S'
const editorReady = computed(() => Boolean(baseStore.id && baseStore.canvas && !baseStore.designLoading
  && baseStore.id === (route.query.id || route.query.designId || route.query.from)))
const watchFaceName = computed({
  get: () => baseStore.watchFaceName,
  set: (value) => baseStore.setWatchFaceName(value),
})
const showDesignerConfirm = () => {
  if (historyStore.hasUnsavedChanges()) designerDialogVisible.value = true
  else confirmNewDesign()
}
const confirmNewDesign = () => {
  designerDialogVisible.value = false
  // The editor flushes the current draft before loading the new project.
  router.push('/design')
}
const showDesignsListConfirm = () => {
  if (busy.value) return
  if (baseStore.inCanvasWorkarea && historyStore.hasUnsavedChanges()) designsListDialogVisible.value = true
  else router.push('/designs')
}
const discardAndOpenDesignsList = () => {
  designsListDialogVisible.value = false
  baseStore.$reset()
  router.push('/designs')
}
const confirmOpenDesignsList = async () => {
  if (await saveDesign()) {
    designsListDialogVisible.value = false
    await router.push('/designs')
  }
}
const saveDesign = async () => {
  if (busy.value || !editorReady.value) return false
  busy.value = true
  try {
    // Fabric stores multi-selection coordinates relative to the selection.
    // Single objects already have canvas coordinates and can stay selected.
    if (baseStore.canvas.getActiveObjects?.().length > 1) baseStore.deactivateObject()
    const saved = await exportStore.uploadApp() === 0
    if (saved && isGuidedDesign(String(baseStore.id))) savedOnboardingDesign(String(baseStore.id))
    return saved
  } catch (error) {
    showErrorOnce(error, t('project.failedToSave'))
    return false
  } finally {
    busy.value = false
  }
}
// Capture before the canvas shortcut manager suppresses browser shortcuts.
const onSaveShortcut = (event) => {
  if (!(event.metaKey || event.ctrlKey) || event.shiftKey || event.altKey || event.key.toLowerCase() !== 's') return
  if (!editorReady.value || event.defaultPrevented || event.isComposing) return
  event.preventDefault()
  if (event.repeat || busy.value || document.body.classList.contains('el-popup-parent--hidden')
    || event.target?.closest?.('[role="dialog"]')) return
  void saveDesign()
}
onMounted(() => {
  window.addEventListener('keydown', onSaveShortcut, true)
  emitter.on('open-editor-install', openInstall)
})
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onSaveShortcut, true)
  emitter.off('open-editor-install', openInstall)
})
const openPrgInstallerGuide = () => {
  window.open(router.resolve({ name: 'PrgInstallerGuide' }).href, '_blank', 'noopener')
}
</script>

<style scoped>
.studio-header { box-sizing: border-box; height: var(--studio-header-height, 56px); flex: 0 0 var(--studio-header-height, 56px); display: flex; align-items: center; gap: 20px; padding: 0 14px; background: var(--studio-surface-raised); color: var(--studio-text); border-bottom: 1px solid var(--studio-border); position: relative; z-index: var(--studio-z-app-header); }
.studio-leading, .studio-document, .studio-tools, .history-actions, .preferences { display: flex; align-items: center; }
.studio-leading { gap: 18px; flex-shrink: 0; }
.brand { display: flex; align-items: center; gap: 7px; padding: 0; border: 0; color: inherit; background: transparent; cursor: pointer; white-space: nowrap; font-size: 12px; letter-spacing: -0.3px; font-weight: 800; }
.brand img { width: 27px; height: 27px; }
.brand strong { color: var(--studio-primary); }
.studio-document { flex: 1 1 auto; justify-content: center; gap: 8px; min-width: 100px; }
.history-actions { gap: 4px; }
.history-actions button { width: 30px; height: 30px; display: grid; place-items: center; padding: 0; border: 1px solid var(--studio-border); background: transparent; color: var(--studio-text-muted); border-radius: 5px; cursor: pointer; }
.history-actions svg { width: 17px; height: 17px; }
.document-name { display: flex; align-items: center; justify-content: center; gap: 6px; flex: 0 1 320px; min-width: 70px; height: 34px; padding: 0 10px; border: 1px solid var(--studio-border); background: var(--studio-surface-soft); border-radius: 5px; }
.document-name input { width: 100%; min-width: 0; padding: 0; border: 0; outline: none; text-align: center; font: inherit; font-size: 12px; font-weight: 600; color: var(--studio-text); background: transparent; }
.document-name:focus-within { border-color: var(--studio-primary); }
.document-name svg { width: 13px; height: 13px; color: var(--studio-text-subtle); flex-shrink: 0; }
.studio-tools { gap: 8px; flex-shrink: 0; }
.install-button, .save-button { display: inline-flex; align-items: center; justify-content: center; gap: 6px; border-radius: 5px; padding: 0 12px; height: 34px; font: inherit; font-size: 12px; font-weight: 650; cursor: pointer; white-space: nowrap; }
.install-button { color: var(--studio-bg); background: var(--el-color-primary); border: 1px solid var(--el-color-primary); }
.install-button:hover:not(:disabled) { background: var(--el-color-primary-dark-2); }
.save-button { color: var(--studio-text); background: transparent; border: 1px solid var(--studio-border); }
button:disabled { opacity: 0.4; cursor: not-allowed; }
button:focus-visible { outline: 2px solid var(--studio-primary); outline-offset: 2px; }
.preferences { gap: 2px; }
.studio-tools :deep(.theme-button), .studio-tools :deep(.language-button) { width: 30px; min-height: 32px; height: 32px; padding: 0; justify-content: center; }
.studio-tools :deep(.theme-button span), .studio-tools :deep(.language-button span), .studio-tools :deep(.language-button .el-icon), .studio-tools :deep(.user-trigger-copy), .studio-tools :deep(.user-trigger-arrow) { display: none; }
.studio-tools :deep(.user-avatar-container) { padding: 0 2px; border: 0; background: transparent; }
.studio-tools :deep(.user-avatar) { width: 28px; height: 28px; }
.studio-tools :deep(.device-info) { min-height: 34px; height: 34px; padding: 3px 8px; border-radius: 5px; }
.studio-tools :deep(.device-avatar) { width: 20px; height: 20px; flex-basis: 20px; }
.studio-tools :deep(.device-name) { font-size: 12px; max-width: 130px; }
.shortcut { margin-left: auto; padding-left: 30px; color: var(--studio-text-subtle); font-size: 12px; }
.workspace-confirm-footer { display: flex; justify-content: space-between; gap: 12px; flex-wrap: wrap; }
@media (max-width: 1250px) { .studio-header { gap: 12px; padding: 0 10px; } .studio-leading { gap: 8px; } .brand span { display: none; } .studio-tools :deep(.device-name) { max-width: 100px; } }
@media (max-width: 1060px) { .install-button span { position: absolute; width: 1px; height: 1px; overflow: hidden; clip-path: inset(50%); } .install-button { padding: 0 8px; } }
@media (max-width: 1000px) { .studio-header { gap: 8px; } .history-actions, .preferences { display: none; } .studio-tools { gap: 5px; } .studio-tools :deep(.device-name) { display: none; } }
@media (max-width: 720px) { .studio-header { overflow-x: auto; } .studio-document { min-width: 110px; } }
</style>
