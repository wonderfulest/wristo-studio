<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useRouter } from 'vue-router'
const router = useRouter()
import { buildModularWatchface, readModularWatchface } from './nativeModularPackage'
import { renderModularPreview } from './modularPreview'
import { createDesign, decodeDesign, exportDesign, labels, symbolText, symbols, type Position } from './modularDesign'
const props = defineProps<{ newDesignKey?: string; initialName?: string }>()
const message = ref('')
const exporting = ref(false)
const zoom = ref(1)
const design = ref(createDesign())
const draftKey = () => `wristo.apple-modular.draft.v1.${design.value.id}`
watch(
  () => props.newDesignKey,
  () => {
    try {
      const id = props.newDesignKey || localStorage.getItem('wristo.apple-modular.latest')
      const saved = id ? localStorage.getItem(`wristo.apple-modular.draft.v1.${id}`) : null
      if (saved) design.value = decodeDesign(saved)
      else {
        design.value = createDesign()
        if (props.initialName?.trim()) design.value.name = props.initialName.trim().slice(0, 40)
        if (props.newDesignKey && /^[0-9a-f-]{36}$/i.test(props.newDesignKey)) design.value.id = props.newDesignKey
      }
    } catch {
      message.value = '本地草稿无法读取，请导入备份；原草稿未覆盖。'
    }
  },
  { immediate: true }
)
const selected = ref<Position>('center')
const slot = computed(() => design.value.slots.find((s) => s.position === selected.value)!)
function save() {
  try {
    const raw = exportDesign(design.value)
    localStorage.setItem(draftKey(), raw)
    localStorage.setItem('wristo.apple-modular.latest', design.value.id)
    design.value = decodeDesign(raw)
    void router.replace({ path: '/apple-watch/modular', query: { new: design.value.id } })
    message.value = '草稿已保存在当前浏览器'
  } catch (e) {
    message.value = String(e)
  }
}
async function download() {
  if (exporting.value) return
  exporting.value = true
  try {
    const exported = decodeDesign(exportDesign(design.value))
    const bytes = await buildModularWatchface(exported, await renderModularPreview(exported))
    design.value = exported
    const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: 'application/vnd.apple.watchface' }))
    const a = document.createElement('a')
    a.href = url
    a.download = `Modular-${exported.id}.watchface`
    a.click()
    setTimeout(() => URL.revokeObjectURL(url), 1000)
    message.value = '已导出 .watchface，包含五个槽位绑定、设计配置和预览。当前为本地开发版，系统回导与真机兼容性尚未验证。'
  } catch (e) {
    message.value = String(e)
  } finally {
    exporting.value = false
  }
}
async function load(event: Event) {
  const input = event.target as HTMLInputElement
  try {
    const file = input.files?.[0]
    if (file) {
      if (/\.watchface$/i.test(file.name)) {
        design.value = await readModularWatchface(await file.arrayBuffer())
      } else {
        if (file.size > 16384) throw new Error('设计文件超过 16 KB')
        design.value = decodeDesign(await file.text())
      }
      save()
      message.value = '已导入设计'
    }
  } catch (e) {
    message.value = String(e)
  }
  input.value = ''
}
function duplicate() {
  design.value = { ...decodeDesign(JSON.stringify(design.value)), id: crypto.randomUUID(), revision: crypto.randomUUID(), name: `${design.value.name.slice(0, 30)} 副本` }
  save()
  message.value = '副本使用独立设计 ID，不会覆盖原表盘'
}
</script>
<template>
  <main class="modular-editor">
    <header>
      <div>
        <p class="eyebrow">
          <RouterLink to="/apple-watch/templates">APPLE WATCH / 模板</RouterLink>
          / CANVAS
        </p>
        <h1>Modular</h1>
        <p>选择固定位置，设计你的复杂功能。</p>
      </div>
      <div class="actions">
        <button @click="save">保存草稿</button>
        <button @click="duplicate">另存副本</button>
        <button class="primary" :disabled="exporting" @click="download">{{ exporting ? '正在导出…' : '导出 .watchface' }}</button>
      </div>
    </header>
    <div class="workspace">
      <aside>
        <h2>表盘模板</h2>
        <button class="template">Modular · 模块</button>
        <p>系统时间和布局固定。颜色最终效果受系统配色影响。</p>
        <h2>复杂功能位置</h2>
        <button v-for="s in design.slots" :key="s.position" :class="{ active: selected === s.position }" @click="selected = s.position">
          {{ labels[s.position] }}
          <small>{{ s.kind === 'text' ? '文字' : s.kind === 'symbol' ? '符号' : '静态进度' }}</small>
        </button>
        <label class="import">
          导入设计
          <input type="file" accept=".watchface,.wristomodular,.json" @change="load" />
        </label>
      </aside>
      <section class="preview-area" aria-label="Modular 布局示意">
        <div class="watch-frame" :style="{ width: `${308 * zoom}px`, height: `${368 * zoom}px` }">
          <div class="watch" :style="{ transform: `scale(${zoom})`, transformOrigin: 'top left' }">
            <div class="system-time">
              <small>周日 06</small>
              <strong>10:09</strong>
            </div>
            <button
              v-for="s in design.slots"
              :key="s.position"
              :class="['slot', s.position, { selected: selected === s.position }]"
              :style="{ color: s.color }"
              :aria-label="`编辑${labels[s.position]}`"
              @click="selected = s.position">
              <span v-if="s.kind === 'symbol'" class="symbol">{{ symbolText[s.symbol] }}</span>
              <template v-else>
                <small>{{ s.title }}</small>
                <strong>{{ s.kind === 'progress' ? `${Math.round(s.progress * 100)}%` : s.text }}</strong>
                <progress v-if="s.kind === 'progress'" :value="s.progress" max="1" />
              </template>
            </button>
          </div>
        </div>
        <div class="zoom">
          <button aria-label="缩小画布" @click="zoom = Math.max(0.75, zoom - 0.25)">−</button>
          <span>{{ Math.round(zoom * 100) }}%</span>
          <button aria-label="放大画布" @click="zoom = Math.min(1.5, zoom + 0.25)">＋</button>
        </div>
        <p>布局示意 · 字体与裁切以手表实显为准</p>
      </section>
      <aside class="properties">
        <h2>{{ labels[selected] }}</h2>
        <label>
          设计名称
          <input v-model="design.name" maxlength="40" />
        </label>
        <label>
          内容类型
          <select v-model="slot.kind">
            <option value="text">文字</option>
            <option value="symbol">符号</option>
            <option value="progress">静态进度</option>
          </select>
        </label>
        <label v-if="slot.kind !== 'symbol'">
          标题
          <input v-model="slot.title" maxlength="20" />
        </label>
        <label v-if="slot.kind === 'text'">
          文字
          <input v-model="slot.text" maxlength="40" />
        </label>
        <label v-if="slot.kind === 'symbol'">
          符号
          <select v-model="slot.symbol">
            <option v-for="s in symbols" :key="s" :value="s">{{ symbolText[s] }}</option>
          </select>
        </label>
        <label v-if="slot.kind === 'progress'">
          进度 {{ Math.round(slot.progress * 100) }}%
          <input v-model.number="slot.progress" type="range" min="0" max="1" step="0.01" />
        </label>
        <label>
          Color 1
          <input v-model="slot.color" type="color" />
        </label>
        <p v-if="slot.kind === 'progress'">这是手动设置的进度，不代表实时健康数据。</p>
      </aside>
    </div>
    <p class="status" role="status">{{ message }}</p>
    <footer>
      <strong>原生表盘导出 · 本地开发版</strong>
      <p>导出包含 Modular 系统布局、五个 Wristo 复杂功能绑定、当前设计配置与预览图；可重新导入 Studio 继续编辑。复杂功能运行需要 Wristo 手表端支持，当前版本尚未完成系统回导与真机兼容性验收。</p>
    </footer>
  </main>
</template>
<style scoped>
.modular-editor {
  min-height: 100vh;
  background: #f4f5f7;
  color: #20272c;
  font:
    14px -apple-system,
    BlinkMacSystemFont,
    sans-serif;
  padding: 28px;
  box-sizing: border-box;
}
header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  margin-bottom: 28px;
}
h1 {
  font-size: 32px;
  margin: 4px 0;
}
h2 {
  font-size: 14px;
  margin: 8px 0 18px;
}
.eyebrow {
  font-size: 11px;
  letter-spacing: 2px;
  color: #527783;
}
p {
  color: #66727d;
  line-height: 1.6;
}
.actions {
  display: flex;
  gap: 8px;
}
button,
input,
select {
  font: inherit;
}
button {
  cursor: pointer;
  border: 1px solid #d6dee3;
  background: white;
  border-radius: 9px;
  padding: 12px;
  color: inherit;
}
.primary {
  background: #155e75;
  color: white;
  border-color: #155e75;
}
.workspace {
  display: grid;
  grid-template-columns: 220px minmax(300px, 1fr) 250px;
  background: white;
  border: 1px solid #e1e5e9;
  border-radius: 18px;
  overflow: hidden;
}
aside {
  padding: 22px;
}
aside button {
  display: flex;
  justify-content: space-between;
  width: 100%;
  margin-bottom: 9px;
}
aside small {
  color: #66727d;
}
.active,
.template {
  background: #e8f4f6;
  border-color: #89b8c5;
}
.zoom {
  display: flex;
  align-items: center;
  gap: 12px;
  margin-top: 20px;
}
.zoom button {
  padding: 6px 12px;
}
.eyebrow a {
  color: inherit;
  text-decoration: none;
}
.preview-area {
  background: #e9edf0;
  display: flex;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  padding: 36px;
  overflow: auto;
}
.watch {
  width: 290px;
  height: 350px;
  border: 9px solid #42494e;
  border-radius: 60px;
  background: #050606;
  position: relative;
  box-shadow: 0 18px 35px #18242c20;
}
.system-time {
  position: absolute;
  top: 24px;
  right: 22px;
  color: white;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.system-time strong {
  font-size: 53px;
  font-weight: 400;
}
.system-time small {
  color: #fb7185;
  font-size: 16px;
}
.slot {
  position: absolute;
  background: transparent;
  border: 1px dashed #ffffff30;
  border-radius: 50%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 4px;
  width: 72px;
  height: 72px;
  padding: 6px;
  overflow: hidden;
}
.slot.selected {
  outline: 2px solid #38bdf8;
  outline-offset: 3px;
}
.slot small {
  font-size: 10px;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
}
.slot strong {
  font-size: 15px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.slot.center {
  top: 135px;
  left: 18px;
  width: 254px;
  height: 98px;
  border-radius: 10px;
  align-items: flex-start;
  padding: 12px;
  box-sizing: border-box;
}
.slot.center strong {
  font-size: 23px;
}
.slot.center small {
  font-size: 14px;
}
.topLeft {
  top: 29px;
  left: 20px;
}
.bottomLeft {
  bottom: 21px;
  left: 20px;
}
.bottomCenter {
  bottom: 21px;
  left: 109px;
}
.bottomRight {
  bottom: 21px;
  right: 20px;
}
.symbol {
  font-size: 30px;
}
progress {
  width: 100%;
  accent-color: currentColor;
  height: 6px;
}
.properties label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  margin-bottom: 20px;
}
input,
select {
  padding: 10px;
  border: 1px solid #ccd5dc;
  border-radius: 7px;
  box-sizing: border-box;
  min-width: 0;
}
input[type='color'] {
  width: 100%;
  height: 42px;
  padding: 4px;
}
.import {
  display: block;
  margin-top: 24px;
}
.import input {
  width: 100%;
  font-size: 11px;
  margin-top: 8px;
}
.status {
  min-height: 24px;
}
footer {
  max-width: 850px;
}
li {
  margin: 10px 0;
}
@media (max-width: 950px) {
  .workspace {
    grid-template-columns: 180px 1fr;
  }
  .properties {
    grid-column: 1/-1;
    display: grid;
    grid-template-columns: repeat(2, 1fr);
    gap: 16px;
  }
  .properties h2 {
    grid-column: 1/-1;
  }
  header {
    align-items: flex-start;
    flex-direction: column;
  }
}
@media (max-width: 580px) {
  .modular-editor {
    padding: 16px;
  }
  .workspace {
    display: flex;
    flex-direction: column;
  }
  aside {
    padding: 18px;
  }
  .preview-area {
    padding: 28px 5px;
  }
  .properties {
    display: block;
  }
  .actions {
    flex-wrap: wrap;
  }
}
</style>
