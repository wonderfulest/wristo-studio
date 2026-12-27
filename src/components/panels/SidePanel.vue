<template>
  <div class="side-panel">
    <div v-if="!isAddElementMode" class="add-element-button">
      <strong>{{ locale.startsWith('zh') ? '图层' : 'Layers' }}</strong>
      <el-button data-onboarding="add-element" class="op-btn" round type="primary" @click="switchToAddElement"><Plus :size="16" />{{ t('panel.addElement') }}</el-button>
    </div>

    <!-- 面板容器 -->
    <div class="panel-container">
      <AddElementPanel ref="addPanel" v-if="isAddElementMode" @switch-to-layer="switchToLayer" />
      <LayerPanel v-else />
    </div>

    <!-- 取消按钮，仅在添加元素面板时显示 -->
    <div v-if="isAddElementMode" class="cancel-button">
      <el-button round type="info" @click="switchToLayer" class="op-btn">{{ t('common.cancel') }}</el-button>
    </div>
  </div>
</template>

<script setup>
import { Plus } from 'lucide-vue-next'
import { ref, nextTick } from 'vue'
import AddElementPanel from './AddElementPanel.vue'
import LayerPanel from './LayerPanel.vue'
import { useI18n } from '@/i18n'

const { t, locale } = useI18n()

const addPanel = ref(null)
const isAddElementMode = ref(false)

const switchToAddElement = () => {
  isAddElementMode.value = true
}

const switchToLayer = () => {
  isAddElementMode.value = false
}

// 导出给子组件使用
defineExpose({
  switchToLayer,
  async insertFromToolbar(type) {
    switchToAddElement()
    await nextTick()
    if (type) await addPanel.value?.insertFromToolbar(type)
  }
})
</script>

<style scoped>
.side-panel {
  display: flex;
  flex-direction: column;
  height: 100%;
  position: relative;
  background: var(--studio-surface);
}

.add-element-button {
  padding: 14px;
  border-bottom: 1px solid var(--studio-border);
}

.panel-container {
  flex: 1;
  overflow: auto;
  min-height: 0;
}

.cancel-button {
  padding: 14px;
  border-top: 1px solid var(--studio-border);
  background: var(--studio-surface);
}

:deep(.el-button) {
  width: 100%;
}
.op-btn {
  font-size: 14px;
  height: 44px;
  border-radius: var(--studio-radius-md);
  font-weight: 750;
}

</style>
