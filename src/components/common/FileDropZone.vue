<template>
  <div ref="root" class="file-drop-zone" :class="{ 'is-dragging': dragging, 'is-disabled': disabled }"
    :aria-disabled="disabled" @dragenter.prevent.stop="enter" @dragover.prevent.stop="over"
    @dragleave.prevent.stop="leave" @drop.prevent.stop="drop" @change="error = ''">
    <slot />
    <p class="file-drop-hint">{{ zh ? '拖拽文件到这里，或点击选择' : 'Drop files here, or click to choose' }}</p>
    <p v-if="error" class="file-drop-error" role="alert">{{ error }}</p>
  </div>
</template>
<script setup lang="ts">
import { computed, ref, watch } from 'vue'
import { useI18n } from '@/i18n'
const props = defineProps<{ disabled?: boolean }>()
const { locale } = useI18n()
const zh = computed(() => String(locale.value).startsWith('zh'))
const root = ref<HTMLElement>()
const dragging = ref(false)
const error = ref('')
let depth = 0
const input = () => root.value?.querySelector<HTMLInputElement>('input[type="file"]:not([webkitdirectory])')
const blocked = () => props.disabled || !input() || input()!.disabled
const reset = () => { depth = 0; dragging.value = false }
watch(() => props.disabled, reset)
function enter(event: DragEvent) {
  if (!event.dataTransfer?.types.includes('Files') || blocked()) return
  depth++
  dragging.value = true
}
function over(event: DragEvent) {
  if (event.dataTransfer) event.dataTransfer.dropEffect = blocked() ? 'none' : 'copy'
}
function leave() {
  depth = Math.max(0, depth - 1)
  dragging.value = depth > 0
}
function drop(event: DragEvent) {
  reset()
  if (blocked()) return
  const transfer = event.dataTransfer
  const target = input()!
  if (!transfer?.files.length) return
  if (Array.from(transfer.items ?? []).some(item => item.webkitGetAsEntry?.()?.isDirectory)) {
    error.value = zh.value ? '请拖入文件；文件夹请使用选择文件夹按钮。' : 'Drop files; use the folder picker for folders.'
    return
  }
  if (!target.multiple && transfer.files.length > 1) {
    error.value = zh.value ? '请一次选择一个文件。' : 'Please choose one file at a time.'
    return
  }
  // Use the existing input and change handler so import validation and state stay shared.
  error.value = ''
  target.files = transfer.files
  target.dispatchEvent(new Event('change', { bubbles: true }))
}
</script>
<style scoped>
.file-drop-zone { border: 1px dashed var(--el-border-color, #cbd5e1); border-radius: 10px; padding: 16px; transition: border-color .15s, background-color .15s; min-width: 0; }
.file-drop-zone.is-dragging { border-color: var(--el-color-primary, #0e7474); background: var(--el-color-primary-light-9, #edf8f7); }
.file-drop-zone.is-disabled { opacity: .6; }
.file-drop-hint { margin: 10px 0 0; color: var(--el-text-color-secondary, #64748b); font-size: 12px; line-height: 1.5; }
.file-drop-error { margin: 8px 0 0; color: var(--el-color-danger, #dc2626); font-size: 12px; }
</style>
