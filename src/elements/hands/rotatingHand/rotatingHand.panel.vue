<template>
  <div class="settings-section rotating-hand-settings">
    <h3>{{ t('rotatingHand.title') }}</h3>
    <el-form label-position="top">
      <section class="settings-card">
        <h4>{{ t('rotatingHand.data') }}</h4>
        <el-form-item :label="t('rotatingHand.source')">
          <el-select :model-value="model.handDrive?.kind || model.calendarSource || 'dial'" @change="changeSource">
            <el-option v-for="source in ['dial', 'ring', 'variable', ...calendarSources]" :key="source"
              :label="t('rotatingHand.' + source)" :value="source" />
          </el-select>
        </el-form-item>
        <template v-if="model.handDrive?.kind === 'ring'">
          <el-form-item :label="t('rotatingHand.ring')">
            <el-select :model-value="model.handDrive.ringId" @change="updateDrive({ ringId: $event })">
              <el-option v-for="ring in rings" :key="ring.id" :value="ring.id" :label="ring.layerName || ring.id" />
            </el-select>
          </el-form-item>
          <el-form-item :label="t('rotatingHand.angleOffset')">
            <el-input-number :model-value="model.handDrive.angleOffset" @change="updateDrive({ angleOffset: Number($event) })" />
          </el-form-item>
          <el-form-item :label="t('rotatingHand.radialOffset')">
            <el-input-number :model-value="model.handDrive.radialOffset" @change="updateDrive({ radialOffset: Number($event) })" />
          </el-form-item>
          <el-form-item :label="t('rotatingHand.size')">
            <el-input-number :model-value="model.scalePercent" :min="1" :max="500" @change="patch({ scalePercent: Number($event) })" />
          </el-form-item>
        </template>
        <template v-else-if="model.handDrive?.kind === 'variable'">
          <el-select filterable :model-value="model.handDrive.variable.source" @change="updateDrive({ variable: numericExpression($event) })">
            <el-option v-for="token in numbers" :key="token.id" :value="'(' + token.code + ')'"
              :label="token.code + ' · ' + (locale.startsWith('zh') ? token.labelCn : token.label)" />
          </el-select>
          <el-form-item v-for="key in bounds" :key="key" :label="t('rotatingHand.' + key)">
            <el-input-number :model-value="model.handDrive[key]" @change="updateDrive({ [key]: Number($event) })" />
          </el-form-item>
        </template>
        <template v-else-if="!model.calendarSource">
          <el-form-item :label="t('rotatingHand.progressMode')">
            <el-segmented
              :model-value="model.progressMode"
              :options="progressOptions"
              @change="changeProgressMode($event as RotatingHandDialMode)"
            />
          </el-form-item>
          <DialPropertyField
            :model-value="model.dialProperty"
            :mode="model.progressMode"
            @change="patch({ dialProperty: $event })"
          />
          <el-alert v-if="bindingIssue" :title="bindingIssue" type="error" :closable="false" show-icon />
          <el-form-item v-if="model.progressMode === 'direction'" :label="t('rotatingHand.previewBearing')">
            <el-slider
              :model-value="model.previewBearing"
              :min="0"
              :max="359"
              :step="1"
              show-input
              @input="patch({ previewBearing: Number($event) })"
            />
          </el-form-item>
          <el-form-item v-else :label="t('rotatingHand.previewProgress')">
            <el-slider
              :model-value="model.previewProgress"
              :min="0"
              :max="100"
              :step="1"
              show-input
              @input="patch({ previewProgress: Number($event) })"
            />
          </el-form-item>
        </template>
      </section>

      <section v-if="model.handDrive?.kind !== 'ring'" class="settings-card">
        <h4>{{ t('rotatingHand.rotation') }}</h4>
        <div class="settings-grid">
          <el-form-item v-if="model.progressMode === 'direction'">
            <template #label><AngleHelpLabel :label="t('rotatingHand.northAngle')" /></template>
            <el-input-number :model-value="model.northAngle" @change="patch({ northAngle: Number($event) })" />
          </el-form-item>
          <el-form-item v-if="model.progressMode !== 'direction'">
            <template #label><AngleHelpLabel :label="t('elementSettings.startAngle')" /></template>
            <el-input-number :model-value="model.startAngle" @change="patch({ startAngle: Number($event) })" />
          </el-form-item>
          <el-form-item v-if="!model.calendarSource && model.progressMode !== 'direction'">
            <template #label><AngleHelpLabel :label="t('elementSettings.endAngle')" /></template>
            <el-input-number :model-value="model.endAngle" @change="patch({ endAngle: Number($event) })" />
          </el-form-item>
          <el-form-item :label="t('elementSettings.direction')">
            <el-switch
              :model-value="model.counterClockwise"
              :active-text="t('rotatingHand.counterClockwise')"
              :inactive-text="t('rotatingHand.clockwise')"
              @change="patch({ counterClockwise: Boolean($event) })"
            />
          </el-form-item>
          <el-form-item v-if="!model.calendarSource && model.progressMode !== 'direction'" :label="t('rotatingHand.outOfRange')">
            <el-select
              :model-value="model.outOfRangeBehavior"
              @change="patch({ outOfRangeBehavior: $event as RotatingHandOutOfRangeBehavior })"
            >
              <el-option :label="t('rotatingHand.clamp')" value="clamp" />
              <el-option :label="t('rotatingHand.hide')" value="hide" />
            </el-select>
          </el-form-item>
        </div>
      </section>

      <section class="settings-card">
        <h4>{{ t('rotatingHand.pointerAsset') }}</h4>
        <AssetPicker
          :selected-url="model.imageUrl || undefined"
          :selected-asset-id="numericAssetId"
          asset-type="hour"
          :on-select="selectAsset"
          :on-upload="selectAsset"
        />
      </section>

      <section v-if="model.handDrive?.kind !== 'ring'" class="settings-card">
        <h4>{{ t('rotatingHand.positionAndPivot') }}</h4>
        <HandGeometrySettings :model="model" @update="patch" />
      </section>
    </el-form>
  </div>
</template>

<script setup lang="ts">
import { computed } from 'vue'
import * as elementManager from '@/engine/managers/elementManager'
import AssetPicker from '@/components/asset-picker/index.vue'
import DialPropertyField from '@/elements/common/settings/DialPropertyField.vue'
import AngleHelpLabel from '@/elements/common/settings/AngleHelpLabel.vue'
import HandGeometrySettings from '@/elements/hands/common/HandGeometrySettings.vue'
import { usePropertiesStore } from '@/stores/properties'
import { useI18n } from '@/i18n'
import type {
  RotatingHandElementConfig,
  RotatingHandDialMode,
  RotatingHandOutOfRangeBehavior,
} from '@/types/elements'
import { calendarSources, type CalendarSource } from './rotatingHand.math'
import { resolveRotatingHandBindingIssue } from './rotatingHand.binding'

const props = defineProps<{
  element?: any
  config?: RotatingHandElementConfig | null
  applyPatch?: (patch: Record<string, any>) => void
}>()

import { useElementDataStore } from '@/stores/elementDataStore'
import { numericExpression } from '@/engine/expression/numericExpression'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
const { t, locale } = useI18n()
const bounds = ['min', 'max'] as const
const numbers = DEFAULT_EXPRESSION_TOKEN_CATALOG.definitions.filter(token => token.valueType === 'number')
const rings = computed(() => useElementDataStore().elements.filter(e => e.eleType === 'goalArc')
  .map(e => ({ id: e.id, layerName: (e.config as any).layerName })))
function updateDrive(change: Record<string, unknown>) {
  patch({ handDrive: { ...model.value.handDrive, ...change } })
}
const propertiesStore = usePropertiesStore()
const model = computed(() => (props.config ?? props.element) as RotatingHandElementConfig)
const progressOptions = computed(() => [
  { label: t('rotatingHand.goal'), value: 'goal' },
  { label: t('rotatingHand.range'), value: 'range' },
  { label: t('rotatingHand.directionMode'), value: 'direction' },
])
const bindingIssue = computed(() => resolveRotatingHandBindingIssue(
  model.value,
  propertiesStore.allProperties[model.value.dialProperty] as any,
))
const numericAssetId = computed(() => {
  const value = Number(model.value.assetId)
  return Number.isFinite(value) && value > 0 ? value : undefined
})

function patch(next: Record<string, any>): void {
  if (props.applyPatch) {
    props.applyPatch(next)
    return
  }
  if (props.element) void elementManager.updateElement(props.element, next)
}

function changeSource(value: CalendarSource | 'dial' | 'ring' | 'variable') {
  if (value === 'ring' || value === 'variable') {
    const handDrive = value === 'ring'
      ? { kind: value, ringId: rings.value[0]?.id ?? '', angleOffset: 0, radialOffset: 0 }
      : { kind: value, variable: numericExpression('(tm9)'), min: 0, max: 60 }
    patch({ handDrive, calendarSource: '', dialProperty: '', progressMode: 'range', startAngle: 270, endAngle: 630 })
    return
  }
  const source = value === 'dial' ? '' : value
  patch({ handDrive: null, calendarSource: source, dialProperty: '', progressMode: 'range',
    startAngle: source ? 270 : 150, endAngle: source ? 630 : 390 })
}

function changeProgressMode(mode: RotatingHandDialMode): void {
  patch({ progressMode: mode, dialProperty: '' })
}

function selectAsset(url: string, asset: any): void {
  const sourceUrl = asset?.file?.url || asset?.file?.previewUrl || url
  patch({ imageUrl: sourceUrl, assetId: asset?.id ?? null })
}
</script>

<style scoped>
@import '@/assets/styles/settings.css';

.settings-card + .settings-card {
  margin-top: 16px;
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
</style>
