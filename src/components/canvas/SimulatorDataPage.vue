<template>
  <section class="data-page" @keydown.stop @keydown.esc="emit('back')">
    <aside>
      <canvas ref="face" width="440" :height="Math.round(440 * design.designSpec.height / design.designSpec.width)"
        :class="{ round: design.designSpec.width === design.designSpec.height }" />
      <strong>{{ now.toLocaleTimeString() }}</strong>
      <small>{{ zh ? '画布实时预览' : 'Live canvas' }}</small>
    </aside>
    <div class="filters">
      <strong>{{ zh ? '当前表盘' : 'Current face' }} · {{ rows.length }}</strong>
      <input v-model="query" type="search" :aria-label="searchLabel" :placeholder="searchLabel" />
    </div>
    <div class="data-scroll">
      <table>
        <thead><tr>
          <th>{{ zh ? '数据项' : 'Data' }}</th><th>{{ zh ? '模拟值' : 'Preview' }}</th>
          <th>{{ zh ? '来源' : 'Source' }}</th><th>{{ zh ? '引用图层' : 'Layers' }}</th>
        </tr></thead>
        <tbody>
          <tr v-for="row in filtered" :key="row.key">
            <td><strong>{{ title(row) }}</strong><code>{{ row.token?.code ?? row.key }}</code></td>
            <td>
              <template v-if="canPin(row.key) && values[row.key] != null">
                <input type="number" :aria-label="title(row)" :value="editing === row.key ? draft : values[row.key]"
                  @focus="beginEdit(row.key, $event)" @input="draft = ($event.target as HTMLInputElement).value" @blur="editing = ''"
                  :min="previewRanges[row.key][0]" :max="previewRanges[row.key][1]"
                  @change="commit(row.key, $event)" @keydown.enter="blurInput" />
                <button v-if="pins[row.key] != null" @click="emit('pin', row.key, null)">↺ {{ t('simulation.auto') }}</button>
              </template>
              <template v-else-if="row.token && !liveTokenIds.has(row.token.id)">
                <select v-if="row.token.enumValues?.length" :aria-label="title(row)" :value="preview.tokenValues[row.token.id]"
                  @change="preview.setTokenValue(row.token.id, Number(($event.target as HTMLSelectElement).value))">
                  <option v-for="option in row.token.enumValues" :key="option.value" :value="option.value">{{ zh ? option.labelCn || option.label : option.label }}</option>
                </select>
                <input v-else-if="row.token.valueType === 'boolean'" type="checkbox" :aria-label="title(row)"
                  :checked="Boolean(preview.tokenValues[row.token.id])" @change="preview.setTokenValue(row.token.id, ($event.target as HTMLInputElement).checked)" />
                <input v-else :type="row.token.valueType === 'number' ? 'number' : 'text'" :aria-label="title(row)"
                  :value="preview.tokenValues[row.token.id]" @change="setManual(row.token, $event)" />
              </template>
              <template v-else>{{ display(row) }}</template>
            </td>
            <td><span>{{ mode(row) }}</span></td>
            <td><details><summary>{{ row.layers.size }} · {{ [...row.layers.values()][0] }}</summary>
              <div v-for="[id, name] in row.layers" :key="id">{{ name }} <code>{{ id }}</code></div>
            </details></td>
          </tr>
        </tbody>
      </table>
      <p v-if="!filtered.length">{{ zh ? (rows.length ? '没有匹配的数据项' : '当前表盘未引用数据项') : (rows.length ? 'No matches' : 'No data in this face') }}</p>
    </div>
  </section>
</template>

<script setup lang="ts">
import { computed, ref, onMounted, onBeforeUnmount } from 'vue'
import { useI18n } from '@/i18n'
import { useElementDataStore } from '@/stores/elementDataStore'
import { useCanvasStore } from '@/stores/canvasStore'
import { useLayerStore } from '@/stores/layerStore'
import { usePropertiesStore } from '@/stores/properties'
import { useDesignStore } from '@/stores/designStore'
import { liveTokenIds, useExpressionPreviewStore } from '@/stores/expressionPreviewStore'
import { metricSymbolToSimKey, resolveChartMetricSymbol } from '@/engine/simulator/dataSimulatorEngine'
import { collectUsedData, type UsedData } from '@/engine/simulator/usedData'
import { getSimulatedDataByName, previewRanges, type PreviewMetric } from '@/utils/dataSimulator'
import type { ExpressionTokenDefinition } from '@/engine/expression/types'

const props = defineProps<{ now: Date; pins: Partial<Record<PreviewMetric, number>>; values: Partial<Record<PreviewMetric, number | null>> }>()
const emit = defineEmits<{ (e: 'pin', key: PreviewMetric, value: number | null): void; (e: 'back'): void }>()
const { t, locale } = useI18n()
const zh = computed(() => locale.value.startsWith('zh'))
const searchLabel = computed(() => zh.value ? '搜索数据项、Token 或图层' : 'Search data, tokens or layers')
const query = ref('')
const elements = useElementDataStore()
const layers = useLayerStore()
const properties = usePropertiesStore()
const preview = useExpressionPreviewStore()
const design = useDesignStore()
const face = ref<HTMLCanvasElement>()
const surface = useCanvasStore()
let dispose: (() => void) | undefined
function drawFace() {
  const canvas = surface.canvas
  const target = face.value
  const context = target?.getContext('2d')
  if (!canvas || !target || !context) return
  const scale = canvas.getRetinaScaling()
  const [, , , , left, top] = canvas.viewportTransform
  const zoom = canvas.getZoom() * scale
  context.clearRect(0, 0, target.width, target.height)
  context.drawImage(canvas.getElement(), left * scale, top * scale,
    design.designSpec.width * zoom, design.designSpec.height * zoom, 0, 0, target.width, target.height)
}
onMounted(() => {
  drawFace()
  dispose = surface.canvas?.on('after:render', drawFace)
})
onBeforeUnmount(() => dispose?.())
const editing = ref('')
const draft = ref('')
function beginEdit(key: string, event: Event) {
  draft.value = (event.target as HTMLInputElement).value
  editing.value = key
}
const rows = computed(() => {
  const names = new Map(layers.layers.map(layer => [layer.id, layer.layerName]))
  return collectUsedData(elements.elements.map(({ id, eleType, config }, index) => {
    const c = { ...config } as Record<string, unknown>
    const chart = resolveChartMetricSymbol(properties, String(c.chartProperty || ''))
    const dial = properties.allProperties[String(c.dialProperty || '')]
    const selected = dial?.options?.find(option => option.value === dial.value)
    const metricSymbol = chart || String((selected as { metricSymbol?: string })?.metricSymbol || c.metricSymbol || '')
    const metric = properties.getMetricByOptions({ dataProperty: String(c.dataProperty || ''), goalProperty: String(c.goalProperty || ''), metricSymbol })
    const symbol = metric?.metricSymbol || metricSymbol
    const key = metricSymbolToSimKey(symbol)
    const raw = symbol || c.dataProperty || c.goalProperty || c.chartProperty || c.dialProperty || c.complicationProperty
    return {
      id, name: names.get(id) || String(c.layerName || eleType + ' ' + (index + 1)), config: c,
      binding: raw ? { key: key || String(raw), simulated: !!key,
        label: metric?.settingsLabel?.[zh.value ? 'zhs' : 'eng'], fallback: metric?.defaultValue } : undefined,
    }
  }))
})
function title(row: UsedData) {
  if (row.key === 'calendar') return zh.value ? '日期' : 'Date'
  return (zh.value ? row.token?.labelCn : row.token?.label) || row.label || row.key
}
const filtered = computed(() => rows.value.filter(row =>
  [row.key, title(row), row.token?.code, row.token?.label, row.token?.labelCn, ...row.layers.keys(), ...row.layers.values()]
    .join(' ').toLowerCase().includes(query.value.trim().toLowerCase())))
function canPin(key: string): key is PreviewMetric {
  return Object.prototype.hasOwnProperty.call(previewRanges, key)
}
function mode(row: UsedData) {
  if (canPin(row.key) && props.pins[row.key] != null) return zh.value ? '固定' : 'Pinned'
  if (row.key === 'calendar' || row.token?.id.startsWith('time.') || row.token?.providerKey === 'chineseCalendar') return zh.value ? '时钟' : 'Clock'
  if (row.token && !liveTokenIds.has(row.token.id)) return zh.value ? '手动' : 'Manual'
  if (row.simulated || row.token) return t('simulation.auto')
  return zh.value ? '设计值' : 'Design'
}
function display(row: UsedData) {
  if (row.key === 'calendar') return props.now.toLocaleDateString()
  if (row.simulated) {
    const data = getSimulatedDataByName(row.key, props.now, design.appLanguage)
    return [data.display, data.unit].join(' ')
  }
  return row.token ? preview.tokenValues[row.token.id] ?? '—' : row.fallback || '—'
}
function commit(key: PreviewMetric, event: Event) {
  const input = event.target as HTMLInputElement
  emit('pin', key, Number.isFinite(input.valueAsNumber) ? input.valueAsNumber : null)
  editing.value = ''
}
function blurInput(event: KeyboardEvent) { (event.target as HTMLInputElement).blur() }
function setManual(token: ExpressionTokenDefinition, event: Event) {
  const input = event.target as HTMLInputElement
  preview.setTokenValue(token.id, token.valueType === 'number' ? input.valueAsNumber || 0 : input.value)
}
</script>

<style scoped>
.data-page { grid-row: 4; display: grid; grid-template-columns: minmax(200px, 26%) minmax(0, 1fr); grid-template-rows: auto minmax(0, 1fr); column-gap: 24px; min-height: 0; font-size: 14px; }
aside { grid-row: 1 / 3; display: flex; flex-direction: column; align-items: center; gap: 12px; background: var(--studio-surface-soft); border-radius: 12px; padding: 24px 12px; overflow: auto; }
canvas { width: 100%; height: auto; background: #000; }
.round { border-radius: 50%; }
aside strong { font-size: 20px; font-variant-numeric: tabular-nums; }
aside small { color: var(--studio-text-muted); }
@media (max-width: 760px) {
  .data-page { grid-template-columns: minmax(0, 1fr); }
  aside { display: none; }
}
.filters { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
input, select, button { font: inherit; color: inherit; background: var(--studio-surface); border: 1px solid var(--studio-border); border-radius: 6px; padding: 6px 9px; max-width: 145px; }
input[type=search] { width: 320px; max-width: 60%; }
input[type=number] { width: 92px; }
button { cursor: pointer; margin-left: 6px; color: var(--studio-primary); }
.data-scroll { overflow: auto; border: 1px solid var(--studio-border); border-radius: 10px; }
table { width: 100%; border-collapse: collapse; text-align: left; font-variant-numeric: tabular-nums; }
th { position: sticky; top: 0; background: var(--studio-surface-soft); }
th, td { padding: 12px 16px; border-bottom: 1px solid var(--studio-border); min-width: 90px; max-width: 280px; overflow-wrap: anywhere; }
code { display: block; font-size: 11px; margin-top: 4px; color: var(--studio-text-muted); }
span { color: var(--studio-primary); }
summary { cursor: pointer; }
details div { padding-top: 8px; }
p { text-align: center; padding: 30px; }
</style>
