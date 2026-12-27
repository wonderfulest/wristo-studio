<template>
  <!-- 整组设置 -->
  <LayoutGroupSettings v-if="activeLayoutGroupId" />
  <GroupSettings v-else-if="activeElements.length > 1" :elements="activeElements"></GroupSettings>
  <LayoutVisibilityField :element-ids="layoutBindingElementIds" :apply-patch="layoutBindingElementIds.length === 1 ? applyConfigPatch : undefined" />
  <!-- 单个元素设置 -->
  <div class="settings-panel" v-if="activeElements.length == 1">
    <div class="settings-header">
      <div class="element-type">
        <Icon :icon="getElementIcon(activeElement?.eleType || '')" class="element-icon" />
        <span class="type-name">{{ getElementTypeName(activeElement) }}</span>
        <small style="margin-left:auto" v-if="activeConfig">X {{ Math.round(Number(activeConfig.left ?? activeElement?.left)) }} · Y {{ Math.round(Number(activeConfig.top ?? activeElement?.top)) }}</small>
      </div>
    </div>
    <component 
      :is="resolveSettingsComponent(activeElement?.eleType || '')" 
      :key="activeElement?.id"
      :element="activeElement" 
      :config="activeConfig"
      :apply-patch="applyConfigPatch"
      @update="handleUpdate"
      ref="settingsComponent"
    />
    <InteractionField v-if="supportsElementInteraction(activeConfig ?? activeElement)" :config="activeConfig" :element="activeElement" :apply-patch="applyConfigPatch" />
    <VisibilityExpressionField
      v-if="!['dynamicImage', 'imageSequence'].includes(activeElement?.eleType || '')"
      :config="activeConfig"
      :apply-patch="applyConfigPatch"
    />
  </div>
</template>

<script setup lang="ts">
import { computed, toRaw, watch } from 'vue'
import { useI18n } from '@/i18n'
import { elementConfigs } from '@/elements/schemaMap'
import { provideSelectionPreview } from '@/components/font-picker/selectionPreview'
import { useCanvasStore } from '@/stores/canvasStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { useHistoryStore } from '@/stores/historyStore'
import { useLayerStore } from '@/stores/layerStore'
import GroupSettings from '@/components/panels/settings/GroupSettings.vue'
import LayoutGroupSettings from '@/components/panels/settings/LayoutGroupSettings.vue'
import { supportsElementInteraction } from '@/engine/interaction/elementInteraction'
import InteractionField from '@/components/panels/settings/InteractionField.vue'
import VisibilityExpressionField from '@/components/panels/settings/VisibilityExpressionField.vue'
import LayoutVisibilityField from '@/components/panels/settings/LayoutVisibilityField.vue'
import { useLayoutGroupStore } from '@/stores/layoutGroupStore'
import { getSettingsComponent as getRegistrySettingsComponent } from '@/engine/registry/settingsRegistry'
import * as elementManager from '@/engine/managers/elementManager'
import type { FabricElement, ElementType } from '@/types/element'
import type { AnyElementConfig } from '@/types/elements'
import {
  handCalibrationState,
  startHandCalibration,
  stopHandCalibration,
} from '@/elements/hands/common/handCalibration'

const canvasStore = useCanvasStore()
provideSelectionPreview(() => canvasStore.canvas, () => canvasStore.activeIds)
const elementDataStore = useElementDataStore()
const historyStore = useHistoryStore()
const layerStore = useLayerStore()
const layoutGroupStore = useLayoutGroupStore()
const layoutBindingElementIds = computed(() => [...new Set([
  ...canvasStore.activeIds,
  ...canvasStore.activeLayoutGroupIds.flatMap(id => layoutGroupStore.groups.find(group => group.id === id)?.members.map(member => member.elementId) ?? []),
])])
const activeLayoutGroupId = computed(() => canvasStore.activeIds.length === 0
  && canvasStore.activeLayoutGroupIds.length === 1
  ? canvasStore.activeLayoutGroupIds[0]
  : '')
let configPatchQueue: Promise<void> = Promise.resolve()
let pendingConfigPatchCount = 0
const committedConfigById = new Map<string, AnyElementConfig>()

function cloneJsonData<T>(value: T): T {
  const rawValue = toRaw(value)
  if (typeof structuredClone === 'function') {
    try {
      return structuredClone(rawValue) as T
    } catch {
      // Element configs are JSON data; use JSON cloning if nested reactive values cannot be cloned.
    }
  }
  return JSON.parse(JSON.stringify(rawValue)) as T
}

const cloneElementConfig = (config: AnyElementConfig): AnyElementConfig => cloneJsonData(config)

// 通过 activeIds 从画布对象列表映射出当前选中的元素
const activeElements = computed<FabricElement[]>(() => {
  if (!canvasStore.canvas) return []
  const objects = canvasStore.canvas.getObjects()
  const idSet = new Set(canvasStore.activeIds)
  const activeObjects = objects.filter(
    (o) => (o as any).id && idSet.has(String((o as any).id)),
  )
  if (activeObjects.length > 0) {
    return activeObjects as FabricElement[]
  }

  const layerElements = canvasStore.activeIds
    .map((id) => layerStore.layers.find((layer) => String(layer.id) === String(id))?.element)
    .filter((element) => element)

  return layerElements as unknown as FabricElement[]
})

// 当前单选元素（仅当 activeElements.length === 1 时使用）
const activeElement = computed<FabricElement | null>(() => {
  return activeElements.value.length === 1 ? activeElements.value[0] : null
})

watch(
  activeElements,
  (elements) => {
    console.log('[element-settings] active elements changed', {
      canvasStoreActiveIds: canvasStore.activeIds,
      activeElementCount: elements.length,
      panelMode: elements.length > 1 ? 'group' : elements.length === 1 ? 'single' : 'empty',
      elements: elements.map((element: any) => ({
        id: element?.id,
        type: element?.type,
        eleType: element?.eleType,
        iconDisplayType: element?.iconDisplayType,
        amoledImageUrl: element?.amoledImageUrl,
      })),
    })
  },
  { immediate: true },
)

// 当前元素在 ElementDataStore 中的业务配置
const activeConfig = computed<AnyElementConfig | null>(() => {
  const el = activeElement.value as any
  const id = el?.id
  if (!id) return null
  return elementDataStore.getElementConfig(String(id))
})

watch(
  activeElement,
  (element, previousElement) => {
    const id = (element as any)?.id
    if (id == null || (element === previousElement && committedConfigById.has(String(id)))) return
    const lockedId = String(id)
    const storedConfig = elementDataStore.getElementConfig(lockedId)
    if (storedConfig) {
      committedConfigById.set(lockedId, cloneElementConfig(storedConfig))
    } else {
      committedConfigById.delete(lockedId)
    }
  },
  { immediate: true, flush: 'sync' },
)

watch(activeElement, (element) => {
  if (!handCalibrationState.active) return
  const id = (element as any)?.id
  const type = String((element as any)?.eleType ?? '')
  if (id != null && ['hourHand', 'fourthHand', 'minuteHand', 'secondHand', 'rotatingHand'].includes(type)) {
    startHandCalibration(String(id))
    return
  }
  stopHandCalibration()
})

// 获取元素图标
const getElementIcon = (type: string) => {
  // 遍历所有分类和元素类型查找对应的图标
  for (const category of Object.values(elementConfigs)) {
    for (const [elementType, config] of Object.entries(category)) {
      if (elementType === type) {
        return config.icon
      }
    }
  }
  return 'material-symbols:draft-outline' // 默认图标
}

// 获取元素类型名称
const { t } = useI18n()
const getElementTypeName = (layer: any) => {
  if (!layer) return ''
  const key = 'addElement.type.' + layer.eleType
  const label = t(key)
  return label === key ? layer.eleType : label
}

// 通过 settingsRegistry 解析 Settings 组件（所有 Settings 均已迁移到 panels/settings 下）
const resolveSettingsComponent = (type: string) => {
  const eleType = type as ElementType
  return eleType ? getRegistrySettingsComponent(eleType) : null
}

const handleUpdate = () => {
  canvasStore.canvas?.renderAll()
}

// 通用配置更新：同时更新 ElementDataStore 与 FabricElement
const applyConfigPatch = computed(() => {
  const el = activeElement.value as any
  if (!el?.id) return undefined
  const lockedId = String(el.id)
  return async (patch: Partial<AnyElementConfig>): Promise<void> => {
    const queuedPatch = cloneJsonData(patch)
    if (pendingConfigPatchCount === 0) {
      const storedConfig = elementDataStore.getElementConfig(lockedId)
      if (storedConfig) {
        committedConfigById.set(lockedId, cloneElementConfig(storedConfig))
      }
    }
    pendingConfigPatchCount += 1
    const queuedOperation = configPatchQueue.then(async () => {
      if (String(el.eleType ?? '') === 'goalArc') {
        console.groupCollapsed('[goalArc.ElementSettings] applyConfigPatch')
        console.log('lockedId', lockedId)
        console.log('patch', queuedPatch)
        console.log('activeElementBefore', {
          id: el.id,
          left: el.left,
          top: el.top,
          width: el.width,
          height: el.height,
          scaleX: el.scaleX,
          scaleY: el.scaleY,
          segmentMode: el.segmentMode,
          segments: el.segments,
          gapAngle: el.gapAngle,
          objectCount: el.getObjects?.().length,
        })
        console.log('storeBefore', elementDataStore.getElementConfig(lockedId))
        console.groupEnd()
      }

      let committedConfig = committedConfigById.get(lockedId)
      if (!committedConfig) {
        const storedConfig = elementDataStore.getElementConfig(lockedId)
        if (storedConfig) {
          committedConfig = cloneElementConfig(storedConfig)
          committedConfigById.set(lockedId, committedConfig)
        }
      }
      const baselineConfig = committedConfig ? cloneElementConfig(committedConfig) : null
      const commitBase = baselineConfig ?? cloneElementConfig({
        id: lockedId,
        eleType: el.eleType,
      } as AnyElementConfig)
      const nextCommittedConfig = cloneElementConfig({
        ...commitBase,
        ...queuedPatch,
        id: lockedId,
        eleType: commitBase.eleType,
      } as AnyElementConfig)
      const canvasPatch = queuedPatch
      try {
        // 更新数据层（始终从最后一次成功提交的基线应用本次补丁）
        elementDataStore.upsertElement(commitBase)
        elementDataStore.patchElement(lockedId, queuedPatch as AnyElementConfig)
        // 更新画布元素（按 id resolve 真实对象）
        await elementManager.updateElementById(lockedId, canvasPatch)
        // await 期间 panel 可能已提前修改 Store；用确定的提交结果覆盖并刷新基线。
        elementDataStore.upsertElement(nextCommittedConfig)
        committedConfigById.set(lockedId, cloneElementConfig(nextCommittedConfig))
        historyStore.saveState(`settings:${lockedId}`)
      } catch (error) {
        if (baselineConfig) {
          elementDataStore.upsertElement(baselineConfig)
          committedConfigById.set(lockedId, cloneElementConfig(baselineConfig))
        }
        throw error
      }
    })
    const operation = queuedOperation.finally(() => {
      pendingConfigPatchCount = Math.max(0, pendingConfigPatchCount - 1)
    })

    configPatchQueue = operation.catch(() => undefined)
    return operation
  }
})
</script>

<style scoped>
.settings-panel {
  background: transparent;
  border: 0;
  border-radius: 0;
  padding: 0;
  margin-top: 0;
  box-shadow: none;
  width: 100%;
}

.settings-title {
  margin: 0 0 12px;
  font-size: 16px;
  color: var(--studio-text);
  font-weight: 800;
  border-bottom: 1px solid var(--studio-border);
  padding-bottom: 10px;
}

.settings-content {
  display: flex;
  flex-wrap: wrap;
  gap: 20px;
}

.settings-section {
  flex: 1;
  min-width: 200px;
}

.setting-item {
  margin-bottom: 12px;
}

.setting-item label {
  display: block;
  margin-bottom: 4px;
  color: var(--studio-text-muted);
  font-size: 14px;
  font-weight: 650;
}

input[type='number'],
input[type='color'],
select {
  width: 100%;
  min-height: 36px;
  padding: 6px 10px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  font-size: 14px;
  background-color: var(--studio-surface);
  color: var(--studio-text);
  cursor: pointer;
}

.align-buttons {
  display: flex;
  gap: 8px;
}

.align-buttons button {
  padding: 6px 12px;
  border: 1px solid var(--studio-border);
  border-radius: var(--studio-radius-md);
  background: var(--studio-surface);
  color: var(--studio-text-muted);
  cursor: pointer;
  transition: all 0.2s;
}

.align-buttons button.active {
  background: var(--studio-primary);
  color: white;
  border-color: var(--studio-primary);
}

.position-inputs {
  display: flex;
  gap: 12px;
}

.position-inputs div {
  flex: 1;
  display: flex;
  align-items: center;
  gap: 4px;
}

.position-inputs input {
  width: 80px;
}

.settings-header {
  margin-bottom: 12px;
}

.element-type {
  display: flex;
  align-items: center;
  gap: 8px;
  min-height: 28px;
  padding: 0 2px;
  background: transparent;
  border: 0;
  border-radius: 0;
}

.element-icon {
  width: 24px;
  height: 24px;
  color: var(--studio-primary);
}

.type-icon {
  font-size: 16px;
}

.type-name {
  font-size: 14px;
  color: var(--studio-text-muted);
  font-weight: 700;
}

.section-title {
  font-size: 14px;
  color: var(--studio-text-muted);
  margin: 16px 0 8px;
  padding-bottom: 4px;
  border-bottom: 1px dashed var(--studio-border);
  font-weight: 750;
}

select:hover {
  border-color: var(--studio-primary);
}

select:focus {
  outline: none;
  border-color: var(--studio-primary);
  box-shadow: 0 0 0 2px rgba(15, 107, 104, 0.18);
}

.position-group {
  margin-bottom: 12px;
}

.position-label {
  font-size: 12px;
  color: var(--studio-text-subtle);
  margin-bottom: 4px;
}
</style>
