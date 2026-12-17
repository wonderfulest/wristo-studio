<template>
  <div class="settings-section">
    <el-form 
      ref="formRef"
      :model="formModel" 
      label-position="left" 
      label-width="100px"
      status-icon
      validate-on-rule-change
    >
      <el-form-item :label="t('elementSettings.heartHistory')">
        <el-switch :model-value="!!formModel.heartRateHistory"
          @change="(v: any) => applyUpdate({ heartRateHistory: v, chartProperty: '', barWidth: v ? 4 : 20 })" />
      </el-form-item>
      <ChartPropertyField v-if="!formModel.heartRateHistory" v-model="formModel.chartProperty" @change="(v: any) => applyUpdate({ chartProperty: v })" />

        <el-form-item :label="t('elementSettings.width')">
        <el-input-number 
          v-model="formModel.width" 
          :min="60" 
          :max="454" 
          disabled
        />
      </el-form-item>
      
      <el-form-item :label="t('elementSettings.height')">
        <el-input-number 
          v-model="formModel.height" 
          :min="20" 
          :max="227" 
          disabled
        />
      </el-form-item>

      <el-form-item :label="t('elementSettings.alignment')">
        <AlignXButtons 
          :options="originXOptions" 
          v-model="formModel.originX"
          @update:modelValue="(v: any) => applyUpdate({ originX: v })"
        />
      </el-form-item>

      <el-form-item :label="t('elementSettings.barWidth')">
        <el-input-number 
          v-model="formModel.barWidth" 
          :min="1" 
          :max="60" 
          :step="1"
          @change="() => applyUpdate({ barWidth: formModel.barWidth })" 
        />
      </el-form-item>

      <el-form-item v-if="formModel.heartRateHistory" :label="t('elementSettings.heartColors')">
        <color-picker v-for="idx in [1, 5]" :key="idx" :model-value="(idx === 1 ? formModel.color : formModel.pointColor) ?? formModel.colors[idx - 1]"
          :property-key="idx === 1 ? formModel.colorProperty : formModel.pointColorProperty"
          @property-change="handleColorRangeChange(idx - 1, $event.color, $event.propertyKey)" />
      </el-form-item>
      <el-form-item v-else :label="t('elementSettings.rangeColors')">
        <div class="range-color-grid">
          <color-picker
            v-for="idx in 5"
            :key="idx"
            :model-value="(formModel.colors?.[idx - 1] ?? '')"
            @change="(v: any) => handleColorRangeChange(idx - 1, v)"
          />
        </div>
      </el-form-item>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { ref, onMounted, nextTick, watch } from 'vue'
import * as elementManager from '@/engine/managers/elementManager'
import ColorPicker from '@/components/color-picker/index.vue'
import ChartPropertyField from '@/elements/common/settings/ChartPropertyField.vue'
import AlignXButtons from '@/elements/common/settings/AlignXButtons.vue'
import { useI18n } from '@/i18n'

const props = defineProps<{
  element?: any
  config?: Record<string, any> | null
  applyPatch?: (patch: Record<string, any>) => void
}>()

const formRef = ref()
const { t } = useI18n()

const formModel = ref<any>({})

const syncFromProps = () => {
  const src = (props.config ?? props.element ?? {}) as any
  const next: any = { ...src }
  if (Array.isArray(src?.colors)) {
    next.colors = [...src.colors]
  }
  formModel.value = next
}

watch(
  () => (props.config as any)?.id ?? (props.element as any)?.id,
  () => {
    syncFromProps()
  },
  { immediate: true },
)

watch(
  () => [
    (props.config as any)?.width ?? (props.element as any)?.width,
    (props.config as any)?.height ?? (props.element as any)?.height,
  ],
  ([width, height]) => {
    formModel.value.width = width
    formModel.value.height = height
  },
)

const originXOptions = [
  { label: '居中', value: 'center' },
]

const handleColorRangeChange = (index: number, val: string, key?: string | null) => {
  const model = formModel.value as any
  const existing = Array.isArray(model.colors) ? [...model.colors] : ['', '', '', '', '']
  existing[index] = val
  const field = index === 0 ? 'color' : 'pointColor'
  applyUpdate({
    colors: existing,
    ...(model.heartRateHistory ? { [field]: val, ...(key !== undefined ? { [field + 'Property']: key } : {}) } : {}),
  })
}

const applyUpdate = (patch: Record<string, any>) => {
  formModel.value = {
    ...(formModel.value || {}),
    ...patch,
    colors: Array.isArray(patch.colors) ? [...patch.colors] : (formModel.value as any)?.colors,
  }

  if (props.applyPatch && props.config) {
    props.applyPatch(patch)
    return
  }

  if (props.element) {
    elementManager.updateElement(props.element as any, patch)
  }
}

// 初次挂载时如果未选择 chartProperty，则触发校验以显示提示
onMounted(() => {
  const model = formModel.value as any
  if (!model.chartProperty) {
    nextTick(() => {
      formRef.value?.validateField?.('chartProperty')
    })
  }
})

// 当 chartProperty 变化时，重新校验以实时显示/隐藏提示
watch(
  () => (formModel.value as any).chartProperty,
  () => {
    formRef.value?.validateField?.('chartProperty')
  },
)

</script>

<style scoped>
.settings-section {
  padding: 20px;
}

.position-inputs {
  display: flex;
  gap: 12px;
}

.position-inputs .el-input-number {
  width: 120px;
}
</style>
