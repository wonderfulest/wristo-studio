<template>
  <section class="time-simulator-panel" :class="{ expanded }" @keydown.esc.stop="emit('update:expanded', false)" :aria-label="t('timeSimulator.title')">
    <header v-if="expanded">
      <strong>{{ zh ? '数据模拟器' : 'Data simulator' }}</strong>
      <el-button @click="emit('update:expanded', false)">{{ zh ? '返回画布' : 'Back to canvas' }}</el-button>
    </header>
    <div class="simulator-controls">
      <div class="simulator-main">
        <Icon icon="material-symbols:timer-outline-rounded" width="18" height="18" />
        <div class="time-readout">
          <span class="panel-title">{{ t('timeSimulator.title') }}</span>
          <el-date-picker
            v-model="currentTime"
            class="date-time-picker"
            type="datetime"
            :clearable="false"
            :editable="false"
            :teleported="true"
            format="MM/DD HH:mm:ss"
            @change="handleDateTimeChange"
            @visible-change="handleDateTimePickerVisibleChange"
          />
        </div>
      </div>

      <el-segmented
        v-model="clockMode"
        class="mode-control"
        :options="modeOptions"
        size="small"
        @change="handleModeChange"
      />

      <div v-if="clockMode === 'running'" class="speed-control">
        <span>{{ t('timeSimulator.speed') }}</span>
        <el-slider
          v-model="speedSliderValue"
          class="speed-slider"
          :min="0"
          :aria-label="t('timeSimulator.speed')"
          :max="TIME_SIMULATOR_SPEEDS.length - 1"
          :step="1"
          :show-stops="true"
          :show-tooltip="false"
          @input="handleSpeedInput"
        />
        <strong class="speed-value">{{ speedMultiplier }}x</strong>
      </div>

      <el-button size="small" class="reset-button" @click="resetClock">
        <Icon icon="material-symbols:restart-alt-rounded" width="16" height="16" />
        <span>{{ t('timeSimulator.reset') }}</span>
      </el-button>
      <select class="scenario" :aria-label="t('simulation.scenario')" :value="scenario" @change="changeScenario">
        <option v-for="item in scenarios" :key="item" :value="item">{{ t('simulation.' + item) }}</option>
      </select>
      <el-button v-if="!expanded" size="small" @click="emit('update:expanded', true)">{{ zh ? '表盘数据' : 'Watch face data' }}</el-button>
      <button type="button" class="close" :aria-label="t('common.close')" @click="emit('close')">×</button>
    </div>

    <div v-if="clockMode === 'fixed'" class="day-time-control">
      <span class="day-time-boundary">00:00</span>
      <el-slider
        v-model="dayMinute"
        class="day-time-slider"
        :min="0"
        :max="1439"
        :step="1"
        :show-tooltip="false"
        :aria-label="t('timeSimulator.dayTimeline')"
        @input="handleDayTimeInput"
      />
      <strong class="day-time-value">{{ dayTimeLabel }}</strong>
      <span class="day-time-boundary">24:00</span>
    </div>
    <SimulatorDataPage v-if="expanded" @back="emit('update:expanded', false)" :now="currentTime" :pins="pins" :values="values" @pin="pin" />
    <div v-else class="metrics" @keydown.stop>
      <div v-for="key in metricKeys" :key="key" class="metric" :class="{ pinned: pins[key] != null }">
        <label :for="'preview-' + key">{{ t('simulation.' + key) }}</label>
        <input v-if="values[key] != null" :id="'preview-' + key" type="number" inputmode="numeric"
          :value="values[key]" :min="previewRanges[key][0]" :max="previewRanges[key][1]"
          @input="previewValue(key, $event)" @focus="editing = key" @blur="editing = null; syncMetrics()" @change="changeValue(key, $event)" @keydown.enter.prevent="commitInput" />
        <span v-else>--</span>
        <button type="button" :aria-label="t('simulation.auto') + ' · ' + t('simulation.' + key)"
          :disabled="pins[key] == null" @click="pin(key, null)">{{ pins[key] == null ? t('simulation.auto') : '↺' }}</button>
      </div>
    </div>
    <div class="metric-footer">
      <button type="button" @click="resetMetrics">{{ t('simulation.reset') }}</button>
      <span v-if="clockMode === 'fixed'">{{ zh ? '时间和数据已冻结，可手动修改。切回动态模拟后，固定值仍会保留。' : 'Time and data are frozen. Edit values here. Pinned values stay fixed when live simulation resumes.' }}</span>
      <span v-else>{{ t('simulation.hint') }}</span>
    </div>
  </section>
</template>

<script setup lang="ts">
import { getActivePinia } from 'pinia'
import { useExpressionPreviewStore } from '@/stores/expressionPreviewStore'
import { defineAsyncComponent, computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { Icon } from '@iconify/vue'
import { useI18n } from '@/i18n'
import { getDataSimulatorEngine } from '@/engine/simulator/dataSimulatorEngine'
import {
  getSimulatedClockSnapshot,
  pauseSimulatedClock,
  resetSimulatedClock,
  resumeSimulatedClock,
  setSimulatedSpeed,
  setSimulatedTime,
} from '@/engine/simulator/simulatedClock'
import {
  getSimulatedDataByName, getPreviewPins, previewRanges, clearPreviewPins, pinPreviewMetric,
  getDataSimulatorScenario, setDataSimulatorScenario, type DataSimulatorScenario, type PreviewMetric,
} from '@/utils/dataSimulator'
import { TIME_SIMULATOR_SPEEDS, getSliderIndexForSpeed, getSpeedAtSliderIndex } from './timeSimulatorSpeed'

const SimulatorDataPage = defineAsyncComponent(() => import('./SimulatorDataPage.vue'))
defineProps<{ expanded?: boolean }>()
const { t, locale } = useI18n()
const zh = computed(() => locale?.value?.startsWith('zh'))
const emit = defineEmits<{ (event: 'close'): void; (event: 'update:expanded', value: boolean): void }>()
const metricKeys = Object.keys(previewRanges) as PreviewMetric[]
const scenarios: DataSimulatorScenario[] = ['default', 'missing-data', 'low-battery', 'long-text']
const scenario = ref(getDataSimulatorScenario())
const pins = ref(getPreviewPins())
const values = ref<Partial<Record<PreviewMetric, number | null>>>({})
const editing = ref<PreviewMetric | null>(null)
syncMetrics()

function syncMetrics() {
  scenario.value = getDataSimulatorScenario()
  pins.value = getPreviewPins()
  for (const key of metricKeys) {
    if (key !== editing.value) values.value[key] = getSimulatedDataByName(key).numeric
  }
}
function pin(key: PreviewMetric, value: number | null) {
  if (value !== null) setDataSimulatorScenario('default')
  pinPreviewMetric(key, value)
  refreshCanvas()
}
function previewValue(key: PreviewMetric, event: Event) {
  const input = event.target as HTMLInputElement
  if (input.validity.valid && Number.isFinite(input.valueAsNumber)) pin(key, input.valueAsNumber)
}
function changeValue(key: PreviewMetric, event: Event) {
  const input = event.target as HTMLInputElement
  editing.value = null
  pin(key, Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null)
  input.value = String(values.value[key] ?? '')
}
function commitInput(event: KeyboardEvent) {
  (event.target as HTMLInputElement).blur()
}
function changeScenario(event: Event) {
  clearPreviewPins()
  setDataSimulatorScenario((event.target as HTMLSelectElement).value as DataSimulatorScenario)
  refreshCanvas()
}
function resetMetrics() {
  if (getActivePinia()) useExpressionPreviewStore().clearManualValues()
  clearPreviewPins()
  setDataSimulatorScenario('default')
  refreshCanvas()
}
const currentTime = ref<Date>(getSimulatedClockSnapshot().currentTime)

type ClockMode = 'fixed' | 'running'

const initialSnapshot = getSimulatedClockSnapshot()
const initialSpeed = initialSnapshot.isRunning ? initialSnapshot.speedMultiplier : 1
const speedMultiplier = ref<number>(getSpeedAtSliderIndex(getSliderIndexForSpeed(initialSpeed)))
const speedSliderValue = ref<number>(getSliderIndexForSpeed(speedMultiplier.value))
const clockMode = ref<ClockMode>(initialSnapshot.isRunning ? 'running' : 'fixed')
const dayMinute = ref(initialSnapshot.currentTime.getHours() * 60 + initialSnapshot.currentTime.getMinutes())
const isDateTimePickerVisible = ref(false)
let unsubscribe: (() => void) | undefined

const modeOptions = computed(() => [
  { label: t('timeSimulator.fixed'), value: 'fixed' },
  { label: t('timeSimulator.running'), value: 'running' },
])

const dayTimeLabel = computed(() => {
  const hours = Math.floor(dayMinute.value / 60)
  const minutes = dayMinute.value % 60
  return `${String(hours).padStart(2, '0')}:${String(minutes).padStart(2, '0')}`
})

const syncFromClock = (frameTime?: Date) => {
  syncMetrics()
  const snapshot = getSimulatedClockSnapshot()
  const now = frameTime ?? snapshot.currentTime
  if (!isDateTimePickerVisible.value) currentTime.value = now
  dayMinute.value = now.getHours() * 60 + now.getMinutes()
  clockMode.value = snapshot.isRunning ? 'running' : 'fixed'
  if (snapshot.isRunning) {
    speedMultiplier.value = getSpeedAtSliderIndex(getSliderIndexForSpeed(snapshot.speedMultiplier))
    speedSliderValue.value = getSliderIndexForSpeed(speedMultiplier.value)
  }
}

const handleDateTimePickerVisibleChange = (visible: boolean) => {
  isDateTimePickerVisible.value = visible
}

const refreshCanvas = () => {
  syncFromClock()
  getDataSimulatorEngine().updateCanvas()
}

const handleSpeedInput = (value: number) => {
  const nextSpeedMultiplier = getSpeedAtSliderIndex(Number(value))
  speedMultiplier.value = nextSpeedMultiplier
  speedSliderValue.value = getSliderIndexForSpeed(nextSpeedMultiplier)
  if (clockMode.value === 'running') {
    setSimulatedSpeed(nextSpeedMultiplier)
    refreshCanvas()
  }
}

const handleDayTimeInput = (value: number) => {
  const nextMinute = Math.min(1439, Math.max(0, Math.round(Number(value))))
  const nextTime = new Date(getSimulatedClockSnapshot().currentTime)
  nextTime.setHours(Math.floor(nextMinute / 60), nextMinute % 60, 0, 0)

  pauseSimulatedClock()
  setSimulatedTime(nextTime)
  clockMode.value = 'fixed'
  currentTime.value = nextTime
  dayMinute.value = nextMinute
  getDataSimulatorEngine().updateCanvas()
}

const handleDateTimeChange = (value: Date | string | number | null) => {
  if (value == null) return
  const date = value instanceof Date ? value : new Date(value)
  if (!Number.isFinite(date.getTime())) return
  setSimulatedTime(date)
  refreshCanvas()
}

const handleModeChange = (value: string | number | boolean) => {
  clockMode.value = value === 'fixed' ? 'fixed' : 'running'
  if (clockMode.value === 'fixed') {
    // Freeze the displayed frame, even at high playback speeds.
    pauseSimulatedClock()
    setSimulatedTime(currentTime.value)
  } else {
    resumeSimulatedClock(speedMultiplier.value)
  }
  refreshCanvas()
}

defineExpose({
  running: computed(() => clockMode.value === 'running'),
  startPreview: () => handleModeChange('running'),
})

const resetClock = () => {
  resetSimulatedClock()
  if (clockMode.value === 'running') resumeSimulatedClock(1)
  speedMultiplier.value = 1
  speedSliderValue.value = 0
  refreshCanvas()
}

onMounted(() => {
  // Use the exact frame the canvas renders, including at accelerated speeds.
  unsubscribe = getDataSimulatorEngine().onPreviewFrame(syncFromClock)
  refreshCanvas()
})

onBeforeUnmount(() => {
  unsubscribe?.()
  if (getActivePinia()) useExpressionPreviewStore().clearManualValues()
  clearPreviewPins()
  setDataSimulatorScenario('default')
  resetSimulatedClock()
  getDataSimulatorEngine().updateCanvas()
})
</script>

<style scoped>
.time-simulator-panel.expanded {
  position: fixed; inset: 0; z-index: 1800; max-height: none; grid-template-rows: auto auto auto minmax(0, 1fr) auto;
  padding: 24px max(20px, calc((100vw - 1180px) / 2)); gap: 16px;
}
.expanded header { display: flex; align-items: center; justify-content: space-between; font-size: 21px; }
.expanded .metric-footer { grid-row: 5; }

.time-simulator-panel {
  flex: 0 0 auto;
  display: grid;
  gap: 8px;
  max-height: 36vh;
  overflow: auto;
  padding: 10px 18px;
  border-top: 1px solid var(--studio-border);
  background: var(--studio-surface);
  color: var(--studio-text);
  font-size: 12px;
}
.metrics { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(100%, 162px), 1fr)); gap: 6px; }
.metric, .metric-footer { display: flex; align-items: center; justify-content: space-between; gap: 6px; }
.metric { border: 1px solid var(--studio-border); background: var(--studio-surface-soft); padding: 4px 8px; border-radius: 6px; }
.metric.pinned, .metric:focus-within { border-color: var(--studio-primary); }
.metric input, .scenario { color: inherit; font: inherit; font-variant-numeric: tabular-nums; }
.metric input { background: transparent; width: 65px; font-weight: 700; text-align: right; border: 0; }
.scenario { border: 1px solid var(--studio-border); border-radius: 5px; padding: 5px; background: var(--studio-surface); }
.metric-footer { justify-content: flex-start; flex-wrap: wrap; padding-right: min(155px, 32%); }
.metric-footer, .metric button:disabled { color: var(--studio-text-muted); font-size: 11px; }
.metric button, .metric-footer button, .close { border: 0; background: none; font: inherit; color: var(--studio-primary); white-space: nowrap; cursor: pointer; padding: 3px; }
.metric button { min-width: 30px; }
.metric button:disabled { cursor: default; }
.close { margin-left: auto; font-size: 22px; line-height: 1; color: var(--studio-text-muted); }

.simulator-controls,
.day-time-control {
  display: flex;
  width: 100%;
  align-items: center;
}

.simulator-controls {
  gap: 10px;
  flex-wrap: wrap;
}

.day-time-control {
  gap: 8px;
  padding: 0 4px;
}

.day-time-slider {
  flex: 1;
  min-width: 0;
}

.day-time-boundary,
.day-time-value {
  font-size: 11px;
  font-variant-numeric: tabular-nums;
  white-space: nowrap;
}

.day-time-boundary {
  color: var(--studio-text-muted);
}

.day-time-value {
  width: 36px;
  color: var(--studio-text);
  text-align: center;
}

.simulator-main,
.speed-control,
.reset-button {
  display: flex;
  align-items: center;
}

.simulator-main {
  gap: 8px;
  min-width: 182px;
}

.time-readout {
  display: flex;
  flex-direction: column;
  gap: 3px;
  line-height: 1;
}

.panel-title,
.speed-control span {
  font-size: 11px;
  color: var(--studio-text-muted);
}

.date-time-picker {
  width: 152px;
}

.date-time-picker :deep(.el-input__wrapper) {
  min-height: 24px;
  padding: 0 6px;
  background: transparent;
  box-shadow: none;
}

.date-time-picker :deep(.el-input__prefix) {
  display: none;
}

.date-time-picker :deep(.el-input__inner) {
  color: var(--studio-text);
  font-size: 13px;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}

.mode-control {
  --el-segmented-item-selected-color: var(--studio-bg);
  flex: 0 0 auto;
}

.speed-control {
  gap: 14px;
  min-width: min(286px, 100%);
}

.speed-slider {
  flex: 1;
  min-width: 90px;
}

.speed-value {
  width: 48px;
  color: var(--studio-text);
  font-size: 12px;
  font-variant-numeric: tabular-nums;
  line-height: 1;
  text-align: right;
}

.reset-button {
  gap: 4px;
}

@media (max-width: 1180px) {
  .simulator-controls {
    flex-wrap: wrap;
    justify-content: center;
  }

  .day-time-slider {
    min-width: 0;
  }
}
</style>
