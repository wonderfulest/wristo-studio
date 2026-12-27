<template>
  <el-dialog :model-value="modelValue" :title="t('install.title')" width="min(560px, 94vw)" class="install-watch-dialog" append-to-body destroy-on-close
    :show-close="!busy" :close-on-click-modal="!busy" :close-on-press-escape="!busy" @update:model-value="setVisible">
    <div class="install">
      <ol class="stages">
        <li v-for="(key, index) in ['device', 'build', 'download', 'transfer']" :key="key"
          :class="{ done: index < step }" :aria-current="step === index ? 'step' : undefined">
          <span>{{ index < step ? '✓' : index + 1 }}</span>{{ t('install.step.' + key) }}
        </li>
      </ol>
      <div class="target">
        <div><strong>{{ user.editorDevice?.displayName || device || t('project.selectDeviceFirst') }}</strong>
          <small v-if="device">{{ device }} · {{ name }}</small>
        </div>
        <el-button :disabled="busy" @click="emit('select-device')">{{ t('device.selectDevice') }}</el-button>
      </div>
      <div aria-live="polite" role="status">
        <p v-if="phase === 'waiting'">
          {{ task?.packagingStatus === 'cancel_requested' ? t('card.buildPrgDisabledCancelling') : task?.rank ? t('install.queue', { rank: task.rank }) : t('install.waiting') }}
          <span v-if="timing"> · {{ timing }}</span>
        </p>
        <p v-else-if="phase === 'confirm'">{{ dirty ? t('install.saveHint') : t('install.confirm') }}</p>
        <p v-else-if="phase === 'cooldown'">{{ t('card.buildPrgDisabledCooldown') }}</p>
        <p v-else-if="phase !== 'device' && phase !== 'error'">{{ t('install.' + phase) }}</p>
        <el-progress v-if="busy || phase === 'waiting' || phase === 'checking'" :percentage="100" :indeterminate="true" :show-text="false" :stroke-width="4" />
      </div>
      <p v-if="error" role="alert">{{ error }}</p>
      <RouterLink v-if="phase === 'failed' && task && shouldShowBuildLog(task)" :to="{ name: 'PackagingBuildLog', params: { id: task.id } }" target="_blank" rel="noopener">{{ t('editDesign.viewBuildLog') }} ↗</RouterLink>
      <template v-if="release && ['ready', 'transfer', 'saved'].includes(phase)">
        <div class="actions">
          <el-button type="primary" data-onboarding="download" @click="download(false)">{{ t('install.download') }}</el-button>
          <el-button v-if="canSavePrg(release)" @click="download(true)">{{ t('install.direct') }}</el-button>
        </div>
        <div class="instructions">
          <strong>{{ t('install.usb') }}</strong>
          <ol>
            <li>{{ t('prgInstallerGuide.manualStep1') }}</li>
            <li>{{ t('prgInstallerGuide.manualStep2') }}</li>
            <li>{{ t('prgInstallerGuide.manualStep3') }}</li>
          </ol>
          <p>{{ t('install.mtp') }}</p>
        </div>
      </template>
    </div>
    <template #footer>
      <div class="footer">
        <RouterLink :to="{ name: 'PrgInstallerGuide' }" target="_blank" rel="noopener">{{ t('project.prgInstallerGuideAction') }} ↗</RouterLink>
        <el-button v-if="phase === 'waiting'" @click="setVisible(false)">{{ t('install.background') }}</el-button>
        <el-button v-else-if="['error', 'cooldown'].includes(phase)" type="primary" @click="refresh">{{ t('common.refresh') }}</el-button>
        <el-button v-else-if="phase === 'locked'" type="primary" @click="router.push('/design-unlocks/' + encodeURIComponent(designUid))">{{ t('install.unlock') }}</el-button>
        <el-button v-else-if="['confirm', 'failed', 'cancelled'].includes(phase)" type="primary" data-onboarding="build" @click="build">{{ dirty ? t('install.saveBuild') : t('card.buildPrg') }}</el-button>
        <el-button v-else-if="['transfer', 'saved'].includes(phase)" type="primary" @click="finish">{{ t('install.done') }}</el-button>
      </div>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import { computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import { useI18n } from '@/i18n'
import { useUserStore } from '@/stores/user'
import { completeOnboarding, isGuidedDesign } from '@/features/onboarding/progress'
import { packagingTimeText } from '@/views/designs/packagingTime'
import { shouldShowBuildLog } from '@/views/designs/designCardActions'
import { canSavePrg } from './editorInstall'
import { useEditorInstall, type InstallPhase } from './useEditorInstall'

const props = defineProps<{ modelValue: boolean; designUid: string; name: string; save: () => Promise<boolean> }>()
const emit = defineEmits<{ 'update:modelValue': [value: boolean]; 'select-device': []; phase: [value: InstallPhase] }>()
const { t } = useI18n()
const user = useUserStore()
const router = useRouter()
const { phase, dirty, error, busy, device, task, release, build, refresh, download } = useEditorInstall(props)
const timing = computed(() => packagingTimeText(task.value, Date.now(), t))
const step = computed(() => {
  if (['transfer', 'saved'].includes(phase.value)) return 3
  if (['ready', 'writing'].includes(phase.value)) return 2
  return device.value && !['checking', 'locked'].includes(phase.value) ? 1 : 0
})
watch(phase, value => emit('phase', value), { immediate: true })
function setVisible(value: boolean) {
  if (!busy.value) emit('update:modelValue', value)
}
function finish() {
  if (isGuidedDesign(props.designUid)) completeOnboarding()
  setVisible(false)
}
</script>

<style scoped>
.install { display: grid; gap: 16px; line-height: 1.55; color: var(--studio-text); }
.stages, .target, .actions, .footer { display: flex; align-items: center; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.stages { list-style: none; margin: 0; padding: 0; font-size: 12px; color: var(--studio-text-muted); }
.stages li { display: flex; align-items: center; gap: 6px; }
.stages span { display: grid; place-items: center; width: 22px; height: 22px; border-radius: 50%; background: var(--studio-surface-soft); }
.stages [aria-current], .stages .done, a { color: var(--studio-primary); font-weight: 600; }
.stages [aria-current] span { background: var(--studio-primary); color: var(--studio-bg); }
.target, .instructions { padding: 14px; background: var(--studio-surface-soft); border-radius: 10px; }
.target div { min-width: 0; flex: 1 1 170px; overflow-wrap: anywhere; }
small { display: block; color: var(--studio-text-muted); }
p { margin: 0; overflow-wrap: anywhere; }
[role='alert'] { color: var(--el-color-danger); }
.el-progress { margin-top: 10px; }
.actions { justify-content: flex-start; }
.actions .el-button { margin: 0; }
.instructions, a { font-size: 13px; }
.instructions ol { padding-left: 18px; margin: 6px 0; }
.instructions p { color: var(--studio-text-muted); }
.footer { text-align: left; }
@media (max-width: 470px) { .stages { display: grid; grid-template-columns: 1fr 1fr; } }
</style>
