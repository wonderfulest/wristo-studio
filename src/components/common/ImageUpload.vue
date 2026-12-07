<template>
  <div class="image-upload">
    <div v-if="backgroundOnly" class="background-preview">
      <el-image v-if="displayPreviewUrl" :src="displayPreviewUrl" fit="contain" style="width: 120px; height: 120px" />
      <el-button
        v-if="displayPreviewUrl || modelValue"
        type="danger"
        size="small"
        :aria-label="t('common.delete')"
        @click="clear"
      >{{ t('common.delete') }}</el-button>
    </div>
    <el-upload
      v-else
      class="upload"
      :show-file-list="false"
      :http-request="doUpload"
      :before-upload="beforeUpload"
      accept="image/*"
      :disabled="uploading"
    >
      <div
        class="box image-remove-host"
        :class="{ 'is-drag-over': dragOver }"
        @dragenter.prevent="onDragEnter"
        @dragover.prevent="onDragOver"
        @dragleave.prevent="onDragLeave"
        @drop.prevent="onDrop"
      >
        <div v-if="displayPreviewUrl" class="img">
          <el-image :src="displayPreviewUrl" fit="cover" style="width: 100%; height: 100%" />
        </div>
        <div v-else class="placeholder">+</div>

        <div v-if="ratioTip" class="ratio-tip" :title="ratioTip">{{ ratioTip }}</div>

        <div v-if="uploading" class="mask">{{ t('image.uploading') }}</div>
        <el-button
          v-if="displayPreviewUrl"
          class="clear image-remove-button"
          :aria-label="t('common.delete')"
          :title="t('common.delete')"
          type="danger"
          circle
          size="small"
          :disabled="uploading"
          @click.stop="clear"
        >
          ×
        </el-button>
      </div>
    </el-upload>
  </div>
</template>

<script>
import { reactive } from 'vue'

// Upload ownership survives property-panel unmounts; completed tasks are removed.
const pendingUploads = reactive(new Set())
</script>

<script setup>
import { showErrorOnce } from '@/utils/errorMessage'

import { computed, h, onMounted, ref, watch } from 'vue'
import { ElMessage, ElMessageBox } from 'element-plus'
import { uploadImage } from '@/api/image'
import { IMAGE_ASPECT_ENUM_NAME, useEnumStore } from '@/stores/common'
import { useI18n } from '@/i18n'

const { t } = useI18n()

const extractRatio = (it) => {
  const candidates = [it?.props?.ratio, it?.ratio, it?.category, it?.description, it?.name, it?.value]
    .filter((x) => typeof x === 'string')
    .join(' ')
  const m = candidates.match(/(\d+)\s*:\s*(\d+)/)
  if (!m) return ''
  return `${m[1]}:${m[2]}` 
}

const props = defineProps({
  uploadKey: { type: String, default: '' },
  // A captured callback is deliberately used instead of an event: Vue ignores
  // component emits after unmount, while the network request still completes.
  completeUpload: { type: Function, default: undefined },
  modelValue: {
    type: Number,
    default: undefined,
  },
  maxSizeMB: {
    type: Number,
    default: 10,
  },
  previewUrl: {
    type: String,
    default: '',
  },
  aspectCode: {
    type: String,
    default: '',
  },
})

// Legacy background images can only be removed; new backgrounds use image elements.
const backgroundOnly = computed(() => props.aspectCode === 'background')

const emit = defineEmits(['update:modelValue', 'uploaded'])

const localUploadKey = Symbol('image-upload')
const uploading = computed(() => pendingUploads.has(props.uploadKey || localUploadKey))
const preview = ref('')
const dragOver = ref(false)

const displayPreviewUrl = computed(() => preview.value || props.previewUrl)

const aspectRatioMap = ref({})
const aspectEnumCodes = ref([])

const enumStore = useEnumStore()

const validAspectCodes = computed(() => aspectEnumCodes.value)

const showAspectRatioAlert = async (message) => {
  await ElMessageBox.alert(
    h('div', { class: 'image-aspect-alert' }, [
      h('p', message),
      h('p', t('image.aspectRatioFixHint')),
    ]),
    t('common.tip'),
    {
      type: 'warning',
      confirmButtonText: t('common.ok'),
      showClose: false,
      closeOnClickModal: false,
      closeOnPressEscape: false,
    }
  )
}

const ensureAspectCodeValid = async () => {
  const code = props.aspectCode
  // 如果没有传入 aspectCode，则不做校验，直接通过
  if (!code) return true

  await initAspectRatioMap()
  const ok = validAspectCodes.value.includes(code)
  if (!ok) {
    ElMessage.error(t('image.invalidAspectCode', { code }))
  }
  return ok
}

const initAspectRatioMap = async () => {
  if (Object.keys(aspectRatioMap.value).length > 0) return
  const list = await enumStore.getEnumOptions(IMAGE_ASPECT_ENUM_NAME)
  const map = {}
  const codes = []
  for (const it of list || []) {
    const code = it && it.value
    if (!code || typeof code !== 'string') continue
    codes.push(code)
    const ratio = extractRatio(it)
    map[code] = ratio || '1:1'
  }
  aspectRatioMap.value = map
  aspectEnumCodes.value = codes
}

// 根据当前 aspectCode 对应的理想比例，对图片实际宽高做校验，允许 1% 误差
const ensureImageAspectValid = async (file) => {
  const code = props.aspectCode
  if (!code) return true

  await initAspectRatioMap()
  const ratio = aspectRatioMap.value[code] || '1:1'
  const [w, h] = ratio.split(':').map((x) => Number(x))
  if (!w || !h) return true

  const expected = w / h

  const url = URL.createObjectURL(file)
  try {
    const actual = await new Promise((resolve, reject) => {
      const img = new Image()
      img.onload = () => {
        if (!img.naturalWidth || !img.naturalHeight) {
          reject(new Error('Failed to get image dimensions'))
          return
        }
        resolve(img.naturalWidth / img.naturalHeight)
      }
      img.onerror = () => reject(new Error('Failed to load image'))
      img.src = url
    })

    const diff = Math.abs(actual - expected) / expected
    if (diff > 0.01) {
      const actualRatio = `${Math.round(actual * 100) / 100}:1`
      await showAspectRatioAlert(t('image.aspectRatio', { expected: ratio, actual: actualRatio }))
      return false
    }
    return true
  } finally {
    URL.revokeObjectURL(url)
  }
}

const aspectRatioCss = computed(() => {
  const ratio = props.aspectCode ? aspectRatioMap.value[props.aspectCode] : undefined
  const r = ratio || '1:1'
  const [w, h] = r.split(':').map((x) => Number(x))
  if (!w || !h) return '1 / 1'
  return `${w} / ${h}` 
})

const ratioTip = computed(() => {
  if (!props.aspectCode) return ''
  const ratio = aspectRatioMap.value[props.aspectCode] || '1:1'
  return `${ratio}` 
})

onMounted(async () => {
  await initAspectRatioMap()
})

watch(
  () => props.aspectCode,
  async (v) => {
    if (v) {
      await initAspectRatioMap()
    }
  },
  { immediate: true }
)

watch(
  () => props.modelValue,
  (v) => {
    if (!v) {
      preview.value = ''
      return
    }
    if (!preview.value && props.previewUrl) {
      preview.value = props.previewUrl
    }
  }
)

watch(
  () => props.previewUrl,
  (u) => {
    if (u) {
      preview.value = u
      return
    }
    if (!props.modelValue) {
      preview.value = ''
    }
  },
  { immediate: true }
)

const beforeUpload = (file) => {
  if (backgroundOnly.value) return false
  const isImage = file.type.startsWith('image/')
  if (!isImage) {
    ElMessage.error(t('image.onlyImages'))
    return false
  }
  const max = props.maxSizeMB || 10
  const sizeOk = file.size / 1024 / 1024 <= max
  if (!sizeOk) {
    ElMessage.error(t('image.sizeLimit', { max }))
    return false
  }
  return true
}

const uploadRawFile = async (raw) => {
  if (!beforeUpload(raw)) return

  const key = props.uploadKey || localUploadKey
  if (pendingUploads.has(key)) return
  const completeUpload = props.completeUpload
  const aspectCode = props.aspectCode
  pendingUploads.add(key)
  try {
    const ok = await ensureAspectCodeValid()
    if (!ok) return

    const aspectOk = await ensureImageAspectValid(raw)
    if (!aspectOk) return

    const res = await uploadImage(raw, aspectCode)
    const img = res && res.data
    if (!img || !img.id) {
      throw new Error('Upload failed')
    }
    if (completeUpload) await completeUpload(img)
    emit('update:modelValue', img.id)
    preview.value = img.previewUrl || (img.formats && img.formats.thumbnail && img.formats.thumbnail.url) || img.url || ''
    emit('uploaded', img)
    ElMessage.success(t('image.uploadSuccess'))
  } catch (e) {
    showErrorOnce(e, e && e.msg ? e.msg : t('image.uploadFailed'))
  } finally {
    pendingUploads.delete(key)
  }
}

const doUpload = async (options) => {
  const raw = options?.file || null
  if (!raw) return

  await uploadRawFile(raw)
}

const onDragEnter = () => {
  if (backgroundOnly.value || uploading.value) return
  dragOver.value = true
}
const onDragOver = () => {
  if (backgroundOnly.value || uploading.value) return
  dragOver.value = true
}
const onDragLeave = () => {
  dragOver.value = false
}
const onDrop = async (evt) => {
  dragOver.value = false
  if (backgroundOnly.value || uploading.value) return
  const file = evt.dataTransfer?.files?.[0]
  if (!file) return
  await uploadRawFile(file)
}

const clear = () => {
  emit('update:modelValue', undefined)
  preview.value = ''
}
</script>

<style scoped src="@/assets/styles/image-remove.css"></style>

<style scoped>
.background-preview { display: flex; align-items: center; gap: 8px; }
.image-upload { display: inline-flex; }
.upload { display: inline-flex; }
.box {
  width: auto;
  height: 120px;
  aspect-ratio: v-bind(aspectRatioCss);
  border: 1px dashed var(--studio-border);
  border-radius: var(--studio-radius-md);
  background: var(--studio-surface-soft);
  position: relative;
  overflow: hidden;
  cursor: pointer;
}
.box.is-drag-over {
  border-color: var(--el-color-success);
  background: rgba(25, 179, 107, 0.08);
}
.placeholder {
  width: 100%;
  height: 100%;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 36px;
  color: var(--studio-text-subtle);
  user-select: none;
}
.img { width: 100%; height: 100%; }
.mask {
  position: absolute;
  inset: 0;
  background: rgba(0, 0, 0, 0.35);
  color: #fff;
  display: flex;
  align-items: center;
  justify-content: center;
  font-size: 12px;
}
.ratio-tip {
  position: absolute;
  top: 6px;
  left: 6px;
  padding: 2px 6px;
  border-radius: 6px;
  background: rgba(0, 0, 0, 0.45);
  color: #fff;
  font-size: 12px;
  line-height: 16px;
  z-index: 2;
  pointer-events: none;
}
</style>
