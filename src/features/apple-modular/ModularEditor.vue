<script setup lang="ts">
import { appleConfirm } from './appleConfirm'
import { useElementSize } from '@vueuse/core'
import QrcodeVue from 'qrcode.vue'
import { Pencil, QrCode, ChevronLeft, Undo2, Redo2, FolderOpen, CloudUpload, Copy, Download, PanelsTopLeft, SlidersHorizontal, FileUp } from 'lucide-vue-next'
import FileDropZone from '@/components/common/FileDropZone.vue'
import { computed, onBeforeUnmount, ref, watch } from 'vue'
import { onBeforeRouteLeave, onBeforeRouteUpdate, useRouter } from 'vue-router'
import { useUserStore } from '@/stores/user'
import { appleDesignApi } from './appleDesignApi'
import { readNativeWatchface, saveNativeWatchface } from './nativeWatchfaceImport'
import { buildModularWatchface, readModularWatchface } from './nativeModularPackage'
import { renderModularPreview } from './modularPreview'
import { createDesign, decodeDesign, exportDesign, labels, symbolText, symbols, type Position } from './modularDesign'
import { supportsPosition, systemComplication, systemComplications, type SystemComplication } from './systemComplications'
import ComplicationPicker from './ComplicationPicker.vue'
import PhotosWorkspace from './PhotosWorkspace.vue'
import ProductSubmission from './ProductSubmission.vue'
import AppleFacePreview from './AppleFacePreview.vue'
import { appleTemplate, slotDefinition, type TemplateID } from './appleTemplates'
const router = useRouter()
const user = useUserStore()
const cloudVersion = ref(0)
const cloudSaving = ref(false)
const cloudLoading = ref(false)
const cloudBaseline = ref('')
const recovery = ref<string[]>([])
let recoveryKey = ''
let loadGeneration = 0
let loadedOwner = ''
const cloudDirty = computed(() => JSON.stringify(design.value) !== cloudBaseline.value)
const owner = () => String(user.userInfo?.id || 'guest')
function readLocal(key: string) {
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}
const props = defineProps<{ cloudDesignId?: string; newDesignKey?: string; initialName?: string; templateId?: TemplateID }>()
const message = ref('')
const exporting = ref(false)
const stage = ref<HTMLElement | null>(null)
const { width: stageWidth, height: stageHeight } = useElementSize(stage)
const requestedZoom = ref(1)
// Reserve the frame border and outer outline on both sides.
const maxZoom = computed(() => stageWidth.value && stageHeight.value
  ? Math.max(0, Math.min(1.25, (stageWidth.value - 28) / 308, (stageHeight.value - 28) / 368))
  : 1.25)
const zoom = computed(() => Math.min(requestedZoom.value, maxZoom.value))
const design = ref(createDesign(props.templateId || 'modular'))
const selected = ref<Position | undefined>(design.value.slots[0]?.position)
const photoIndex = ref(0)
const uploading = ref(false)
const template = computed(() => appleTemplate(design.value.template))
const selectedLabel = computed(() => (selected.value ? labels[selected.value] : '照片'))
const selectedFamily = computed(() => selected.value ? slotDefinition(design.value.template, selected.value)?.family : undefined)
const familyLabel = computed(() => selectedFamily.value ? ({ circular: '圆形', rectangular: '矩形', corner: '角落', extraLarge: '大号' })[selectedFamily.value] : '')
watch(
  () => design.value.template,
  () => {
    selected.value = design.value.slots[0]?.position
    photoIndex.value = 0
  },
  { flush: 'sync' }
)
const ready = ref(false)
const past = ref<string[]>([])
const future = ref<string[]>([])
let applying = false
let saveTimer: ReturnType<typeof setTimeout> | undefined
const draftKey = () => `wristo.apple-modular.${owner()}.draft.v1.${design.value.id}`
const slot = computed(() => design.value.slots.find((s) => s.position === selected.value)!)
const selectedSystem = computed(() => systemComplication(slot.value?.systemId))
const compatibleOptions = computed(() => selected.value ? systemComplications.filter(item => supportsPosition(item, selected.value!, design.value.template)).map(item => item.id) : [])
const hasCustom = computed(() => design.value.slots.some((s) => s.source === 'wristo'))
function persist(manual = false) {
  if (!ready.value || loadedOwner !== owner()) return false
  try {
    // Preserve every divergent draft before replacing the active local snapshot.
    if (recoveryKey && recovery.value.length) localStorage.setItem(recoveryKey, JSON.stringify(recovery.value))
    localStorage.setItem(draftKey(), JSON.stringify(decodeDesign(JSON.stringify(design.value))))
    localStorage.setItem(`wristo.apple-modular.${owner()}.latest.${design.value.template}`, design.value.id)
    localStorage.setItem(`${draftKey()}.version`, String(cloudVersion.value))
    if (manual) message.value = '草稿已保存在当前浏览器'
    return true
  } catch {
    message.value = '本地保存失败，请导出文件备份。'
    return false
  }
}
watch(
  () => [props.cloudDesignId, props.newDesignKey, props.templateId, user.userInfo?.id],
  async () => {
    if (loadedOwner === owner() && ready.value && props.cloudDesignId === design.value.id && cloudVersion.value > 0 && !cloudLoading.value) return
    if (loadedOwner === owner() && ready.value && !props.cloudDesignId && props.newDesignKey === design.value.id) return
    persist()
    const generation = ++loadGeneration
    clearTimeout(saveTimer)
    ready.value = false
    cloudLoading.value = true
    cloudVersion.value = 0
    recovery.value = []
    recoveryKey = ''
    message.value = ''
    if (loadedOwner !== owner()) {
      applying = true
      design.value = createDesign(props.templateId || 'modular')
      applying = false
    }
    try {
      let next
      if (props.cloudDesignId) {
        const result = await appleDesignApi.get(props.cloudDesignId)
        if (generation !== loadGeneration) return
        next = decodeDesign(JSON.stringify(result.config))
        if (next.id !== props.cloudDesignId || next.template !== props.templateId) throw new Error('云端设计与当前模板不匹配')
        cloudVersion.value = result.version
        cloudBaseline.value = JSON.stringify(next)
        const key = `wristo.apple-modular.${owner()}.draft.v1.${next.id}`
        const local = readLocal(key)
        recoveryKey = `${key}.recovery`
        const archived: unknown = JSON.parse(readLocal(recoveryKey) || '[]')
        recovery.value = Array.isArray(archived) ? archived.filter((value): value is string => typeof value === 'string') : []
        if (local && local !== cloudBaseline.value && !recovery.value.includes(local)) recovery.value.push(local)
        message.value = '已加载账户中的设计'
      } else {
        const id = props.newDesignKey || readLocal(`wristo.apple-modular.${owner()}.latest.${props.templateId || 'modular'}`)
        // Read legacy drafts only when explicitly opening their original local URL.
        const key = `wristo.apple-modular.${owner()}.draft.v1.${id}`
        const saved = id ? readLocal(key) || (props.newDesignKey ? readLocal(`wristo.apple-modular.draft.v1.${id}`) : null) : null
        next = saved ? decodeDesign(saved) : createDesign(props.templateId || 'modular')
        if (!saved) {
          if (props.initialName?.trim()) next.name = props.initialName.trim().slice(0, 40)
          if (props.newDesignKey && /^[0-9a-f-]{36}$/i.test(props.newDesignKey)) next.id = props.newDesignKey
        }
        cloudVersion.value = Number(readLocal(`${key}.version`) || 0)
        cloudBaseline.value = ''
      }
      if (generation !== loadGeneration) return
      if (next.template !== (props.templateId || 'modular')) throw new Error('草稿模板不匹配')
      applying = true
      design.value = next
      selected.value = next.slots[0]?.position
      past.value = []
      future.value = []
      loadedOwner = owner()
      ready.value = true
    } catch (e) {
      if (generation === loadGeneration) message.value = e instanceof Error ? e.message : '设计读取失败，请刷新重试'
    } finally {
      if (generation === loadGeneration) {
        applying = false
        cloudLoading.value = false
      }
    }
  },
  { immediate: true }
)
function recoveryName(raw: string) {
  try {
    return decodeDesign(raw).name
  } catch {
    return '本地草稿'
  }
}
function restoreRecovery(index: number) {
  try {
    const restored = decodeDesign(recovery.value[index])
    clearTimeout(saveTimer)
    persist()
    applying = true
    design.value = { ...restored, id: crypto.randomUUID(), revision: crypto.randomUUID() }
    cloudVersion.value = 0
    cloudBaseline.value = ''
    past.value = []
    future.value = []
    applying = false
    // Keep the archived original until the independent copy is durably saved locally.
    if (persist()) {
      recovery.value.splice(index, 1)
      if (recoveryKey) localStorage.setItem(recoveryKey, JSON.stringify(recovery.value))
    }
    void router.replace({ path: `/apple-watch/${design.value.template}`, query: { new: design.value.id } })
    message.value = '本地草稿已恢复为独立副本，请保存到账户'
  } catch (e) {
    applying = false
    message.value = String(e)
  }
}
watch(
  () => JSON.stringify(design.value),
  (_current, previous) => {
    if (applying || !ready.value) return
    message.value = ''
    if (previous) past.value = [...past.value.slice(-49), previous]
    future.value = []
    clearTimeout(saveTimer)
    saveTimer = setTimeout(() => {
      try {
        applying = true
        design.value = decodeDesign(exportDesign(design.value))
        applying = false
        persist()
      } catch {
        applying = false
        message.value = '配置尚未保存，请检查名称和输入内容。'
      }
    }, 500)
  },
  { flush: 'sync' }
)
// Update revisions without recursively creating history/autosave entries.
const previewDialog = ref<HTMLDialogElement>()
const previewUrl = ref('')
async function save(forWatch = false) {
  if (!ready.value || cloudSaving.value || cloudLoading.value) return
  clearTimeout(saveTimer)
  cloudSaving.value = true
  const account = owner()
  const generation = loadGeneration
  try {
    const snapshot = decodeDesign(JSON.stringify(design.value))
    persist()
    const bytes = await renderModularPreview(snapshot)
    const cover = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader()
      reader.onload = () => resolve(String(reader.result))
      reader.onerror = () => reject(new Error('无法生成封面'))
      reader.readAsDataURL(new Blob([bytes as BlobPart], { type: 'image/png' }))
    })
    if (account !== owner() || generation !== loadGeneration) return
    const result = await appleDesignApi.save(snapshot, cloudVersion.value, cover)
    if (account !== owner() || generation !== loadGeneration || snapshot.id !== design.value.id) return
    cloudVersion.value = result.version
    cloudBaseline.value = JSON.stringify(snapshot)
    persist()
    let synced = false
    let syncMessage = ''
    if (result.packageSync) {
      try {
        const pack = await buildModularWatchface(snapshot, bytes)
        if (account !== owner() || generation !== loadGeneration || snapshot.id !== design.value.id) return
        if (!(await appleDesignApi.syncPackage(snapshot.id, result.version, pack))) throw new Error('同步失败')
        synced = true
        syncMessage = '已保存到账户，已同步到 iPhone「我的 Studio 设计」'
      } catch {
        syncMessage = '已保存到账户，安装包同步失败。请检查模板资源后重新保存。'
      }
      if (account !== owner() || generation !== loadGeneration || snapshot.id !== design.value.id) return
    }
    if (!forWatch && !cloudDirty.value && (!result.packageSync || synced)) {
      cloudSaving.value = false
      await router.replace('/apple-watch/designs')
      return
    }
    await router.replace({ path: `/apple-watch/${snapshot.template}`, query: { id: snapshot.id } })
    if (forWatch && account === owner() && snapshot.id === design.value.id && !cloudDirty.value) {
      if (synced) {
        previewUrl.value = `wristo-review://studio/${snapshot.id}/${result.version}`
        previewDialog.value?.showModal()
      } else if (!result.packageSync) {
        syncMessage = '已保存到账户，当前服务未开启 iPhone 安装包同步，暂时无法扫码预览。'
      }
    }
    message.value = cloudDirty.value ? '已保存到账户；后续修改尚未保存' : syncMessage || '已保存到账户，可在 Apple Watch 设计列表中继续编辑'
  } catch (e) {
    if (account === owner() && generation === loadGeneration) message.value = `云端保存失败：${e instanceof Error ? e.message : String(e)}。当前修改仍保留在编辑器中。`
  } finally {
    cloudSaving.value = false
  }
}
function travel(direction: 'undo' | 'redo') {
  const from = direction === 'undo' ? past : future,
    to = direction === 'undo' ? future : past
  const value = from.value.pop()
  if (!value) return
  clearTimeout(saveTimer)
  to.value.push(JSON.stringify(design.value))
  applying = true
  design.value = JSON.parse(value)
  applying = false
  persist()
}
function choose(item: SystemComplication | 'custom' | 'off') {
  if (!selected.value || !slot.value) return
  if (typeof item !== 'string' && !supportsPosition(item, selected.value, design.value.template)) return
  const next = { ...slot.value, source: typeof item === 'string' ? (item === 'custom' ? ('wristo' as const) : ('off' as const)) : ('system' as const) }
  delete next.systemId
  if (typeof item !== 'string') next.systemId = item.id
  design.value.slots = design.value.slots.map((s) => (s.position === selected.value ? next : s))
}
function downloadBlob(blob: Blob, name: string) {
  const url = URL.createObjectURL(blob),
    a = document.createElement('a')
  a.href = url
  a.download = name
  a.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
}
async function download() {
  if (exporting.value) return
  exporting.value = true
  try {
    const exported = decodeDesign(exportDesign(design.value))
    const bytes = await buildModularWatchface(exported, await renderModularPreview(exported))
    downloadBlob(new Blob([bytes as BlobPart], { type: 'application/vnd.apple.watchface' }), `${template.value.name}-${exported.id}.watchface`)
    message.value =
      hasCustom.value && design.value.template !== 'modular'
        ? '开发包已导出。当前 Wristo iPhone App 尚不支持这些新增模板的自定义组件同步，请保留设计文件；原生安装仍待验证。'
        : hasCustom.value
          ? '已导出。请在 Wristo iPhone App 的 Studio Modular 中导入，等待手表同步后添加表盘。'
          : '已导出。请在 iPhone 上打开文件添加表盘。'
  } catch (e) {
    message.value = String(e)
  } finally {
    exporting.value = false
  }
}
const importingDesign = ref(false)
async function load(event: Event) {
  if (importingDesign.value) return
  importingDesign.value = true
  const input = event.target as HTMLInputElement
  try {
    const file = input.files?.[0]
    if (!file) return
    await readNativeWatchface(file)
    let next
    try { next = await readModularWatchface(await file.arrayBuffer()) }
    catch {
      const id = await saveNativeWatchface(owner(), file)
      await router.push({ path: '/apple-watch/imported', query: { native: id } })
      input.value = ''
      return
    }
    clearTimeout(saveTimer)
    applying = true
    design.value = next
    applying = false
    ready.value = true
    past.value = []
    future.value = []
    design.value.id = crypto.randomUUID()
    cloudVersion.value = 0
    cloudBaseline.value = ''
    persist()
    void router.replace({ path: `/apple-watch/${design.value.template}`, query: { new: design.value.id } })
    message.value = '已导入为新草稿，请保存到账户'
  } catch (e) {
    applying = false
    message.value = String(e)
  } finally {
    importingDesign.value = false
    input.value = ''
  }
}
function duplicate() {
  clearTimeout(saveTimer)
  applying = true
  design.value = { ...decodeDesign(JSON.stringify(design.value)), id: crypto.randomUUID(), revision: crypto.randomUUID(), name: `${design.value.name.slice(0, 30)} 副本` }
  applying = false
  ready.value = true
  past.value = []
  future.value = []
  cloudVersion.value = 0
  cloudBaseline.value = ''
  persist()
  void router.replace({ path: `/apple-watch/${design.value.template}`, query: { new: design.value.id } })
  message.value = '已创建本地副本，请保存到账户'
}
function slotName(position: Position) {
  const s = design.value.slots.find((s) => s.position === position)!
  return s.source === 'off' ? '关闭' : s.source === 'system' ? systemComplication(s.systemId)?.name : 'Wristo 自定义'
}
function removePhoto(index: number) {
  design.value.photos?.splice(index, 1)
  photoIndex.value = 0
}
function movePhoto(index: number) {
  const photos = design.value.photos!
  ;[photos[index - 1], photos[index]] = [photos[index], photos[index - 1]]
  photoIndex.value = index - 1
}
async function addPhotos(event: Event) {
  const input = event.target as HTMLInputElement
  const target = design.value
  uploading.value = true
  try {
    const files = Array.from(input.files || [])
    if ((target.photos?.length || 0) + files.length > 10) throw new Error('最多添加 10 张照片')
    const additions = []
    for (const file of files) {
      if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 20_000_000) throw new Error('请选择 20 MB 以内的 JPG、PNG 或 WebP 图片')
      const bitmap = await createImageBitmap(file)
      try {
        const canvas = document.createElement('canvas')
        canvas.width = 552
        canvas.height = 672
        const ctx = canvas.getContext('2d')!
        const scale = Math.max(552 / bitmap.width, 672 / bitmap.height)
        ctx.drawImage(bitmap, (552 - bitmap.width * scale) / 2, (672 - bitmap.height * scale) / 2, bitmap.width * scale, bitmap.height * scale)
        const data = canvas.toDataURL('image/jpeg', 0.85)
        if (data.length > 600_000) throw new Error('照片处理后仍过大，请换一张图片')
        additions.push({ id: crypto.randomUUID(), data })
      } finally {
        bitmap.close()
      }
    }
    if (design.value === target) target.photos = [...(target.photos || []), ...additions]
  } catch (e) {
    message.value = String(e)
  } finally {
    uploading.value = false
    input.value = ''
  }
}
function confirmLeave() {
  if (cloudSaving.value) return appleConfirm('正在保存，离开后请在列表确认保存结果。仍要离开吗？', '离开编辑器', '离开', '继续编辑')
  if (ready.value && cloudDirty.value) return appleConfirm('修改尚未保存到账户，确定离开吗？本地草稿会保留在当前浏览器。', '离开编辑器', '离开', '继续编辑')
}
onBeforeRouteLeave(confirmLeave)
onBeforeRouteUpdate((to) => {
  if ((to.query.id || to.query.new) === design.value.id) return
  return confirmLeave()
})
function beforeUnload(event: BeforeUnloadEvent) {
  persist()
  if (ready.value && cloudDirty.value) {
    event.preventDefault()
    event.returnValue = ''
  }
}
window.addEventListener('beforeunload', beforeUnload)
onBeforeUnmount(() => {
  window.removeEventListener('beforeunload', beforeUnload)
  loadGeneration++
  clearTimeout(saveTimer)
  persist()
})
</script>
<template>
  <main class="modular-editor">
    <header class="editor-header">
      <div class="heading">
        <RouterLink to="/apple-watch/designs" class="back" aria-label="返回我的设计"><ChevronLeft :size="19" /></RouterLink>
        <div>
          <p class="eyebrow">APPLE WATCH / STUDIO<template v-if="design.template === 'photos'"> / {{ template.name }}</template></p>
          <label v-if="design.template === 'photos'" class="header-name">
            <input v-model="design.name" aria-label="顶部设计名称" placeholder="设计名称" maxlength="40"
              :disabled="!ready || cloudSaving || cloudLoading" @keydown.enter="($event.target as HTMLInputElement).blur()" />
            <Pencil :size="15" aria-hidden="true" />
          </label>
          <h1 v-else>
            {{ template.name }}
            <span>系统模板</span>
          </h1>
        </div>
      </div>
      <div class="actions">
        <button :disabled="!ready || cloudSaving || !past.length" @click="travel('undo')"><Undo2 :size="16" />撤销</button>
        <button :disabled="!ready || cloudSaving || !future.length" @click="travel('redo')"><Redo2 :size="16" />重做</button>
        <RouterLink to="/apple-watch/designs" class="designs"><FolderOpen :size="16" />我的设计</RouterLink>
        <button :disabled="!ready || cloudSaving || cloudLoading" @click="save()"><CloudUpload :size="16" />{{ cloudSaving ? '正在保存…' : '保存到账户' }}</button>
        <button :disabled="!ready || cloudSaving || cloudLoading" @click="save(true)"><QrCode :size="16" />扫码预览</button>
        <ProductSubmission v-if="user.isAdminUser" :snapshot="cloudBaseline" :version="cloudVersion" :disabled="!ready || cloudDirty || !cloudVersion || cloudSaving || cloudLoading" />
        <button :disabled="!ready || cloudSaving" @click="duplicate"><Copy :size="16" />另存副本</button>
        <button class="primary" :disabled="!ready || exporting" @click="download"><Download :size="16" />{{ exporting ? '正在导出…' : '导出 .watchface' }}</button>
      </div>
    </header>
    <dialog ref="previewDialog" class="watch-qr" aria-label="扫码预览" @close="previewUrl = ''">
      <h3>在 Apple Watch 上预览</h3>
      <QrcodeVue v-if="previewUrl" :value="previewUrl" :size="224" :margin="4" render-as="svg" />
      <p>用 iPhone 相机扫码打开 Wristo，登录同一 Studio 账号，点「添加到 Apple Watch」并按系统提示确认。</p>
      <button @click="previewDialog?.close()">关闭</button>
    </dialog>
    <p v-if="cloudLoading" role="status">正在加载云端设计…</p>
    <p v-for="(draft, index) in recovery" :key="draft">
      此浏览器中还有不同的本地草稿：{{ recoveryName(draft) }}。
      <button :disabled="cloudSaving || cloudLoading" @click="restoreRecovery(index)">恢复为新副本</button>
    </p>
    <fieldset :disabled="!ready || cloudSaving || cloudLoading" style="border: 0; padding: 0; margin: 0; min-width: 0">
      <PhotosWorkspace
        v-if="design.template === 'photos'"
        :design="design"
        :photo-index="photoIndex"
        :uploading="uploading"
        :importing="importingDesign"
        @add="addPhotos"
        @remove="removePhoto"
        @move="movePhoto"
        @select="photoIndex = $event"
        @import="load" />
      <div v-else class="workspace">
        <aside class="slot-panel">
          <p class="section-label"><PanelsTopLeft :size="16" />布局 / LAYOUT</p>
          <h2>复杂功能位置</h2>
          <p class="muted">{{ template.description }}</p>
          <p class="muted">{{ template.compatibility }}</p>

          <button
            v-for="s in design.slots"
            :key="s.position"
            class="position-button"
            :class="{ active: selected === s.position }"
            :aria-pressed="selected === s.position"
            @click="selected = s.position">
            <span class="slot-mark" :class="{ wide: s.position === 'center' }"></span>
            <span>
              {{ labels[s.position] }}
              <small>{{ slotName(s.position) }}</small>
            </span>
            <span v-if="selected === s.position" class="selected-dot"></span>
          </button>
          <div class="template-settings">
            <label v-if="template.date" class="check">
              <input v-model="design.showDate" type="checkbox" />
              显示系统日期
            </label>
            <p class="muted">系统时间、布局和字体由 watchOS 管理。</p>
            <p v-if="design.template !== 'modular'" class="muted">新增模板导出为开发包，原生安装待验证；当前 iPhone App 尚不支持新增模板的自定义组件同步。</p>
          </div>
          <FileDropZone :disabled="importingDesign"><label class="import">
            <FileUp :size="16" /> 导入 .watchface
            <input type="file" accept=".watchface" :disabled="importingDesign" @change="load" />
          </label></FileDropZone>
        </aside>
        <section class="preview-area" :aria-label="`${template.name} 布局示意`">
          <div class="canvas-caption">
            <span>{{ template.name }}</span>
            <span>布局示意 · 示例数据</span>
          </div>
          <div ref="stage" class="watch-stage">
            <div class="watch-frame" :style="{ width: `${308 * zoom}px`, height: `${368 * zoom}px` }">
              <AppleFacePreview :design="design" :selected="selected" :photo-index="photoIndex" :style="{ transform: `scale(${zoom})`, transformOrigin: 'top left' }" @select="selected = $event" />
            </div>
          </div>
          <div class="canvas-tools">
            <div class="zoom">
              <button aria-label="缩小画布" :disabled="zoom <= 0.25" @click="requestedZoom = Math.max(0.25, zoom - 0.25)">−</button>
              <span>{{ Math.round(zoom * 100) }}%</span>
              <button aria-label="放大画布" :disabled="zoom >= maxZoom" @click="requestedZoom = Math.min(maxZoom, zoom + 0.25)">＋</button>
            </div>
            <span>{{ selectedLabel }}{{ familyLabel ? ` · ${familyLabel}` : '' }}</span>
          </div>
        </section>
        <aside class="properties">
          <p class="section-label"><SlidersHorizontal :size="16" />属性 / PROPERTIES</p>
          <h2>{{ selectedLabel }}</h2>
          <label>
            应用名称
            <input v-model="design.name" maxlength="40" />
          </label>
          <div v-if="selected" class="source-tag">{{ slotName(selected) }}</div>
          <template v-if="slot && slot.source === 'wristo'">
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
              内容颜色
              <span class="color-field">
                <input v-model="slot.color" type="color" />
                {{ slot.color.toUpperCase() }}
              </span>
            </label>
            <p class="muted">
              {{
                slot.kind === 'progress'
                  ? '手动设置的静态进度，不代表实时健康数据。'
                  : design.template === 'modular'
                    ? '自定义内容通过 Wristo App 同步到手表。'
                    : '自定义内容可保存与回导；新增模板的 App 同步尚未支持。'
              }}
            </p>
          </template>
          <template v-else-if="slot && selectedSystem && slot.source === 'system'">
            <p class="system-description">{{ selectedSystem.note }}</p>
            <dl>
              <dt>提供方</dt>
              <dd>Apple 系统应用</dd>
              <dt>预览数据</dt>
              <dd>示例，非实时数据</dd>
              <dt>适配基线</dt>
              <dd>watchOS 26.5 样本</dd>
            </dl>
            <p class="muted">外观和数据以手表实显为准。此混合配置尚待系统回导与真机验证。</p>
          </template>
          <p v-else-if="selected" class="muted">导出后此位置保持空白。点击下方组件可重新添加。</p>
        </aside>
      </div>
      <ComplicationPicker v-if="selected && slot" :label="selectedLabel" :family="selectedFamily" :selected="slot.source === 'system' ? slot.systemId! : slot.source === 'wristo' ? 'custom' : 'off'" :options="compatibleOptions" custom @choose="value => { if (value !== 'original') choose(value === 'custom' || value === 'off' ? value : systemComplication(value)!) }" />
    </fieldset>
    <footer>
      <span class="status" role="status">{{ message || (cloudDirty ? '有未保存到账户的修改 · 本地草稿自动保存' : '已保存到账户') }}</span>
      <span>本地开发版 · 安装兼容性待验证</span>
    </footer>
  </main>
</template>
<style scoped>
.watch-qr {
  width: min(360px, 90vw);
  margin: auto;
  padding: 24px;
  border: 0;
  border-radius: 18px;
  text-align: center;
  line-height: 1.6;
}
.watch-qr::backdrop { background: rgb(0 0 0 / 45%); }
.watch-qr svg { display: block; margin: auto; }

.modular-editor {
  min-height: 100vh;
  background: #e9e9e9;
  color: #27292e;
  font:
    14px -apple-system,
    BlinkMacSystemFont,
    'Segoe UI',
    sans-serif;
  display: flex;
  flex-direction: column;
}
.modular-editor * {
  box-sizing: border-box;
}
button,
input,
select {
  font: inherit;
}
button {
  cursor: pointer;
  border: 1px solid #d7d9dd;
  border-radius: 9px;
  background: white;
  color: inherit;
  padding: 8px 12px;
}
button:disabled {
  cursor: default;
  opacity: 0.38;
}
button:focus-visible,
a:focus-visible,
input:focus-visible,
select:focus-visible {
  outline: 3px solid #28afe0;
  outline-offset: 3px;
}
.editor-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 20px;
  padding: 12px 20px;
  background: #fff;
  border-bottom: 1px solid #ddd;
}
.heading,
.actions {
  display: flex;
  align-items: center;
  gap: 8px;
}
.actions {
  flex-wrap: wrap;
  justify-content: flex-end;
  font-size: 13px;
}
.actions button, .designs, .section-label, .import {
  display: flex;
  align-items: center;
  gap: 7px;
}
.designs {
  color: #405169;
  text-decoration: none;
  padding: 8px;
  border-radius: 8px;
}
.actions button:not(.primary):enabled:hover, .designs:hover, .back:hover,
.position-button:not(.active):hover, .zoom button:hover {
  background: #eef4fa;
}
.primary:enabled:hover {
  background: #005ead;
}
.active .slot-mark {
  border-color: currentColor;
}
.heading {
  flex: none;
  gap: 12px;
}
.header-name {
  display: flex;
  align-items: center;
  gap: 6px;
  color: #626f81;
  cursor: text;
}
.header-name input {
  width: min(200px, 55vw);
  padding: 2px 0;
  font-size: 18px;
  font-weight: 600;
  color: #182337;
  border: 0;
  border-bottom: 1px solid transparent;
  text-overflow: ellipsis;
}
.header-name:hover input, .header-name input:focus {
  border-color: #28afe0;
}
.back {
  display: grid;
  place-items: center;
  width: 34px;
  height: 34px;
  border-radius: 50%;
  background: #f1f4f8;
  color: #51545b;
  text-decoration: none;
}
.eyebrow,
.section-label {
  font-size: 10px;
  letter-spacing: 1.5px;
  color: #626f81;
  margin: 0 0 6px;
  font-weight: 600;
}
h1 {
  font-size: 20px;
  margin: 0;
  letter-spacing: -0.6px;
}
h1 span {
  font-size: 13px;
  color: #85888e;
  font-weight: 400;
  margin-left: 9px;
}
.primary {
  background: #006fc9;
  border-color: #006fc9;
  color: white;
}
.workspace {
  display: grid;
  grid-template-columns: 220px minmax(330px, 1fr) 260px;
  flex: 1;
  min-height: 0;
}
aside {
  padding: 26px 20px;
  background: #fff;
}
h2 {
  font-size: 16px;
  margin: 9px 0 12px;
}
.muted {
  font-size: 12px;
  line-height: 1.8;
  color: #647184;
}
.position-button {
  display: flex;
  align-items: center;
  gap: 12px;
  width: 100%;
  text-align: left;
  border: 1px solid transparent;
  background: transparent;
  margin: 5px 0;
  padding: 13px 9px;
}
.position-button.active {
  background: #edf6ff;
  border-color: #95caff;
  color: #0066bc;
}
.position-button small {
  display: block;
  font-size: 11px;
  color: #647184;
  margin-top: 5px;
}
.slot-mark {
  width: 18px;
  height: 18px;
  border: 1.5px solid #a9adb4;
  border-radius: 50%;
  flex: none;
}
.slot-mark.wide {
  border-radius: 3px;
  height: 12px;
}
.selected-dot {
  margin-left: auto;
  width: 5px;
  height: 5px;
  background: #0076de;
  border-radius: 50%;
}
.template-settings {
  border-top: 1px solid #e5e5e5;
  margin-top: 20px;
  padding-top: 18px;
}
.check {
  display: flex;
  gap: 8px;
  align-items: center;
  font-size: 12px;
}
.check input {
  accent-color: #23a9d9;
}
.import {
  position: relative;
  font-size: 12px;
  color: #218db5;
  margin-top: 20px;
  cursor: pointer;
}
.import input {
  position: absolute;
  inset: 0;
  opacity: 0;
  width: 100%;
  cursor: pointer;
}
.preview-area {
  position: relative;
  display: flex;
  flex-direction: column;
  min-width: 0;
  background:
    radial-gradient(circle, #8295b536 0.8px, transparent 1px) center / 20px 20px,
    radial-gradient(ellipse at center, #fff, #edf1f7);
  border-inline: 1px solid #d4d4d4;
}
.canvas-caption {
  display: flex;
  justify-content: space-between;
  padding: 20px 24px;
  font-size: 10px;
  letter-spacing: 1px;
  color: #607084;
}
.watch-stage {
  display: flex;
  flex: 1;
  padding: 20px 10px 26px;
  overflow: clip;
}
.watch-frame {
  margin: auto;
  box-sizing: content-box;
  border: 8px solid #202327;
  border-radius: 59px;
  box-shadow:
    0 0 0 2px #616972,
    0 3px 0 3px #333942,
    0 22px 36px -10px #18283b59;
  background: black;
  flex: none;
  overflow: hidden;
}
.watch {
  width: 308px;
  height: 368px;
  position: relative;
  background: #000;
  color: #fff;
}
.system-time {
  position: absolute;
  right: 18px;
  top: 20px;
  display: flex;
  flex-direction: column;
  align-items: flex-end;
}
.system-time small {
  color: #ff5a68;
  font-size: 15px;
  height: 20px;
}
.system-time strong {
  font-size: 54px;
  font-weight: 500;
  letter-spacing: -2px;
  line-height: 1.2;
}
.slot {
  position: absolute;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  border: 1px dashed #3a3a3a;
  background: transparent;
  border-radius: 50%;
  width: 76px;
  height: 76px;
  padding: 4px;
  gap: 4px;
  overflow: hidden;
}
.slot.selected {
  border: 2px solid #29b4e6;
  box-shadow: 0 0 0 3px #29b4e621;
}
.slot small {
  font-size: 10px;
  max-width: 100%;
  overflow: hidden;
  white-space: nowrap;
  text-overflow: ellipsis;
}
.slot strong {
  font-size: 16px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.slot .symbol {
  font-size: 32px;
}
.slot progress {
  width: 80%;
  height: 5px;
  accent-color: currentColor;
}
.slot.topLeft {
  left: 17px;
  top: 28px;
}
.slot.center {
  left: 18px;
  top: 144px;
  width: 272px;
  height: 104px;
  border-radius: 12px;
  align-items: flex-start;
  padding: 12px;
}
.slot.center strong {
  font-size: 20px;
  white-space: normal;
  display: -webkit-box;
  -webkit-line-clamp: 2;
  -webkit-box-orient: vertical;
}
.slot.bottomLeft {
  left: 17px;
  top: 274px;
}
.slot.bottomCenter {
  left: 116px;
  top: 274px;
}
.slot.bottomRight {
  left: 215px;
  top: 274px;
}
.off-label {
  font-size: 11px;
  color: #686868;
}
.canvas-tools {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 12px 20px;
  color: #777;
  font-size: 11px;
}
.zoom {
  display: flex;
  align-items: center;
  border-radius: 20px;
  background: white;
  box-shadow: 0 2px 10px #23375318;
  overflow: hidden;
}
.zoom button {
  border: 0;
  background: none;
  font-size: 18px;
  padding: 3px 12px;
}
.zoom span {
  min-width: 44px;
  text-align: center;
}
.properties label {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 12px;
  margin: 18px 0;
}
.properties input:not([type='range']),
.properties select {
  width: 100%;
  min-width: 0;
  border: 1px solid #d8dadd;
  border-radius: 9px;
  background: white;
  padding: 9px;
  color: #34383e;
}
.color-field {
  display: flex;
  align-items: center;
  gap: 10px;
  border: 1px solid #d8dadd;
  border-radius: 9px;
  padding: 5px 9px;
  font: 13px ui-monospace, monospace;
}
.properties .color-field input[type='color'] {
  width: 26px;
  height: 26px;
  padding: 0;
  border: none;
  cursor: pointer;
}
.color-field input::-webkit-color-swatch-wrapper {
  padding: 0;
}
.color-field input::-webkit-color-swatch {
  border: none;
  border-radius: 6px;
}
.source-tag {
  display: inline-block;
  background: #eaf5ff;
  color: #0064ac;
  border-radius: 4px;
  padding: 6px 9px;
  font-size: 11px;
}
.system-description {
  line-height: 1.8;
  font-size: 13px;
}
dl {
  display: grid;
  grid-template-columns: 70px 1fr;
  gap: 12px;
  font-size: 11px;
  margin: 25px 0;
}
dt {
  color: #647184;
}
dd {
  margin: 0;
}
.component-library {
  background: #555;
  color: white;
  min-width: 0;
}
.library-toolbar {
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 11px 26px;
  background: #4b4b4b;
  border-bottom: 1px solid #676767;
}
.library-toolbar strong {
  font-size: 12px;
}
.library-toolbar span {
  font-size: 11px;
  color: #c4c4c4;
  margin-left: 15px;
}
.search {
  display: flex;
  align-items: center;
  margin-left: auto;
  background: #414141;
  border-radius: 4px;
}
.search input {
  color: white;
  background: transparent;
  border: 0;
  padding: 7px 10px;
  width: 150px;
  outline-offset: 0;
}
.search input::placeholder {
  color: #a7a7a7;
}
.rail-actions {
  display: flex;
  gap: 4px;
}
.rail-actions button {
  padding: 0 10px;
  background: #656565;
  color: white;
  border: 0;
  font-size: 22px;
}
.component-rail {
  display: flex;
  overflow-x: auto;
  gap: 0;
  padding: 17px 24px 12px;
  scrollbar-color: #999 #494949;
  scrollbar-width: thin;
}
.component-group {
  flex: none;
  padding: 0 24px;
  border-right: 1px solid #858585;
}
.component-group:first-child {
  padding-left: 0;
}
.component-group:last-of-type {
  border-right: 0;
}
.component-group h3 {
  font-size: 14px;
  font-weight: 600;
  margin: 0 0 11px 4px;
  line-height: 1;
}
.group-items {
  display: flex;
  gap: 19px;
}
.component-choice {
  border: 0;
  padding: 0 3px 5px;
  min-width: 76px;
  background: transparent;
  color: #eee;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 7px;
  border-radius: 5px;
  position: relative;
}
.component-choice span {
  font-size: 10px;
}
.component-choice.chosen::after {
  content: '';
  position: absolute;
  bottom: 0;
  width: 20px;
  height: 3px;
  border-radius: 3px;
  background: #39c8f5;
}
.component-choice:not(:disabled):hover {
  background: #ffffff12;
}
.component-choice:disabled {
  opacity: 0.3;
  filter: saturate(0.55);
}
.library-note {
  font-size: 10px;
  color: #c1c1c1;
  margin: 0;
  padding: 8px 26px 12px;
}
.no-results {
  font-size: 12px;
  color: #ccc;
  align-self: center;
  padding-left: 24px;
}
footer {
  display: flex;
  justify-content: space-between;
  gap: 15px;
  background: #f4f4f4;
  padding: 12px 25px;
  font-size: 11px;
  color: #82858b;
}
.status {
  color: #557583;
}
.modular-editor:has(.workspace) {
  height: 100dvh;
  min-height: 0;
  overflow: clip;
}
:global(html:has(.modular-editor .workspace)) {
  overflow: hidden;
  overscroll-behavior-y: none;
}
@media (min-width: 761px) {
  fieldset:has(.workspace) {
    display: flex;
    flex-direction: column;
    flex: 1;
    min-height: 0;
  }
  .workspace {
    grid-template-rows: minmax(0, 1fr);
  }
  aside {
    overflow: auto;
  }
  .preview-area {
    min-height: 0;
  }
  .watch-stage {
    min-height: 0;
  }
}
@media (min-width: 1500px) {
  .workspace {
    grid-template-columns: 240px minmax(330px, 1fr) 290px;
  }
  .watch-stage {
    padding-block: 26px;
  }
  .component-rail {
    padding-block: 20px 16px;
  }
}
@media (min-width: 761px) and (max-height: 880px) {
  .canvas-caption, .canvas-tools { padding-block: 6px; }
  .watch-stage { padding-block: 8px 14px; }
  .properties label { margin: 10px 0; }
  aside { padding-block: 14px; }
}
@media (max-width: 1000px) {
  .workspace {
    grid-template-columns: 180px minmax(330px, 1fr) 220px;
  }
  .editor-header {
    padding: 16px;
  }
  .actions {
    flex-wrap: wrap;
    justify-content: flex-end;
  }
  .actions button {
    font-size: 12px;
  }
  aside {
    padding: 20px 14px;
  }
  .canvas-caption {
    padding-inline: 12px;
  }
}
@media (max-width: 760px) {
  fieldset:has(.workspace) {
    min-height: 0;
    overflow-y: auto;
    overscroll-behavior-y: contain;
  }
  .editor-header {
    align-items: flex-start;
    flex-direction: column;
    gap: 12px;
  }
  .actions {
    justify-content: flex-start;
    width: 100%;
  }
  .actions button {
    padding: 7px 9px;
  }
  .workspace {
    display: flex;
    flex-direction: column;
    min-height: 0;
  }
  .slot-panel {
    padding: 14px;
    display: flex;
    gap: 6px;
    flex-wrap: wrap;
  }
  .slot-panel > .section-label,
  .slot-panel > h2,
  .slot-panel > .muted {
    display: none;
  }
  .position-button {
    width: auto;
    flex: 1;
    min-width: 88px;
    padding: 8px 6px;
    margin: 0;
    font-size: 11px;
    gap: 6px;
  }
  .position-button small {
    font-size: 9px;
  }
  .slot-mark {
    width: 12px;
    height: 12px;
  }
  .selected-dot {
    display: none;
  }
  .template-settings {
    width: 100%;
    margin: 4px 0 0;
    padding-top: 8px;
    display: flex;
    align-items: center;
    gap: 14px;
  }
  .template-settings p {
    font-size: 10px;
    margin: 0;
  }
  .import {
    margin-top: 4px;
  }
  .preview-area {
    min-height: 470px;
    border: 0;
  }
  .watch-stage {
    padding: 12px 4px 20px;
  }
  .properties {
    padding: 20px;
    display: grid;
    grid-template-columns: 1fr 1fr;
    gap: 0 16px;
  }
  .properties > .section-label,
  .properties > h2,
  .properties > p,
  .properties > dl {
    grid-column: 1/-1;
  }
  .properties label {
    margin: 10px 0;
  }
  .source-tag {
    align-self: center;
    justify-self: start;
  }
  .component-library {
    order: 0;
  }
  .library-toolbar {
    padding: 10px 14px;
    gap: 8px;
  }
  .library-toolbar span {
    margin-left: 8px;
  }
  .search input {
    width: 100px;
  }
  .search > span {
    display: none;
  }
  .rail-actions {
    display: none;
  }
  .component-rail {
    padding-left: 14px;
  }
  .component-group {
    padding-inline: 16px;
  }
  .group-items {
    gap: 12px;
  }
  .library-note {
    padding-inline: 14px;
    line-height: 1.6;
  }
  footer {
    padding: 12px 14px;
    flex-direction: column;
    gap: 6px;
  }
}
</style>

<style scoped>
.photo-upload {
  display: block;
  margin: 20px 0;
  line-height: 1.8;
  font-size: 12px;
}
.photo-upload input {
  max-width: 100%;
}
.photo-row {
  display: flex;
  align-items: center;
  gap: 8px;
  margin: 10px 0;
}
.photo-row button {
  cursor: pointer;
  border: 1px solid #ccc;
  border-radius: 6px;
  padding: 4px;
  background: white;
}
.photo-row button[aria-pressed='true'] {
  border: 2px solid #218db5;
}
.photo-row img {
  display: block;
  width: 48px;
  height: 58px;
  object-fit: cover;
}
</style>
