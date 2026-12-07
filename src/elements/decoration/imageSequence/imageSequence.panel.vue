<template>
  <div class="sequence-panel">
    <p>{{ t('imageSequence.hint') }}</p>
    <FileDropZone :disabled="busy"><input ref="input" type="file" accept="image/png,.png" multiple hidden :disabled="busy" @change="importFrames" />
    <el-button :loading="busy" @click="input?.click()">{{ t('imageSequence.import') }}</el-button></FileDropZone>
    <el-alert v-if="error" :title="error" type="error" :closable="false" />
    <div class="preview-controls">
      <el-button size="small" @click="control('play')">{{ t('imageSequence.play') }}</el-button>
      <el-button size="small" @click="control('pause')">{{ t('imageSequence.pause') }}</el-button>
      <el-button size="small" @click="control('step')">{{ t('imageSequence.step') }}</el-button>
    </div>
    <el-form label-position="top">
      <el-form-item :label="t('elementSettings.angle')">
        <el-input-number :model-value="Number(model.rotation ?? 0)" :min="-360" :max="360" @change="(value: any) => props.applyPatch?.({ rotation: Number(value) })" />
      </el-form-item>
      <el-form-item :label="t('imageSequence.interval')">
        <el-input-number :model-value="playback.frameDurationMs" :min="125" :max="60000" :precision="0" :step="125" @change="(value: any) => setPlayback({ frameDurationMs: value ?? 125 })" />
      </el-form-item>
      <el-form-item :label="t('imageSequence.loop')"><el-switch :model-value="playback.loop" @change="(value: any) => setPlayback({ loop: Boolean(value) })" /></el-form-item>
      <el-form-item :label="t('imageSequence.restart')"><el-switch :model-value="playback.restartOnWake" @change="(value: any) => setPlayback({ restartOnWake: Boolean(value) })" /></el-form-item>
      <el-form-item :label="t('imageSequence.ambient')">
        <el-select :model-value="playback.ambientMode" @change="(value: any) => setPlayback({ ambientMode: value })">
          <el-option value="static" :label="t('imageSequence.static')" /><el-option value="hide" :label="t('imageSequence.hide')" />
        </el-select>
      </el-form-item>
      <el-form-item v-if="playback.ambientMode === 'static'" :label="t('imageSequence.ambientFrame')">
        <el-input-number :model-value="playback.ambientFrameIndex + 1" :min="1" :max="Math.max(1, items.length)" :precision="0" @change="(value: any) => setPlayback({ ambientFrameIndex: (value ?? 1) - 1 })" />
      </el-form-item>
    </el-form>
    <div v-for="(item, index) in items" :key="item.id" class="frame-row">
      <img :src="item.imageUrl" :alt="String(index + 1)" /><span>{{ index + 1 }}</span>
      <el-button size="small" :disabled="index === 0" :aria-label="t('imageSequence.up')" @click="move(index, -1)">↑</el-button>
      <el-button size="small" :disabled="index === items.length - 1" :aria-label="t('imageSequence.down')" @click="move(index, 1)">↓</el-button>
      <el-button size="small" :aria-label="t('imageSequence.remove')" @click="remove(index)">×</el-button>
    </div>
  </div>
</template>
<script setup lang="ts">
import FileDropZone from '@/components/common/FileDropZone.vue'
import { computed, ref, onBeforeUnmount } from 'vue'
import { nanoid } from 'nanoid'
import { useI18n } from '@/i18n'
import { useCanvasStore } from '@/stores/canvasStore'
import { createLocalProjectAsset } from '@/engine/services/localProjectAsset'
import { collectDynamicImageImportFiles } from '../dynamicImage/dynamicImage.quickImport'
import { DEFAULT_SEQUENCE_PLAYBACK, naturalFrameOrder } from './imageSequence.model'
import { validateImageSequenceAssets } from './imageSequence.assets'
import { controlImageSequencePreview } from './imageSequence.preview'
import type { ImageSequenceItem, ImageSequencePlayback } from '@/types/elements/imageSequence'
const props = defineProps<{ config?: any; element?: any; applyPatch?: (patch: Record<string, any>) => Promise<void> | void }>()
const { t } = useI18n()
const model = computed(() => props.config ?? props.element ?? {})
const items = computed<ImageSequenceItem[]>(() => model.value.items ?? [])
const playback = computed<ImageSequencePlayback>(() => ({ ...DEFAULT_SEQUENCE_PLAYBACK, ...model.value.playback }))
const input = ref<HTMLInputElement>()
const busy = ref(false)
const error = ref('')
let disposed = false
onBeforeUnmount(() => { disposed = true })
const setPlayback = (patch: Partial<ImageSequencePlayback>) => props.applyPatch?.({ playback: { ...playback.value, ...patch } })
function control(command: 'play' | 'pause' | 'step') {
  const element = useCanvasStore().canvas?.getObjects().find((item: any) => item.id === model.value.id)
  if (element) controlImageSequencePreview(element, command)
}
function commit(next: ImageSequenceItem[]) {
  const ambientId = items.value[playback.value.ambientFrameIndex]?.id
  return props.applyPatch?.({ items: next, playback: { ...playback.value, ambientFrameIndex: Math.max(0, next.findIndex(item => item.id === ambientId)) } })
}
function move(index: number, offset: number) { const next = [...items.value]; [next[index], next[index + offset]] = [next[index + offset], next[index]]; void commit(next) }
function remove(index: number) { void commit(items.value.filter((_, i) => i !== index)) }
async function importFrames(event: Event) {
  const target = event.target as HTMLInputElement
  const files = naturalFrameOrder(Array.from(target.files ?? [])); target.value = ''
  if (!files.length) return
  busy.value = true; error.value = ''
  try {
    if (files.some(file => !/\.png$/i.test(file.name))) throw new Error(t('imageSequence.pngOnly'))
    if (items.value.length + files.length > 256) throw new Error(t('imageSequence.limit'))
    await validateImageSequenceAssets([{ eleType: 'imageSequence', items: files.map((_, index) => ({ imageUrl: String(index) })) }], async index => files[Number(index)])
    const collected = await collectDynamicImageImportFiles(files)
    if (collected.errors.length) throw new Error(t('imageSequence.readFailed'))
    const first = collected.files[0]
    let width = first.width, height = first.height
    if (items.value.length) {
      const image = await new Promise<HTMLImageElement>((resolve, reject) => { const img = new Image(); img.onload = () => resolve(img); img.onerror = reject; img.src = items.value[0].imageUrl })
      width = image.naturalWidth; height = image.naturalHeight
    }
    if (collected.files.some(file => file.width !== width || file.height !== height)) throw new Error(t('imageSequence.dimensions'))
    if (disposed) return
    const next = files.map(file => {
      const asset = createLocalProjectAsset(file, 'image')
      const imageUrl = asset?.file?.previewUrl || asset?.file?.url
      if (!imageUrl) throw new Error(t('imageSequence.readFailed'))
      return { id: nanoid(), imageUrl, assetId: asset!.id }
    })
    await props.applyPatch?.({ items: [...items.value, ...next], ...(!items.value.length ? { width, height } : {}) })
  } catch (cause) { error.value = cause instanceof Error ? cause.message : t('imageSequence.readFailed') }
  finally { busy.value = false }
}
</script>
<style scoped>
.sequence-panel { display: grid; gap: 12px; }
.sequence-panel p { color: var(--el-text-color-secondary); line-height: 1.5; margin: 0; }
.frame-row { display: flex; align-items: center; gap: 6px; padding: 6px; border: 1px solid var(--el-border-color); border-radius: 6px; }
.frame-row img { width: 48px; height: 48px; object-fit: contain; }
.frame-row span { flex: 1; }
.frame-row .el-button { margin: 0; }
.preview-controls { display: flex; }
</style>
