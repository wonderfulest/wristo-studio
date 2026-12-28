<template>
  <div class="templates">
    <div class="template-heading">
      <strong>{{ zh ? '选择模板' : 'Choose a template' }}</strong>
      <span v-if="selected" role="status" :title="selected.name">✓ {{ zh ? '已选' : 'Selected' }} {{ selected.name }}</span>
    </div>
    <p v-if="loading" role="status">{{ zh ? '正在加载模板…' : 'Loading templates…' }}</p>
    <template v-else>
      <div v-if="failed || !templates.length" class="notice">
        <span :role="failed ? 'alert' : 'status'">
          {{ failed ? (zh ? '云端模板加载失败。' : 'Cloud templates could not be loaded.') : (zh ? '暂无可用模板。' : 'No templates available.') }}
        </span>
        <el-button size="small" :disabled="disabled" @click="load">{{ zh ? '重试' : 'Retry' }}</el-button>
      </div>
      <div class="template-grid">
        <button v-for="item in templates" :key="item.designUid || item.name" type="button" :disabled="disabled"
          :aria-pressed="selected === item" @click="select(item)">
          <img v-if="item.image" :src="item.image" alt="" loading="lazy" />
          <span v-else class="placeholder" aria-hidden="true">{{ item.name.slice(0, 1) }}</span>
          <span class="template-name" :title="item.name">{{ item.name }}</span>
          <small v-if="item.file">{{ zh ? '内置模板 · 英文' : 'Built-in template · English' }}</small>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, ref } from 'vue'
import { designApi } from '@/api/wristo/design'

interface Template {
  designUid: string
  name: string
  image: string | null
  file?: File
}

const props = defineProps<{ modelValue: string; starter?: File; disabled: boolean; zh: boolean }>()
const emit = defineEmits<{ select: [name: string]; 'update:modelValue': [value: string]; 'update:starter': [value?: File] }>()
const templates = ref<Template[]>([])
const selected = computed(() => templates.value.find(item =>
  item.file ? props.starter === item.file : props.modelValue === item.designUid
))
const loading = ref(true)
const failed = ref(false)
const controller = new AbortController()

function select(item: Template) {
  emit('update:modelValue', item.designUid)
  emit('update:starter', item.file)
  emit('select', item.name)
}

// Reuse the WRT distributed with Studio so the empty catalog still has an editable example.
async function starterTemplate(): Promise<Template> {
  const [{ default: JSZip }, response] = await Promise.all([
    import('jszip'),
    fetch('/downloads/Wristo-Starter.zip', { signal: controller.signal })
  ])
  if (!response.ok) throw new Error('Starter download failed')
  const archive = await JSZip.loadAsync(await response.arrayBuffer())
  const wrt = archive.file('Wristo-Starter/Ember.wrt')
  if (!wrt) throw new Error('Missing starter project')
  const preview = await archive.file('Wristo-Starter/preview.png')?.async('base64')
  return {
    designUid: '',
    name: 'Ember',
    image: preview ? 'data:image/png;base64,' + preview : null,
    file: new File([await wrt.async('arraybuffer')], 'Ember.wrt')
  }
}

async function load() {
  loading.value = true
  failed.value = false
  templates.value = []
  emit('update:modelValue', '')
  emit('update:starter')
  try {
    const result = await designApi.getTemplateDesigns({ populate: 'cover,background' })
    if (result.code !== 0 || !Array.isArray(result.data)) throw new Error('Invalid template response')
    templates.value = result.data.filter(item => item.designUid).map(item => ({
      designUid: item.designUid,
      name: item.name || item.designUid,
      image: designApi.getDesignImageUrl(item) || item.background?.url || null
    }))
  } catch {
    failed.value = true
  }
  if (!templates.value.length && !controller.signal.aborted) {
    try {
      templates.value = [await starterTemplate()]
    } catch {
      // The catalog can be retried if the packaged example is unavailable too.
    }
  }
  loading.value = false
}

onMounted(load)
onBeforeUnmount(() => controller.abort())
</script>

<style scoped>
.notice { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 12px; }
.templates { min-width: 0; padding: 28px 34px 32px; color: var(--studio-text); }
.template-heading { display: flex; align-items: center; justify-content: space-between; gap: 12px; margin-bottom: 20px; font-size: 17px; }
.template-heading strong { flex-shrink: 0; }
.template-heading span, .template-name { overflow: hidden; white-space: nowrap; text-overflow: ellipsis; max-width: 100%; }
.template-heading span { color: var(--studio-primary); font-size: 13px; }
.template-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 14px; max-height: 368px; overflow: auto; overscroll-behavior: contain; scrollbar-width: thin; }
.template-grid button {
  position: relative; display: flex; flex-direction: column; align-items: center; justify-content: center;
  gap: 14px; min-height: 177px; padding: 12px; border-radius: 15px; border: 1px solid var(--studio-border);
  background: linear-gradient(var(--studio-surface-soft), var(--studio-surface));
  color: inherit; font: inherit; font-weight: 500; cursor: pointer;
}
.template-grid button:focus-visible { outline: 2px solid var(--studio-primary); outline-offset: -4px; }
.template-grid button:hover, .template-grid button[aria-pressed=true] { border-color: var(--studio-primary); }
.template-grid button[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--studio-primary); background: var(--studio-primary-soft); color: var(--studio-primary); }
.template-grid button[aria-pressed=true]::after {
  content: '✓'; position: absolute; right: 9px; top: 9px; width: 21px; line-height: 21px;
  border-radius: 50%; background: var(--studio-primary); color: var(--studio-surface);
}
img, .placeholder { width: min(100%, 108px); aspect-ratio: 1; object-fit: contain; border-radius: 50%; box-shadow: 0 5px 10px #13232724; }
.placeholder { display: grid; place-items: center; background: var(--studio-surface-soft); font-size: 28px; }
small { color: var(--studio-text-muted); font-size: 12px; }
@media(max-width: 840px) {
  .templates { padding: 20px; }
  .template-grid { max-height: 40vh; }
}
@media(max-width: 560px) {
  .template-grid { grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
  .template-grid button { min-height: 144px; gap: 10px; }
  img, .placeholder { width: min(100%, 86px); }
}
</style>
