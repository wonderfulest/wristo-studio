<template>
  <el-dialog
    v-model="internalVisible"
    :title="t('project.newProject')"
    width="400px"
    :close-on-click-modal="false"
    :close-on-press-escape="!busy"
    :show-close="!busy"
    append-to-body
    :z-index="4000"
  >
    <div class="dialog-body">
      <FileDropZone v-if="userStore.isAdminUser && !inheritSource" :disabled="busy">
        <div class="field-label">{{ t('editor.importWrt') }}</div>
        <input ref="wrtInput" type="file" accept=".wrt" hidden :disabled="busy" @change="handleWrtSelected" />
        <div class="wrt-selection">
          <el-button :disabled="busy" @click="wrtInput?.click()">{{ t('editor.importWrt') }}</el-button>
          <el-button v-if="wrtFile" text :disabled="busy" @click="wrtFile = undefined">{{ t('common.cancel') }}</el-button>
        </div>
        <span v-if="wrtFile" class="wrt-file-name">{{ wrtFile.name }}</span>
      </FileDropZone>
      <div class="field-label">{{ t('project.projectName') }}</div>
      <el-input
        v-model="localName"
        :placeholder="t('project.enterProjectName')"
        maxlength="50"
        show-word-limit
      />

      <div class="field-label size-label">{{ t('project.appLanguage') }}</div>
      <el-radio-group v-model="appLanguage">
        <el-radio-button value="eng">English</el-radio-button>
        <el-radio-button value="zhs">中文</el-radio-button>
      </el-radio-group>

      <template v-if="!inheritSource && canSelectDesignSource">
        <div class="field-label size-label">{{ t('designSource.originalType') }}</div>
        <el-radio-group v-model="originalType">
          <el-radio value="original">{{ t('designSource.original') }}</el-radio>
          <el-radio value="non_original">{{ t('designSource.nonOriginal') }}</el-radio>
        </el-radio-group>
      </template>

      <template v-if="!inheritSource && canSelectDesignSource && originalType === 'non_original'">
        <div class="field-label size-label">{{ t('designSource.platform') }}</div>
        <el-select v-model="sourcePlatform" :placeholder="t('designSource.selectPlatform')" :teleported="false">
          <el-option v-for="option in DESIGN_SOURCE_PLATFORM_OPTIONS" :key="option.value" :label="option.label" :value="option.value" />
        </el-select>
        <template v-if="requiresDesignSourceId(sourcePlatform)">
          <div class="field-label size-label">{{ t('designSource.sourceId') }}</div>
          <el-input v-model="sourceId" :placeholder="t('designSource.enterSourceId')" />
        </template>
      </template>

      <div class="field-label size-label">{{ t('project.device') }}</div>
      <button
        class="device-size-card"
        type="button"
        @click="openDeviceSelector"
      >
        <span class="device-size-icon">
          <img
            v-if="selectedDeviceImage"
            class="device-size-image"
            :src="selectedDeviceImage"
            :alt="selectedDeviceName"
          />
          <Icon v-else icon="material-symbols:watch-outline-rounded" />
        </span>
        <span class="device-size-copy">
          <span class="device-size-name">{{ selectedDeviceName }}</span>
          <span class="device-size-resolution">{{ selectedDeviceResolution }}</span>
        </span>
        <span class="device-size-action">{{ t('project.changeDevice') }}</span>
      </button>
    </div>

    <DeviceSelector
      v-model="deviceSelectorVisible"
      :auto-open-when-missing="false"
      :z-index="5000"
      @device-selected="handleDeviceSelected"
    />

    <template #footer>
      <span class="dialog-footer">
        <el-button :disabled="busy" @click="handleCancel">{{ t('common.cancel') }}</el-button>
        <el-button type="primary" :loading="busy" @click="handleOk">{{ t('common.ok') }}</el-button>
      </span>
    </template>
  </el-dialog>
</template>

<script setup lang="ts">
import FileDropZone from '@/components/common/FileDropZone.vue'
import { computed, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
import DeviceSelector from '@/components/common/DeviceSelector.vue'
import { useUserStore } from '@/stores/user'
import { useDesignStore } from '@/stores/designStore'
import type { GarminDeviceVO } from '@/api/device'
import { Icon } from '@iconify/vue'
import type { AppLanguage } from '@/types/localization'
import { DESIGN_SOURCE_PLATFORM_OPTIONS, requiresDesignSourceId, type DesignOriginalType, type DesignSourcePlatform } from '@/domain/designSource'
import { ElMessage } from 'element-plus'

const { t } = useI18n()
const userStore = useUserStore()
const designStore = useDesignStore()

const props = defineProps<{
  modelValue: boolean
  initialName: string
  inheritSource?: boolean
  busy?: boolean
}>()

const emit = defineEmits<{
  (e: 'update:modelValue', value: boolean): void
  (e: 'confirm', value: { name: string; appLanguage: AppLanguage; originalType: DesignOriginalType; sourcePlatform?: DesignSourcePlatform; sourceId?: string; wrtFile?: File }): void
  (e: 'cancel'): void
}>()

const wrtInput = ref<HTMLInputElement>()
const wrtFile = ref<File>()
const handleWrtSelected = (event: Event) => {
  const input = event.target as HTMLInputElement
  const file = input.files?.[0]
  input.value = ''
  if (!file || props.busy) return
  if (!/\.wrt$/i.test(file.name)) {
    ElMessage.error(t('editor.wrtImport.invalid-file'))
    return
  }
  wrtFile.value = file
  const fileName = file.name
    .replace(/\.wrt$/i, '')
    .replace(/[^\p{L}\p{N} ]/gu, '')
    .replace(/ +/g, ' ')
    .trim()
  localName.value = Array.from(fileName).slice(0, 50).join('') || props.initialName
}

const internalVisible = ref(props.modelValue)
const localName = ref(props.initialName)
const appLanguage = ref<AppLanguage>('eng')
const originalType = ref<DesignOriginalType>('original')
const sourcePlatform = ref<DesignSourcePlatform | ''>('')
const sourceId = ref('')
const deviceSelectorVisible = ref(false)
const canSelectDesignSource = computed(() => userStore.isMerchantUser || userStore.isAdminUser)

const currentDevice = computed(() => userStore.editorDevice ?? null)

const selectedDeviceName = computed(() => {
  return currentDevice.value?.displayName || t('project.noDeviceSelected')
})

const selectedDeviceImage = computed(() => {
  return currentDevice.value?.imageUrl || currentDevice.value?.devicePng || ''
})

const selectedDeviceResolution = computed(() => {
  const width = Number(currentDevice.value?.resolutionWidth || designStore.designSpec.width || 454)
  const height = Number(currentDevice.value?.resolutionHeight || designStore.designSpec.height || width)
  return `${width} x ${height} pixels`
})

watch(
  () => props.modelValue,
  (val) => {
    internalVisible.value = val
    if (val) {
      // 每次打开时重置为传入的初始名称
      localName.value = props.initialName
      wrtFile.value = undefined
      appLanguage.value = 'eng'
      originalType.value = 'original'
      sourcePlatform.value = ''
      sourceId.value = ''
    }
  }
)

watch(
  () => props.initialName,
  (val) => {
    if (!internalVisible.value) {
      localName.value = val
    }
  }
)

const handleCancel = () => {
  emit('update:modelValue', false)
  emit('cancel')
}

const openDeviceSelector = () => {
  deviceSelectorVisible.value = true
}

const handleDeviceSelected = (device: GarminDeviceVO) => {
  const width = Number(device.resolutionWidth || 0)
  const height = Number(device.resolutionHeight || 0)
  if (width && height) {
    designStore.setDesignSize(width, height)
  }
}

const handleOk = () => {
  if (props.busy) return
  if (userStore.isAuthenticated && !currentDevice.value?.deviceId) {
    openDeviceSelector()
    return
  }
  const resolvedOriginalType = canSelectDesignSource.value ? originalType.value : 'original'
  if (resolvedOriginalType === 'non_original' && !sourcePlatform.value) {
    ElMessage.warning(t('designSource.selectPlatform'))
    return
  }
  if (resolvedOriginalType === 'non_original' && requiresDesignSourceId(sourcePlatform.value) && !sourceId.value.trim()) {
    ElMessage.warning(t('designSource.enterSourceId'))
    return
  }
  emit('confirm', {
    wrtFile: userStore.isAdminUser && !props.inheritSource ? wrtFile.value : undefined,
    name: localName.value,
    appLanguage: appLanguage.value,
    originalType: resolvedOriginalType,
    sourcePlatform: resolvedOriginalType === 'non_original' ? sourcePlatform.value || undefined : undefined,
    sourceId: resolvedOriginalType === 'non_original' ? sourceId.value.trim() || undefined : undefined,
  })
}

watch(internalVisible, (value) => emit('update:modelValue', value))
</script>

<style scoped>
.wrt-file-name {
  overflow-wrap: anywhere;
  font-size: 12px;
  color: var(--studio-text-muted);
}

.dialog-body {
  display: flex;
  flex-direction: column;
  gap: 12px;
}

.field-label {
  font-size: 13px;
  color: var(--studio-text-muted);
  margin-bottom: 4px;
}

.size-label {
  margin-top: 8px;
}

.device-size-card {
  width: 100%;
  min-height: 72px;
  display: grid;
  grid-template-columns: 42px minmax(0, 1fr) auto;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  background: var(--studio-surface);
  color: var(--studio-text);
  cursor: pointer;
  text-align: left;
  font: inherit;
  transition: border-color 0.15s ease, box-shadow 0.15s ease, background 0.15s ease;
}

.device-size-card:hover,
.device-size-card:focus-visible {
  border-color: var(--studio-border-strong);
  box-shadow: var(--studio-shadow-sm);
  background: var(--studio-surface-soft);
  outline: none;
}

.device-size-icon {
  width: 42px;
  height: 42px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: var(--studio-radius-md);
  background: var(--studio-primary-soft);
  color: var(--studio-primary);
  font-size: 23px;
  overflow: hidden;
}

.device-size-image {
  width: 100%;
  height: 100%;
  object-fit: contain;
  padding: 4px;
}

.device-size-copy {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 4px;
}

.device-size-name {
  font-size: 14px;
  font-weight: 650;
  line-height: 1.25;
  color: var(--studio-text);
  overflow-wrap: anywhere;
}

.device-size-resolution {
  font-size: 12px;
  line-height: 1.2;
  color: var(--studio-text-muted);
}

.device-size-action {
  color: var(--studio-primary);
  font-size: 12px;
  font-weight: 650;
  white-space: nowrap;
}

.dialog-footer {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
}

@media (max-width: 520px) {
  .device-size-card {
    grid-template-columns: 42px minmax(0, 1fr);
  }

  .device-size-action {
    grid-column: 2;
  }
}
</style>
