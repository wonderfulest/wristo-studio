<script setup lang="ts">
import FileDropZone from '@/components/common/FileDropZone.vue'
import { computed, ref } from 'vue'
import type { ModularDesign } from './modularDesign'
import { photoAppearance, photoComplications, type PhotoAppearance } from './photoAppearance'
import ComplicationPicker from './ComplicationPicker.vue'
import { systemComplications, supportsFamily } from './systemComplications'
import AppleFacePreview from './AppleFacePreview.vue'
const props = defineProps<{ design: ModularDesign; photoIndex: number; importing?: boolean; uploading: boolean }>()
const emit = defineEmits<{
  (e: 'add', event: Event): void
  (e: 'remove', index: number): void
  (e: 'move', index: number): void
  (e: 'select', index: number): void
  (e: 'import', event: Event): void
}>()
const appearance = computed(() => photoAppearance(props.design))
const zoom = ref(1)
const ambient = ref(false)
const menu = ref<'top' | 'bottom'>('top')
const options = systemComplications.filter(item => supportsFamily(item, 'inline')).map(item => item.id)
function choose(position: 'top' | 'bottom', value: PhotoAppearance['top']) {
  update(position, value)

}
function update<K extends keyof PhotoAppearance>(key: K, value: PhotoAppearance[K]) {
  props.design.photoAppearance = { ...appearance.value, [key]: value }
}
</script>
<template>
  <div class="photos-workspace">
    <aside class="photo-controls">
      <div class="mode-tabs" aria-label="预览模式">
        <button :aria-pressed="!ambient" @click="ambient = false">☀ 常亮预览</button>
        <button :aria-pressed="ambient" @click="ambient = true">◐ 息屏预览</button>
      </div>
      <h2>
        照片
        <span>{{ design.photos?.length || 0 }} / 10</span>
      </h2>
      <div class="photo-grid">
        <div v-for="(photo, index) in design.photos" :key="photo.id" class="photo-tile">
          <button class="thumbnail" :aria-pressed="photoIndex === index" @click="emit('select', index)"><img :src="photo.data" :alt="`照片 ${index + 1}`" /></button>
          <div class="photo-actions">
            <button :disabled="index === 0" aria-label="向前移动照片" @click="emit('move', index)">←</button>
            <button aria-label="删除照片" @click="emit('remove', index)">删除</button>
          </div>
        </div>
        <FileDropZone :disabled="uploading || (design.photos?.length || 0) >= 10"><label class="upload-tile" :class="{ disabled: uploading || (design.photos?.length || 0) >= 10 }">
          <span aria-hidden="true">＋</span>
          <small>{{ uploading ? '处理中…' : '添加照片' }}</small>
          <input aria-label="添加照片" type="file" accept="image/jpeg,image/png,image/webp" multiple :disabled="uploading || (design.photos?.length || 0) >= 10" @change="emit('add', $event)" />
        </label></FileDropZone>
      </div>
      <section class="configuration">
        <h2>表盘配置</h2>
        <label class="config-row">
          字体颜色
          <input aria-label="字体颜色" type="color" :value="appearance.color" @input="update('color', ($event.target as HTMLInputElement).value)" />
        </label>
        <label class="config-row">
          字体样式
          <select aria-label="字体样式" :value="appearance.font" @change="update('font', ($event.target as HTMLSelectElement).value as PhotoAppearance['font'])">
            <option value="modern">现代</option>
            <option value="rounded">圆润</option>
            <option value="classic">经典</option>
          </select>
        </label>
        <div v-for="position in ['top', 'bottom'] as const" :key="position" class="complication-control">
          <button class="config-row" :aria-expanded="menu === position" @click="menu = position">
            {{ position === 'top' ? '顶部复杂功能' : '底部复杂功能' }}
            <span>{{ photoComplications.find((item) => item.id === appearance[position])?.label }} ⌄</span>
          </button>

        </div>
      </section>
      <FileDropZone :disabled="importing"><label class="import-design">
        导入设计或 .watchface
        <input type="file" accept=".watchface,.wristomodular,.json" :disabled="importing" @change="emit('import', $event)" />
      </label></FileDropZone>
    </aside>
    <section class="photo-canvas" aria-label="Photos 表盘画布">
      <div class="canvas-label">
        <span>PHOTOS</span>
        <span>{{ ambient ? '息屏效果模拟' : '外观预览' }} · 示例数据</span>
      </div>
      <div class="canvas-scroll">
        <div class="canvas-sheet" :class="{ ambient }" :style="{ width: `${552 * zoom}px`, height: `${660 * zoom}px` }">
          <AppleFacePreview :design="design" :photo-index="photoIndex" :style="{ transform: `scale(${(552 / 308) * zoom})`, transformOrigin: 'top left' }" />
        </div>
      </div>
      <div class="canvas-footer">
        <div class="zoom">
          <button aria-label="缩小画布" :disabled="zoom <= 0.5" @click="zoom = Math.max(0.5, zoom - 0.25)">−</button>
          <button aria-label="重置缩放" @click="zoom = 1">{{ Math.round(zoom * 100) }}%</button>
          <button aria-label="放大画布" :disabled="zoom >= 1.5" @click="zoom = Math.min(1.5, zoom + 0.25)">＋</button>
        </div>
        <span>{{ design.photos?.length ? `照片 ${photoIndex + 1}` : '添加照片开始创作' }}</span>
      </div>
    </section>
    <aside class="photo-properties">
      <h2>设计属性</h2>
      <label class="name-label">
        设计名称
        <input v-model="design.name" maxlength="40" />
      </label>
      <section>
        <h2>使用说明</h2>
        <p>添加照片后，可切换预览、调整顺序，并设置时间外观与上下方信息。</p>
        <p>颜色、字体和复杂功能用于 Studio 外观预览，随设计保存与回导。原生 .watchface 目前使用系统默认外观；这些设置尚未映射到手表。</p>
        <p>息屏模式仅模拟亮度效果。健康数据为示例。</p>
      </section>
      <section>
        <h2>照片建议</h2>
        <p>支持 JPG、PNG、WebP，每张不超过 20 MB。照片会居中裁剪，建议为顶部时间留出空间。</p>
      </section>
    </aside>
    <ComplicationPicker v-if="menu" class="photo-picker" family="inline" :label="menu === 'top' ? '顶部' : '底部'" :selected="appearance[menu] === 'none' ? 'off' : appearance[menu]" :options="options" @choose="value => { if (value !== 'custom' && value !== 'original') choose(menu!, value === 'off' ? 'none' : value) }" />
  </div>
</template>
<style scoped>
.photo-picker { grid-column: 1 / -1; }
.photos-workspace {
  display: grid;
  grid-template-columns: 260px minmax(0, 1fr) 260px;
  min-height: calc(100vh - 150px);
  color: #333;
  font-size: 12px;
}
aside {
  background: #f7f7f7;
  padding: 20px;
}
button,
input,
select {
  font: inherit;
}
button {
  cursor: pointer;
}
button:disabled {
  opacity: 0.4;
  cursor: default;
}
button:focus-visible,
input:focus-visible,
select:focus-visible,
.upload-tile:focus-within {
  outline: 2px solid #24afe0;
  outline-offset: 3px;
}
h2 {
  font-size: 11px;
  font-weight: 600;
  margin: 22px 0 18px;
  text-transform: uppercase;
}
h2 span {
  float: right;
  color: #999;
  font-weight: 400;
}
.mode-tabs {
  display: flex;
  border-bottom: 1px solid #ddd;
  margin: -4px -10px 0;
}
.mode-tabs button {
  flex: 1;
  border: 0;
  border-bottom: 3px solid transparent;
  padding: 18px 0;
  background: none;
  color: #555;
}
.mode-tabs button[aria-pressed='true'] {
  color: #21a9d9;
  border-color: #21a9d9;
}
.photo-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
  min-height: 166px;
  align-content: start;
}
.upload-tile {
  position: relative;
  display: flex;
  height: 130px;
  align-items: center;
  justify-content: center;
  flex-direction: column;
  border: 2px dashed #999;
  border-radius: 9px;
  background: #fff;
  color: #888;
  cursor: pointer;
}
.upload-tile span {
  font-size: 32px;
}
.upload-tile small {
  margin-top: 8px;
}
.upload-tile input,
.import-design input {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  cursor: pointer;
}
.upload-tile.disabled {
  opacity: 0.4;
}
.thumbnail {
  padding: 0;
  border: 2px solid transparent;
  border-radius: 8px;
  overflow: hidden;
  display: block;
  width: 100%;
  height: 130px;
}
.thumbnail[aria-pressed='true'] {
  border-color: #24afe0;
}
.thumbnail img {
  width: 100%;
  height: 100%;
  object-fit: cover;
}
.photo-actions {
  display: flex;
  justify-content: space-between;
  margin-top: 5px;
}
.photo-actions button {
  border: 0;
  background: none;
  color: #777;
}
.configuration {
  border-top: 1px solid #ddd;
  margin-top: 28px;
  padding-top: 4px;
}
.config-row {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 8px;
  width: 100%;
  min-height: 40px;
  border: 0;
  background: none;
  padding: 0;
  text-align: left;
}
.config-row select {
  max-width: 110px;
  border: 0;
  background: transparent;
  color: #444;
}
.config-row input {
  width: 32px;
  height: 24px;
  padding: 0;
  border: 0;
  background: none;
}
.complication-control {
  position: relative;
}
.options {
  position: absolute;
  z-index: 5;
  top: 38px;
  right: 0;
  width: 180px;
  padding: 10px;
  background: white;
  border-radius: 10px;
  box-shadow: 0 3px 9px #0003;
  display: grid;
  gap: 8px;
}
.options button {
  display: flex;
  justify-content: space-between;
  align-items: center;
  min-height: 42px;
  padding: 9px;
  border: 1px solid #aaa;
  border-radius: 4px;
  background: #fff;
}
.options button[aria-pressed='true'] {
  border-color: #20b3e8;
  color: #20a8d9;
}
.options small {
  font-size: 10px;
  color: #888;
}
.import-design {
  display: block;
  position: relative;
  margin-top: 32px;
  color: #1687ac;
}
.photo-canvas {
  background: #e2e2e2;
  border-inline: 1px solid #d9d9d9;
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.canvas-label,
.canvas-footer {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 20px;
  color: #888;
  font-size: 11px;
}
.canvas-label {
  letter-spacing: 1px;
}
.canvas-scroll {
  flex: 1;
  overflow: auto;
  display: grid;
  place-items: center;
  padding: 32px;
  min-height: 420px;
}
.canvas-sheet {
  flex: none;
  background: black;
  box-shadow: 0 2px 9px #0006;
  overflow: hidden;
  transition: filter 0.2s;
}
.canvas-sheet :deep(.apple-face) {
  border-radius: 0;
}
.canvas-sheet.ambient {
  filter: brightness(0.35);
}
.canvas-footer {
  gap: 12px;
}
.zoom {
  display: flex;
  border-radius: 20px;
  overflow: hidden;
  background: #f7f7f7;
}
.zoom button {
  border: 0;
  background: none;
  color: #666;
  padding: 7px 10px;
}
.name-label {
  display: grid;
  gap: 10px;
  color: #777;
}
.name-label input {
  width: 100%;
  box-sizing: border-box;
  padding: 10px;
  border: 1px solid #ddd;
  border-radius: 5px;
  background: white;
  color: #333;
}
.photo-properties section {
  border-top: 1px solid #ddd;
  margin-top: 26px;
}
.photo-properties p {
  color: #777;
  line-height: 1.8;
  margin: 12px 0;
}
@media (max-width: 1100px) {
  .photos-workspace {
    grid-template-columns: 220px minmax(0, 1fr);
  }
  .photo-properties {
    grid-column: 1/-1;
    display: flex;
    gap: 32px;
  }
  .photo-properties section {
    margin: 0;
    border: 0;
    flex: 1;
  }
  .canvas-scroll {
    display: block;
  }
  .canvas-sheet {
    margin: auto;
  }
}
@media (max-width: 650px) {
  .photos-workspace {
    display: flex;
    flex-direction: column;
  }
  .photo-grid {
    grid-template-columns: repeat(auto-fill, minmax(90px, 1fr));
    min-height: 0;
  }
  .photo-properties {
    display: block;
  }
  .canvas-scroll {
    max-height: 600px;
  }
  .photo-controls {
    padding: 16px;
  }
}
</style>
