<script setup lang="ts">
import { appleConfirm } from './appleConfirm'
import { computed, ref, watch, onBeforeUnmount } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRoute } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { loadNativeWatchface, readNativeWatchface, loadNativeDraft, saveNativeDraft, type NativeWatchface } from './nativeWatchfaceImport'
import { nativeSlots, createNativeEdits, validateNativeEdits, exportNativeWatchface, changedNativeSlots, type NativeEdits, type NativeSelection } from './nativeWatchfaceEditing'
import { systemComplication } from './systemComplications'
import ComplicationPicker from './ComplicationPicker.vue'
import ComplicationBadge from './ComplicationBadge.vue'
const route = useRoute(), user = useUserStore()
const model = ref<NativeWatchface>(), edits = ref<NativeEdits>(), preview = ref(''), error = ref(''), message = ref('')
const selected = ref(''), busy = ref(false), baseline = ref('')
const past = ref<string[]>([]), future = ref<string[]>([])
const slots = computed(() => model.value ? nativeSlots(model.value) : [])
const slot = computed(() => slots.value.find(s => s.key === selected.value))
const choice = computed(() => edits.value?.selections[selected.value] || 'original')
const selectedItem = computed(() => systemComplication(choice.value === 'original' ? slot.value?.originalSystemId : choice.value))
const dirty = computed(() => !!edits.value && JSON.stringify(edits.value) !== baseline.value)
const changed = computed(() => model.value && edits.value ? changedNativeSlots(model.value, edits.value).length : 0)
let generation = 0
const owner = () => String(user.userInfo?.id || 'guest')
function cleanup() { if (preview.value) URL.revokeObjectURL(preview.value); preview.value = '' }
watch(() => [route.query.native, user.userInfo?.id], async () => {
  const current = ++generation, account = owner(), id = String(route.query.native || '')
  cleanup(); model.value = undefined; edits.value = undefined; error.value = ''; message.value = ''; past.value = []; future.value = []
  try {
    const file = await loadNativeWatchface(account, id)
    const next = await readNativeWatchface(file)
    const saved = await loadNativeDraft(account, id)
    if (current !== generation) return
    model.value = next
    try { edits.value = saved ? validateNativeEdits(next, saved) : createNativeEdits(next) }
    catch { edits.value = createNativeEdits(next); message.value = '本地修改无法读取，已打开保留的原始表盘。' }
    baseline.value = JSON.stringify(edits.value)
    selected.value = nativeSlots(next)[0]?.key || ''
    if (next.preview) preview.value = URL.createObjectURL(new Blob([next.preview as BlobPart], { type: 'image/png' }))
  } catch (e) { if (current === generation) error.value = e instanceof Error ? e.message : '导入失败' }
}, { immediate: true })
function checkpoint() {
  past.value.push(JSON.stringify(edits.value)); if (past.value.length > 50) past.value.shift()
  future.value = []; message.value = ''
}
function choose(value: NativeSelection) {
  if (!edits.value || !slot.value || busy.value) return
  if (value !== 'original' && value !== 'off' && !slot.value.options.includes(value)) return
  checkpoint(); edits.value.selections[slot.value.key] = value
}
function rename(event: Event) {
  if (!edits.value) return
  checkpoint(); edits.value.name = (event.target as HTMLInputElement).value
}
function travel(direction: 'undo' | 'redo') {
  const from = direction === 'undo' ? past : future, to = direction === 'undo' ? future : past
  const previous = from.value.pop()
  if (!previous) return
  to.value.push(JSON.stringify(edits.value)); edits.value = JSON.parse(previous)
}
function slotName(key: string) {
  const selection = edits.value?.selections[key] || 'original'
  return selection === 'original' ? slots.value.find(s => s.key === key)?.originalName : selection === 'off' ? '关闭' : systemComplication(selection)?.name
}
async function save() {
  if (!model.value || !edits.value || busy.value) return
  const current = generation, account = owner(), id = String(route.query.native || '')
  busy.value = true; error.value = ''
  try {
    const snapshot = JSON.parse(JSON.stringify(validateNativeEdits(model.value, edits.value)))
    await saveNativeDraft(account, id, snapshot)
    if (current !== generation) return
    baseline.value = JSON.stringify(snapshot); message.value = '修改已保存到本机，原始文件仍保留。'
  } catch (e) { if (current === generation) error.value = e instanceof Error ? e.message : '保存失败' }
  finally { busy.value = false }
}
async function download() {
  if (!model.value || !edits.value || busy.value) return
  busy.value = true; error.value = ''
  try {
    const bytes = await exportNativeWatchface(model.value, edits.value)
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.apple.watchface' }))
    const link = document.createElement('a'); link.href = url; link.download = `${edits.value.name.trim()}.watchface`; link.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    message.value = '已导出 Apple Watch 原生表盘。修改已写入复杂功能配置，其余资源保持原样。'
  } catch (e) { error.value = e instanceof Error ? e.message : '导出失败' }
  finally { busy.value = false }
}
function canLeave() { return !busy.value && (!dirty.value || appleConfirm('修改尚未保存到本机，确定离开？', '离开编辑器', '离开', '继续编辑')) }
onBeforeRouteLeave(canLeave)
onBeforeRouteUpdate(canLeave)
function beforeUnload(event: BeforeUnloadEvent) { if (dirty.value || busy.value) { event.preventDefault(); event.returnValue = '' } }
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => { generation++; cleanup(); window.removeEventListener('beforeunload', beforeUnload) })
</script>
<template>
  <main class="native-watchface">
    <RouterLink to="/apple-watch/designs">Apple Watch · 我的设计</RouterLink>
    <header v-if="model && edits">
      <div><p class="eyebrow">APPLE WATCH · 原生表盘编辑</p><h1>{{ edits.name }}</h1></div>
      <div class="actions">
        <el-button :disabled="busy || !past.length" @click="travel('undo')">撤销</el-button>
        <el-button :disabled="busy || !future.length" @click="travel('redo')">重做</el-button>
        <el-button :disabled="busy || !dirty" @click="save">保存到本机</el-button>
        <el-button type="primary" :disabled="busy" @click="download">导出 .watchface</el-button>
      </div>
    </header>
    <p v-if="error" role="alert">{{ error }}</p><p v-if="message" role="status">{{ message }}</p>
    <fieldset v-if="model && edits" :disabled="busy" class="content">
      <aside class="slots">
        <h2>复杂功能位置</h2>
        <p class="muted">{{ changed ? `已修改 ${changed} 个位置` : '配置与原始表盘一致' }}{{ dirty ? ' · 尚未保存' : '' }}</p>
        <button v-for="entry in slots" :key="entry.key" :aria-pressed="selected === entry.key" class="slot" @click="selected = entry.key">
          <strong>{{ entry.label }}</strong><span>{{ slotName(entry.key) }}</span>
        </button>
        <p v-if="!slots.length" class="muted">此原生模板没有可编辑的复杂功能槽位。样式和照片资源会完整保留。</p>
      </aside>
      <section class="preview">
        <p class="eyebrow">原始表盘预览</p>
        <img v-if="preview" :src="preview" alt="导入文件中的原始 Apple Watch 表盘预览" /><p v-else>此文件未包含预览</p>
        <p class="muted">图片保留导入时的外观；复杂功能修改见右侧，最终效果以手表显示为准。</p>
      </section>
      <section class="properties">
        <label>表盘名称<input :value="edits.name" maxlength="200" @change="rename" /></label>
        <template v-if="slot">
          <h2>{{ slot.label }}</h2>
          <label>复杂功能<select :value="choice" aria-label="复杂功能" @change="choose(($event.target as HTMLSelectElement).value as NativeSelection)">
            <option value="original">{{ slot.originalName }}（保留原始配置）</option>
            <option value="off">关闭</option>
            <option v-for="id in slot.options" :key="id" :value="id">{{ systemComplication(id)?.name }}</option>
          </select></label>
          <div v-if="selectedItem" class="component-preview"><ComplicationBadge :item="selectedItem" :family="slot.family" :rectangular="slot.family === 'rectangular'" /><p>{{ selectedItem.name }} · 示例数据</p></div>
          <p v-if="selectedItem" class="muted">{{ selectedItem.note }}</p>
          <p v-if="choice === 'original' && slot.hasBinding && !slot.originalSystemId" class="muted">此组件尚未映射到组件库。原始绑定和参数会保留；只有选择替换或关闭时才会修改。</p>
          <p v-if="!slot.options.length && !slot.dateOnly" class="muted">此位置的兼容组件尚未确认，可以保留或关闭原有组件。</p>
          <el-button :disabled="choice === 'original'" @click="choose('original')">恢复此位置的原始配置</el-button>
        </template>
        <p class="muted preservation">未修改的样式、复杂功能参数、照片和未知资源均保留。原生文件不需要包含 Wristo 编辑信息。</p>
      </section>
    </fieldset>
    <ComplicationPicker v-if="slot && edits" :label="slot.label" :family="slot.family" :selected="choice" :options="slot.options" original :disabled="busy" @choose="value => { if (value !== 'custom') choose(value) }" />
    <p v-else-if="!error">正在解析原生表盘…</p>
  </main>
</template>
<style scoped>
.native-watchface { max-width: 1440px; padding: 32px 24px; margin: auto; color: var(--el-text-color-primary); }
header { display:flex; align-items:center; justify-content:space-between; gap:24px; margin:20px 0; } h1 { font-size:24px; overflow-wrap:anywhere; margin:8px 0; } h2 { font-size:17px; }
.actions { display:flex; flex-wrap:wrap; gap:8px; } .actions :deep(.el-button) { margin:0; }
.content { display:grid; grid-template-columns:240px minmax(280px,1fr) 300px; gap:24px; padding:0; border:0; min-width:0; }
.preview { background:#101214; color:#eee; border-radius:20px; padding:24px; text-align:center; } .preview img { max-width:100%; max-height:480px; object-fit:contain; } .preview .muted { color:#aeb4bc; }
.muted { color:var(--el-text-color-secondary); font-size:13px; line-height:1.7; } .eyebrow { font-size:11px; letter-spacing:.12em; }
.slot { display:flex; flex-direction:column; gap:6px; text-align:left; width:100%; margin:8px 0; padding:14px; border:1px solid var(--el-border-color); border-radius:10px; background:var(--el-bg-color); color:inherit; cursor:pointer; } .slot[aria-pressed=true] { border-color:var(--el-color-primary); background:var(--el-color-primary-light-9); } .slot span { font-size:12px; overflow-wrap:anywhere; }
label { display:grid; gap:8px; font-size:13px; margin-bottom:20px; } input, select { padding:10px; border:1px solid var(--el-border-color); border-radius:8px; color:inherit; background:var(--el-bg-color); width:100%; box-sizing:border-box; }
.component-preview { padding:20px; background:#111; color:#eee; border-radius:12px; margin:16px 0; display:grid; justify-items:center; font-size:12px; } .preservation { border-top:1px solid var(--el-border-color); padding-top:20px; margin-top:24px; }
@media(max-width:1000px) { .content { grid-template-columns:200px 1fr; } .properties { grid-column:1/-1; } header { align-items:flex-start; flex-direction:column; } } @media(max-width:600px) { .content { grid-template-columns:1fr; } }
</style>
