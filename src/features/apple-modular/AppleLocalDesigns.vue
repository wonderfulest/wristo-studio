<script setup lang="ts">
import { ref, watch, onBeforeUnmount } from 'vue'
import { useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { listNativeFiles, readNativeWatchface, saveNativeWatchface } from './nativeWatchfaceImport'
import { decodeDesign } from './modularDesign'
import FileDropZone from '@/components/common/FileDropZone.vue'

defineProps<{ zh: boolean }>()
const user = useUserStore()
const router = useRouter()
const input = ref<HTMLInputElement>()
const busy = ref(false)
const error = ref('')
const files = ref<Array<{ id: string; name: string }>>([])
const drafts = ref<Array<{ id: string; name: string; template: string }>>([])
let generation = 0
watch(
  () => user.userInfo?.id,
  async (owner) => {
    const current = ++generation
    files.value = []
    drafts.value = []
    busy.value = false
    error.value = ''
    if (!owner) return
    const prefix = 'wristo.apple-modular.' + owner + '.draft.v1.'
    try {
      for (const key of Object.keys(localStorage)) {
        if (!key.startsWith(prefix) || key.slice(prefix.length).includes('.') || Number(localStorage.getItem(key + '.version')) > 0) continue
        try {
          const { id, name, template } = decodeDesign(localStorage.getItem(key) || '')
          if (key === prefix + id) drafts.value.push({ id, name, template })
        } catch {
          /* Leave unreadable drafts intact. */
        }
      }
      if (typeof indexedDB === 'undefined') return
      const result = await listNativeFiles(String(owner))
      if (current === generation) files.value = result
    } catch {
      if (current === generation) error.value = '无法读取本机设计，请检查浏览器存储权限'
    }
  },
  { immediate: true }
)
onBeforeUnmount(() => generation++)
async function openFile() {
  const file = input.value?.files?.[0]
  const owner = user.userInfo?.id
  if (!file || !owner || busy.value) return
  const current = generation
  busy.value = true
  error.value = ''
  try {
    const native = await readNativeWatchface(file)
    const { readModularWatchface } = await import('./nativeModularPackage')
    const design = await readModularWatchface(native.bytes).catch(() => null)
    if (current !== generation) return
    const id = await saveNativeWatchface(String(owner), file)
    if (current !== generation) return
    files.value.push({ id, name: file.name })
    if (design) {
      design.id = crypto.randomUUID()
      localStorage.setItem('wristo.apple-modular.' + owner + '.draft.v1.' + design.id, JSON.stringify(design))
      await router.push({ path: '/apple-watch/' + design.template, query: { new: design.id } })
    } else {
      await router.push({ path: '/apple-watch/imported', query: { native: id } })
    }
  } catch (e) {
    if (current === generation) error.value = e instanceof Error ? e.message : '导入失败'
  } finally {
    if (current === generation) busy.value = false
    if (input.value) input.value.value = ''
  }
}
</script>
<template>
  <FileDropZone :disabled="busy">
    <button :disabled="busy" @click="input?.click()">{{ busy ? (zh ? '正在导入…' : 'Importing…') : zh ? '导入 .watchface' : 'Import .watchface' }}</button>
    <input hidden ref="input" type="file" accept=".watchface" @change="openFile" />
  </FileDropZone>
  <p v-if="error" role="alert">{{ error }}</p>
  <details v-if="drafts.length || files.length">
    <summary v-if="zh">仅本机 · {{ drafts.length }} 个草稿，{{ files.length }} 个原始文件</summary>
    <summary v-else>On this device · {{ drafts.length }} drafts, {{ files.length }} original files</summary>
    <RouterLink v-for="d in drafts" :key="d.id" :to="{ path: '/apple-watch/' + d.template, query: { new: d.id } }">{{ zh ? '草稿' : 'Draft' }} · {{ d.name }}</RouterLink>
    <RouterLink v-for="f in files" :key="f.id" :to="{ path: '/apple-watch/imported', query: { native: f.id } }">{{ zh ? '原始文件' : 'Original' }} · {{ f.name }}</RouterLink>
  </details>
</template>
<style scoped>
button {
  cursor: pointer;
  background: var(--studio-surface-raised);
  color: inherit;
  padding: 9px 14px;
  border: 1px solid var(--studio-border);
  border-radius: 8px;
}
details,
p {
  flex-basis: 100%;
  overflow-wrap: anywhere;
}
summary {
  cursor: pointer;
}
a {
  display: block;
  padding: 8px;
  color: var(--studio-primary);
}
</style>
