<template>
  <div class="image-selector">
    <FileDropZone class="picker-drop-zone" :disabled="uploading"><div class="hand-preview upload-preview" @click="triggerUpload">
      <el-icon class="upload-icon"><Plus /></el-icon>
      <span>{{ t('asset.uploadDial') }}</span>
      <input ref="uploadInput" type="file" :disabled="uploading" accept=".svg" style="display: none" @change="handleUpload" />
    </div></FileDropZone>
    <template v-for="(hand, index) in visibleDial" :key="index">
      <div class="hand-preview" 
           :class="{ active: selectedUrl === hand.url }" 
           @click="selectSVG(hand.url)">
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
import { isSvgFile, svgFileContainsRasterImage } from '@/utils/assetUploadValidation'

const { t } = useI18n()

const props = defineProps({
  selectedUrl: {
    type: String,
    required: true
  },
  availableTicks: {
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

const emit = defineEmits(['update:selectedUrl', 'update:availableTicks'])
const uploadInput = ref(null)
const showMore = ref(true)

// 计算可见的指针数量（每排显示3个，默认显示2排）
const visibleDial = computed(() => {
  if (showMore.value) {
    return props.availableTicks.slice(0, 6) // 显示前4个
  }
  return props.availableTicks
})

// 切换展开/收起状态
const toggleExpand = () => {
  showMore.value = !showMore.value
}

// 选择指针样式
const selectSVG = (url) => {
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
  if (!isSvgFile(file)) {
    ElMessage.warning(t('asset.uploadDialSvgOnly'))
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
    
    let imageUploadUrl = ''
    if (fileUrl && fileUrl.startsWith('data:')) {
      imageUploadUrl = await uploadBase64Image(fileUrl, 'hand')
    } else if (fileUrl && fileUrl.startsWith('blob:')) {
      imageUploadUrl = await uploadHandSVG(fileUrl, 'hand')
    } else if (fileUrl && fileUrl.startsWith('http')) {
      imageUploadUrl = fileUrl
    }

    // 调用上传回调
    props.onUpload(imageUploadUrl, file.name)

    ElMessage.success(t('asset.dialUploadSuccess'))
  } catch (error) {
    console.error('上传刻度失败:', error)
    showErrorOnce(error, t('asset.dialUploadFailed'))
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
  gap: 5px;
  flex-wrap: wrap;
}

.hand-preview {
  width: 120px;
  height: 120px;
  border: 1px solid #dcdfe6;
  border-radius: 4px;
  padding: 4px;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  transition: all 0.3s;
  position: relative;
}

.hand-preview:hover {
  border-color: #0f6b68;
}

.hand-preview img {
  width: 100px;
  height: 100px;
  object-fit: contain;
}

.hand-preview.active {
  border-color: #0f6b68;
  background-color: var(--studio-primary-soft);
}

.hand-preview span {
  font-size: 10px;
  margin-top: 6px;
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
