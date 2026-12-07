<template>
  <div class="image-selector">
    <FileDropZone class="picker-drop-zone" :disabled="uploading"><div class="hand-preview upload-preview" @click="triggerUpload">
      <el-icon class="upload-icon"><Plus /></el-icon>
      <span>{{ t('asset.uploadHand') }}</span>
      <input
        ref="uploadInput"
        type="file" :disabled="uploading"
        accept=".svg,.png"
        style="display: none"
        @change="handleUpload"
      />
    </div></FileDropZone>
    <template v-for="(hand, index) in visibleHands" :key="index">
      <div 
        class="hand-preview"
        :class="{ active: selectedUrl === hand.url }"
        @click="selectHand(hand.url)"
      >
        <img :src="hand.url" :alt="hand.name" />
      </div>
    </template>
    <div v-if="showMore" class="hand-preview more-preview" @click="toggleExpand">
      <el-icon class="more-icon"><ArrowDown /></el-icon>
      <span>{{ t('common.more') }}</span>
    </div>
    <div v-else class="hand-preview more-preview" @click="toggleExpand">
      <el-icon class="more-icon"><ArrowUp /></el-icon>
      <span>{{ t('common.collapse') }}</span>
    </div>
  </div>
</template>

<script setup>
import FileDropZone from '@/components/common/FileDropZone.vue'
import { showErrorOnce } from '@/utils/errorMessage'

import { ref, defineEmits, defineProps, computed } from 'vue'
import { ElMessage } from 'element-plus'
import { Plus, ArrowDown, ArrowUp } from '@element-plus/icons-vue'
import { uploadBase64Image, uploadHandSVG } from '@/utils/image'
import { useI18n } from '@/i18n'
import { isPngFile, isSvgFile, svgFileContainsRasterImage } from '@/utils/assetUploadValidation'

const { t } = useI18n()

const props = defineProps({
  selectedUrl: {
    type: String,
    required: true
  },
  availableHands: {
    type: Array,
    required: true
  },
  onSelect: {
    type: Function,
    required: true
  },
  onUpload: {
    type: Function,
    required: true
  }
})

const emit = defineEmits(['update:selectedUrl', 'update:availableHands'])
const uploadInput = ref(null)
const showMore = ref(true)

// 计算可见的指针数量（每排显示5个，默认显示2排）
const visibleHands = computed(() => {
  if (showMore.value) {
    return props.availableHands.slice(0, 8) // 显示前10个（2排）
  }
  return props.availableHands
})

// 切换展开/收起状态
const toggleExpand = () => {
  showMore.value = !showMore.value
}

// 选择指针样式
const selectHand = (url) => {
  props.onSelect(url)
}

// 触发文件上传
const uploading = ref(false)
const triggerUpload = () => {
  if (uploading.value) return
  uploadInput.value.click()
}

// 处理文件上传
const handleUpload = async (event) => {
  const file = event.target.files[0]
  if (!file || uploading.value) return

  // 检查文件类型
  if (!isSvgFile(file) && !isPngFile(file)) {
    ElMessage.warning(t('asset.handSvgPngOnly'))
    return
  }

  uploading.value = true
  try {
    if (await svgFileContainsRasterImage(file)) {
      ElMessage.warning(t('asset.svgVectorOnly'))
      return
    }

    // 创建文件URL
    const fileUrl = URL.createObjectURL(file)
    
    let imageUpload = {}
    if (fileUrl && fileUrl.startsWith('data:')) {
      imageUpload = await uploadBase64Image(fileUrl, 'hand')
    } else if (fileUrl && fileUrl.startsWith('blob:')) {
      imageUpload = await uploadHandSVG(fileUrl, 'hand', file.name)
    } else if (fileUrl && fileUrl.startsWith('http')) {
      imageUpload.url = fileUrl
    }
    
    // 调用上传回调
    props.onUpload(imageUpload.url, file.name)

    ElMessage.success(t('asset.handUploadSuccess'))
  } catch (error) {
    console.error('上传指针失败:', error)
    showErrorOnce(error, t('asset.handUploadFailed'))
  } finally {
    uploading.value = false
    // 清空文件输入
    event.target.value = ''
  }
}
</script>

<style scoped>
.picker-drop-zone { width: 120px; padding: 8px; }
.picker-drop-zone .upload-preview { width: 100%; box-sizing: border-box; }
.image-selector {
  display: flex;
  gap: 10px;
  flex-wrap: wrap;
  max-width: 350px; /* 限制宽度，每排显示5个 */
}

.hand-preview {
  width: 60px;
  height: 60px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 4px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
}

.hand-preview:hover {
  border-color: #0f6b68;
}

.hand-preview.active {
  border-color: #0f6b68;
  background-color: var(--studio-primary-soft);
}

.hand-preview img {
  width: 40px;
  height: 40px;
  object-fit: contain;
}

.hand-preview span {
  font-size: 12px;
  margin-top: 4px;
  text-align: center;
}

.upload-preview {
  border: 1px dashed #dcdfe6;
  background-color: #f5f7fa;
}

.upload-preview:hover {
  border-color: #0f6b68;
  background-color: var(--studio-primary-soft);
}

.upload-icon {
  font-size: 24px;
  color: #909399;
  margin-bottom: 4px;
}

.upload-preview:hover .upload-icon {
  color: #0f6b68;
}

.more-preview {
  border: 1px dashed #dcdfe6;
  background-color: #f5f7fa;
}

.more-preview:hover {
  border-color: #0f6b68;
  background-color: var(--studio-primary-soft);
}

.more-icon {
  font-size: 24px;
  color: #909399;
  margin-bottom: 4px;
}

.more-preview:hover .more-icon {
  color: #0f6b68;
}
</style> 
