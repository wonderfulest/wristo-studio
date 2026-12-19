<template>
  <details v-if="rows.length" class="palette">
    <summary>{{ t('visualTheme.colorCode') }} · {{ rows.length }} × 6 HEX
      <span class="strip"><i v-for="row in rows" :key="row.key" :style="{ background: row.hex }" /></span>
    </summary>
    <label v-for="(row, index) in rows" :key="row.key">
      <input type="color" :value="row.hex || '#000000'" @change="change(row.key, $event)" />
      {{ row.title || 'Color ' + (index + 1) }}
      <code>{{ row.hex || '—' }}</code>
    </label>
    <el-input v-model="draft" :placeholder="t('visualTheme.colorCodePlaceholder')" @keyup.enter="apply(draft)" />
    <div class="actions">
      <el-button type="primary" :disabled="!valid" @click="apply(draft)">{{ t('visualTheme.applyColorCode') }}</el-button>
      <el-button :disabled="!valid" @click="copy">{{ t('visualTheme.copyColorCode') }}</el-button>
      <el-button @click="reset">{{ t('common.reset') }}</el-button>
    </div>
    <small v-if="!valid">{{ t('visualTheme.invalidColorCode', { length: rows.length * 6 }) }}</small>
  </details>
</template>

<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { ElMessage } from 'element-plus'
import { useI18n } from '@/i18n'
import { usePropertiesStore } from '@/stores/properties'
import { useVisualThemeStore } from '@/stores/visualThemeStore'
import { getColorPropertyValue, setColorPropertyValue } from '@/engine/services/colorPropertyValueService'
import { decodeThemeColorCode, rgbHex, orderedThemeColorProperties } from '@/engine/services/themeColorCode'

const { t } = useI18n()
const store = usePropertiesStore()
const themes = useVisualThemeStore()
const rows = computed(() => orderedThemeColorProperties(store.allProperties).map(([key, prop]) => {
  const value = getColorPropertyValue(key) ?? prop.value
  const rgb = rgbHex(value)
  return { key, title: prop.title, value, hex: rgb ? '#' + rgb : '' }
}))
const current = computed(() => rows.value.every(row => row.hex) ? rows.value.map(row => row.hex.slice(1)).join('') : '')
const draft = ref('')
const valid = computed(() => !!decodeThemeColorCode(draft.value, store.allProperties))
let initial = new Map<string, unknown>()
watch(() => JSON.stringify([themes.config?.enabled && themes.currentWritableThemeId(), rows.value.map(r => r.key)]), () => {
  initial = new Map(rows.value.map(r => [r.key, r.value]))
  draft.value = current.value
}, { immediate: true })
watch(current, value => { draft.value = value })

function change(key: string, event: Event) {
  return setColorPropertyValue(key, '0x' + (event.target as HTMLInputElement).value.slice(1).toUpperCase())
}
async function apply(code: string) {
  const colors = decodeThemeColorCode(code, store.allProperties)
  if (!colors) return
  for (const [key, value] of Object.entries(colors)) await setColorPropertyValue(key, value)
  draft.value = current.value
}
async function reset() {
  for (const [key, value] of initial) await setColorPropertyValue(key, value)
  draft.value = current.value
}
async function copy() {
  try {
    await navigator.clipboard.writeText(draft.value.toUpperCase())
    ElMessage.success(t('visualTheme.codeCopied'))
  } catch {
    ElMessage.error(t('common.copyFailed'))
  }
}
</script>

<style scoped>
.palette { padding: 16px; background: var(--el-bg-color); border: 1px solid var(--el-border-color-light); border-radius: 12px; }
summary, input { cursor: pointer; }
.strip { display: inline-flex; width: 35%; float: right; border-radius: 6px; overflow: hidden; }
i { flex: 1; height: 18px; }
label { display: flex; align-items: center; gap: 12px; margin: 10px 0; }
code { margin-left: auto; }
.actions { margin-top: 12px; display: flex; flex-wrap: wrap; }
small { color: var(--el-color-danger); }
</style>
