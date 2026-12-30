<template>
  <div class="tools">
    <span role="status">{{ labels[status] }}</span>
    <button v-for="(title, i) in titles" :key="title" :disabled="disabled" @click="open(i)" :title="title" :aria-label="title"><component :is="toolIcons[i]" :size="17" /><span>{{ title }}</span></button>
    <button type="button" :aria-pressed="simulating" :disabled="disabled" @click="emit('toggle-simulation')" :aria-label="zh ? '动态预览' : 'Live preview'" :title="zh ? '动态预览' : 'Live preview'"><component :is="simulating ? Pause : Play" :size="16" /><span>{{ zh ? '动态预览' : 'Live preview' }}</span></button>
    <button type="button" :disabled="disabled" @click="emit('open-simulator')" :aria-label="zh ? '数据模拟器' : 'Data simulator'" :title="zh ? '数据模拟器' : 'Data simulator'"><SlidersHorizontal :size="16" /><span>{{ zh ? '数据模拟器' : 'Data simulator' }}</span></button>
    <div class="quick-insert">
      <button v-for="item in shortcuts" :key="item.type" type="button" :disabled="disabled"
        :title="t(item.label)" :aria-label="t(item.label)" :data-insert="item.type" @click="emit('insert', item.type)">
        <component :is="item.icon" :size="17" />
      </button>
    </div>
    <el-dialog v-model="visible" :title="titles[tab]" width="min(860px,92vw)" append-to-body destroy-on-close>
      <div class="contents" @keydown.stop @keydown.esc.prevent="visible = false">
        <p v-if="error" role="alert">{{ error }}</p>
        <template v-if="tab === 0">
          <p>{{ zh ? `本次编辑最多保留最近 ${MAX_HISTORY} 条记录，可通过重做返回。` : `Up to ${MAX_HISTORY} recent states are kept for this session. Use Redo to move forward.` }}</p>
          <div class="row">
            <el-button :disabled="disabled || !history.canUndo()" @click="history.undo()">{{ zh ? '撤销' : 'Undo' }}</el-button>
            <el-button :disabled="disabled || !history.canRedo()" @click="history.redo()">{{ zh ? '重做' : 'Redo' }}</el-button>
          </div>
          <div v-for="(row, i) in history.timeline" :key="row.index" class="row">
            <span>{{ row.index + 1 }} · {{ row.recordedAt && new Date(row.recordedAt).toLocaleTimeString() }} · {{ row.action || (zh ? '画布' : 'Canvas') }}</span>
            <el-button :disabled="!i || history.isRestoring || disabled" @click="restore(row.index)">{{ i ? (zh ? '恢复' : 'Restore') : zh ? '当前' : 'Current' }}</el-button>
          </div>
        </template>
        <template v-if="tab === 1">
          <p>{{ zh ? '当前画面的像素缩放预览，不模拟设备字体和固件。' : 'Scaled pixel previews of this frame. Device fonts and firmware are not emulated.' }}</p>
          <div class="grid">
            <figure :class="{ expanded: fullSize === frame.width }" v-for="frame in frames" :key="frame.width">
              <button class="preview" :aria-pressed="fullSize === frame.width" :title="zh ? '切换原始尺寸' : 'Toggle actual size'" @click="fullSize = fullSize === frame.width ? 0 : frame.width">
                <img :alt="String(frame.width)" :src="frame.url" :style="{ borderRadius: frame.width === frame.height ? '50%' : '0' }" />
              </button>
              <figcaption>{{ frame.width }} × {{ frame.height }}</figcaption>
            </figure>
          </div>
        </template>
        <template v-if="tab === 2">
          <p>{{ zh ? '保存在当前浏览器，复用时需保留原字体和资源。' : 'Stored in this browser. Keep original fonts and assets available.' }}</p>
          <div class="row">
            <el-input v-model="name" maxlength="48" :placeholder="zh ? '组件名称' : 'Component name'" />
            <el-button :disabled="!name.trim()" @click="save">{{ zh ? '保存选区' : 'Save selection' }}</el-button>
          </div>
          <div v-for="(part, i) in library" :key="i" class="row">
            <span>{{ part.name }} · {{ part.data.items.length }}</span>
            <el-button @click="insert(part.data)">{{ zh ? '插入' : 'Insert' }}</el-button>
            <el-button @click="remove(i)">{{ zh ? '删除' : 'Delete' }}</el-button>
          </div>
        </template>
      </div>
    </el-dialog>
  </div>
</template>
<script setup lang="ts">
import { Type, Square, Circle, Image as ImageIcon, Plus, History, PanelsTopLeft, Blocks, Play, Pause, SlidersHorizontal } from 'lucide-vue-next'
import { computed, ref, shallowRef } from 'vue'
import { useI18n } from '@/i18n'
import { MAX_HISTORY, useHistoryStore } from '@/stores/historyStore'
import { useCanvasStore } from '@/stores/canvasStore'
import { useDesignStore } from '@/stores/designStore'
import { captureSelection, pasteSelection, type SavedSelection } from '@/engine/managers/clipboardManager'
const emit = defineEmits<{ (event: 'insert', type: string): void; (event: 'toggle-simulation' | 'open-simulator'): void }>()
const props = defineProps<{ simulating?: boolean; status: string; owner: string; disabled: boolean }>()
const { locale, t } = useI18n()
const toolIcons = [History, PanelsTopLeft, Blocks]
const shortcuts = [
  { type: 'text', label: 'addElement.type.text', icon: Type },
  { type: 'rectangle', label: 'addElement.type.rectangle', icon: Square },
  { type: 'circle', label: 'addElement.type.circle', icon: Circle },
  { type: 'image', label: 'addElement.type.image', icon: ImageIcon },
  { type: '', label: 'panel.addElement', icon: Plus }
]
const zh = computed(() => locale.value.startsWith('zh'))
const labels = computed<Record<string, string>>(() =>
  zh.value
    ? { syncing: '正在保存到云端', failed: '云端保存失败，请重试', ready: '就绪', editing: '编辑中', saving: '正在保存到本地', local: '已保存到本地', cloud: '云端已保存', error: '本地保存失败' }
    : {
        syncing: 'Saving to cloud…',
        failed: 'Cloud save failed · retry Save',
        ready: 'Ready',
        editing: 'Editing',
        saving: 'Saving locally…',
        local: 'Saved locally',
        cloud: 'Saved to cloud',
        error: 'Local save failed'
      }
)
const titles = computed(() => (zh.value ? ['历史版本', '多尺寸预览', '我的组件'] : ['History', 'Screen sizes', 'My components']))
const history = useHistoryStore(),
  canvasStore = useCanvasStore(),
  design = useDesignStore()
const visible = ref(false),
  tab = ref(0),
  error = ref(''),
  name = ref('')
const fullSize = ref(0)
const frames = ref<{ width: number; height: number; url: string }[]>([])
type Part = { name: string; data: SavedSelection }
const library = shallowRef<Part[]>([])
let libraryRevision: string | null = null
const key = computed(() => 'studio:components:v1:' + props.owner)
function open(i: number) {
  tab.value = i
  visible.value = true
  error.value = ''
  fullSize.value = 0
  frames.value = []
  library.value = []
  try {
    if (i === 2) {
      libraryRevision = localStorage.getItem(key.value)
      const parts = JSON.parse(libraryRevision || '[]')
      if (!Array.isArray(parts) || parts.some((part) => !Array.isArray(part?.data?.items) || !part.data.center || !Array.isArray(part.data.groups))) {
        throw Error('Invalid component library')
      }
      library.value = parts
    }
    if (i !== 1) return
    const canvas = canvasStore.canvas
    if (!canvas) throw Error('Canvas unavailable')
    const { width, height } = design.designSpec
    const zoom = canvas.getZoom()
    const [, , , , left, top] = canvas.viewportTransform
    frames.value = [454, 416, 390, 360, 260, 240].map((size) => {
      const image = canvas.toCanvasElement(size / (width * zoom), { left, top, width: width * zoom, height: height * zoom })
      return { width: image.width, height: image.height, url: image.toDataURL() }
    })
  } catch (e) {
    error.value = String(e)
  }
}
async function restore(index: number) {
  if (await history.jumpBack(index)) visible.value = false
  else error.value = 'Restore failed'
}
function commit(parts: Part[]) {
  if (localStorage.getItem(key.value) !== libraryRevision) throw Error(zh.value ? '组件库已更改，请重新打开。' : 'Library changed in another tab. Reopen My components.')
  const encoded = JSON.stringify(parts)
  localStorage.setItem(key.value, encoded)
  libraryRevision = encoded
  library.value = parts
}
function save() {
  try {
    const data = captureSelection()
    if (!data) throw Error(zh.value ? '请先选中图层' : 'Select layers first')
    if (JSON.stringify(data).includes('blob:')) throw Error('Temporary assets cannot be reused')
    commit([{ name: name.value.trim(), data }, ...library.value])
    name.value = ''
    error.value = ''
  } catch (e) {
    error.value = String(e)
  }
}
function remove(index: number) {
  if (!window.confirm(zh.value ? '删除组件？' : 'Delete component?')) return
  try {
    commit(library.value.filter((_, i) => i !== index))
  } catch (e) {
    error.value = String(e)
  }
}
function insert(data: SavedSelection) {
  if (props.disabled || history.isRestoring) return
  pasteSelection(structuredClone(data))
  visible.value = false
}
</script>
<style scoped>
.tools,
.row {
  display: flex;
  align-items: center;
  gap: 10px;
  flex-wrap: wrap;
}
.tools {
  justify-content: center;
  padding: 4px;
  background: var(--studio-surface);
  border-bottom: 1px solid var(--studio-border);
  font-size: 12px;
}
.tools span {
  color: var(--el-text-color-secondary);
}
button {
  background: transparent;
  color: inherit;
  border: none;
  border-radius: 5px;
  padding: 5px 9px;
  cursor: pointer;
}
button[aria-pressed='true'] {
  background: var(--el-color-primary-light-9);
  color: var(--studio-primary);
}
button:disabled {
  opacity: 0.55;
  cursor: default;
}
button:not(:disabled):hover {
  background: var(--el-fill-color);
}
.contents {
  max-height: 62vh;
  overflow: auto;
}
.row {
  padding: 8px;
  border-bottom: 1px solid var(--studio-border);
}
.row span,
.row .el-input {
  flex: 1;
}
.grid {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(210px, 1fr));
  gap: 14px;
  text-align: center;
}
.preview {
  padding: 0;
  max-width: 100%;
}
.expanded {
  grid-column: 1 / -1;
  overflow: auto;
}
.expanded img {
  max-width: none;
}
figure {
  margin: 0;
}
img {
  max-width: 100%;
  background: black;
}
[role='alert'] {
  color: var(--el-color-danger);
}
</style>
