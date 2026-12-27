<template>
  <div class="templates">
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
          :aria-pressed="item.file ? starter === item.file : modelValue === item.designUid" @click="select(item)">
          <img v-if="item.image" :class="{ round: item.file }" :src="item.image" alt="" loading="lazy" />
          <span v-else class="placeholder" aria-hidden="true">{{ item.name.slice(0, 1) }}</span>
          <span>{{ item.name }}</span>
          <small v-if="item.file">{{ zh ? '内置模板 · 英文' : 'Built-in template · English' }}</small>
        </button>
      </div>
    </template>
  </div>
</template>

<script setup lang="ts">
import { onBeforeUnmount, onMounted, ref } from 'vue'
import { designApi } from '@/api/wristo/design'

interface Template {
  designUid: string
  name: string
  image: string | null
  file?: File
}

defineProps<{ modelValue: string; starter?: File; disabled: boolean; zh: boolean }>()
const emit = defineEmits<{ 'update:modelValue': [value: string]; 'update:starter': [value?: File] }>()
const templates = ref<Template[]>([])
const loading = ref(true)
const failed = ref(false)
const controller = new AbortController()

function select(item: Template) {
  emit('update:modelValue', item.designUid)
  emit('update:starter', item.file)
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
.template-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(min(110px, 100%), 1fr)); gap: 10px; max-height: 355px; overflow: auto; padding: 3px; }
.template-grid button { display: grid; gap: 7px; justify-items: center; align-content: start; background: var(--studio-surface); border: 1px solid var(--studio-border); border-radius: 9px; padding: 10px; color: var(--studio-text); font: inherit; font-size: 12px; cursor: pointer; overflow-wrap: anywhere; }
.template-grid button:hover, .template-grid button[aria-pressed=true] { border-color: var(--studio-primary); }
.template-grid button[aria-pressed=true] { box-shadow: inset 0 0 0 1px var(--studio-primary); background: var(--studio-primary-soft); }
.template-grid button:only-child img { width: min(100%, 204px); height: auto; aspect-ratio: 1; }
img.round { border-radius: 50%; }
img, .placeholder { width: 88px; height: 88px; object-fit: contain; }
.placeholder { display: grid; place-items: center; background: var(--studio-surface-soft); font-size: 28px; border-radius: 50%; }
small { color: var(--studio-text-muted); font-size: 12px; }
</style>
