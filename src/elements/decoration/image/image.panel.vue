<template>
  <div class="image-properties">
    <el-form label-position="left" label-width="120px">
      <el-form-item :label="t('elementSettings.asset')">
        <AssetPicker
          :selected-url="imageUrl"
          :selected-asset-id="assetId"
          :asset-type="assetType"
          :on-select="handleAssetSelect"
          :on-upload="handleAssetUpload"
        />
      </el-form-item>
      <el-form-item :label="t('elementSettings.angle')">
        <el-input-number
          :model-value="Number(currentModel.rotation ?? 0)"
          :min="-360"
          :max="360"
          @change="(value: number) => applyUpdate({ rotation: Number(value) })"
        />
      </el-form-item>
      <details>
        <summary>位置公式 / Position (454 × 454)</summary>
        <el-input v-model="xSource" placeholder="X" />
        <el-input v-model="ySource" placeholder="Y" />
        <p v-if="positionError" role="alert">{{ positionError }}</p>
        <el-button @click="savePosition">应用 / Apply</el-button>
        <el-button @click="applyUpdate({ positionFormula: null })">清除 / Clear</el-button>
      </details>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { parseImagePosition } from '@/engine/expression/imagePosition'
import { computed, onMounted, ref, watch } from 'vue'
import * as elementManager from '@/engine/managers/elementManager'
import type { FabricElement } from '@/types/element'
import AssetPicker from '@/components/asset-picker/index.vue'
import type { AnalogAssetType, AnalogAssetVO } from '@/types/api/analog-asset'
import { useI18n } from '@/i18n'

const props = defineProps<{
  element?: FabricElement
  config?: any
  applyPatch?: (patch: Record<string, any>) => void
}>()

const { t } = useI18n()

const currentModel = computed<any>(() => {
  return (props.config as any) ?? props.element ?? {}
})

const xSource = ref('')
const ySource = ref('')
const positionError = ref('')
watch(() => [currentModel.value.id, currentModel.value.positionFormula], () => {
  const { positionFormula, left, top } = currentModel.value
  xSource.value = positionFormula?.x.source ?? String(left ?? 227)
  ySource.value = positionFormula?.y.source ?? String(top ?? 227)
  positionError.value = ''
}, { immediate: true })

function savePosition() {
  try {
    applyUpdate({ positionFormula: parseImagePosition(xSource.value, ySource.value) })
    positionError.value = ''
  } catch (error) {
    positionError.value = String(error)
  }
}

const imageUrl = ref<string>('')
const assetId = ref<number | undefined>(undefined)
const assetType = computed<AnalogAssetType>(() => currentModel.value.assetType === 'mask' ? 'mask' : 'image')

const applyUpdate = (patch: Record<string, any>) => {
  if (props.applyPatch && props.config) {
    props.applyPatch(patch)
    return
  }

  if (props.element) {
    elementManager.updateElement(props.element as any, patch)
  }
}

const syncFromCanvas = (): void => {
  const obj = props.element as any
  if (!obj) return

  const url = (obj as any).imageUrl ?? (obj as any).src
  if (typeof url === 'string') imageUrl.value = url

  const aid = (obj as any).assetId
  if (typeof aid === 'number') assetId.value = aid
}

onMounted(() => {
  imageUrl.value = String(currentModel.value.imageUrl ?? '')
  assetId.value = typeof currentModel.value.assetId === 'number' ? currentModel.value.assetId : undefined
  syncFromCanvas()
})

watch(
  () => [props.element?.id, currentModel.value?.imageUrl, currentModel.value?.assetId],
  () => {
    imageUrl.value = String(currentModel.value.imageUrl ?? '')
    assetId.value = typeof currentModel.value.assetId === 'number' ? currentModel.value.assetId : undefined
    syncFromCanvas()
  },
)

const handleAssetSelect = (url: string, asset: AnalogAssetVO): void => {
  const pickUrl = asset.file?.previewUrl || asset.file?.url || url
  imageUrl.value = pickUrl
  assetId.value = asset.id
  applyUpdate({ imageUrl: pickUrl, assetId: asset.id })
}

const handleAssetUpload = (url: string, asset: AnalogAssetVO): void => {
  const pickUrl = asset.file?.previewUrl || asset.file?.url || url
  imageUrl.value = pickUrl
  assetId.value = asset.id
  applyUpdate({ imageUrl: pickUrl, assetId: asset.id })
}
</script>

<style scoped>
.image-properties {
  padding: 16px;
}
</style>
