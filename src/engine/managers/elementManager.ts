import { captureInteraction } from '@/engine/interaction/elementInteraction'
import { installInteractionGuides } from '@/engine/interaction/interactionGuides'
/**
 * ElementManager
 * 统一入口：基于 ElementRegistry 分发到各自元素 handler
 * - 创建 / 销毁 Fabric 对象
 * - 根据业务配置渲染 / 更新 group
 * - 内部维护 `id -> FabricObject` 的 Map 或 Registry
 */
import type { ElementType, FabricElement } from '@/types/element'
import { getElementHandler, restoreElementRuntime } from '@/engine/registry/elementRegistry'
import type { AnyElementConfig } from '@/types/elements'
import { useLayerStore } from '@/stores/layerStore'
import { useCanvasStore } from '@/stores/canvasStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { useHistoryStore } from '@/stores/historyStore'
import { getFontSizeByStep } from '@/utils/fontSize'
import { normalizeDisplayStates } from '@/utils/displayStates'
import type { ElementRenderContext } from '@/engine/runtime/elementRenderContext'
import { assertElementRenderCurrent } from '@/engine/runtime/elementRenderContext'
import {
  applyStableBusinessPosition,
  captureBusinessPosition,
  captureRuntimePosition,
  restoreUnpatchedRuntimePosition,
  syncWidgetBusinessPosition,
} from '@/engine/geometry/elementPositionStability'
import { collectExplicitColorBindings } from '@/engine/services/explicitColorBindingService'
import { rememberLastEditedElementStyle } from '@/engine/services/elementStyleMemory'
import { parseExpression } from '@/engine/expression/parser'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
import {
  moveLayoutGroupByProxyCenter,
  removeElementFromLayoutGroups,
  scheduleReflowForElement,
} from '@/engine/layout/studioLayoutController'

// 运行时缓存：id -> FabricElement
// 作为轻量级 Registry，供各元素 handler / 设置面板按 id O(1) 查找 Group
const elementMap = new Map<string, FabricElement>()

export function registerElementInstance(element: FabricElement | null | undefined) {
  if (!element) return
  const id = (element as any).id
  if (id == null) return
  restoreElementRuntime(element)
  elementMap.set(String(id), element)
}

export function syncElementInstancesFromCanvas(elements: FabricElement[]) {
  elementMap.clear()
  elements.forEach((element) => registerElementInstance(element))
}

export function unregisterElementInstance(target: string | FabricElement | null | undefined) {
  if (!target) return
  const id = typeof target === 'string' ? target : (target as any).id
  if (id == null) return
  elementMap.delete(String(id))
}

export function getElementById(id: string | number | null | undefined): FabricElement | undefined {
  if (id == null) return undefined
  const element = elementMap.get(String(id))
  if (!element) return undefined

  const canvas = useCanvasStore().canvas
  if (!canvas) return element

  const isStillOnCanvas = (canvas.getObjects?.() || []).some((o: any) => o === element)
  if (isStillOnCanvas) return element

  elementMap.delete(String(id))
  return undefined
}

export function applySharedElementPatch(
  element: FabricElement | Record<string, unknown>,
  patch: Partial<AnyElementConfig> | Record<string, unknown>,
): void {
  if (Object.prototype.hasOwnProperty.call(patch, 'interaction')) {
    element.interaction = patch.interaction == null ? undefined : JSON.parse(JSON.stringify(patch.interaction))
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'layoutVisibility')) {
    element.layoutVisibility = patch.layoutVisibility
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'visibility')) {
    const visibility = (patch as any).visibility
    ;(element as any).visibility = visibility?.mode === 'expression' && typeof visibility.expression?.source === 'string'
      ? {
          ...visibility,
          expression: parseExpression(visibility.expression.source, DEFAULT_EXPRESSION_TOKEN_CATALOG),
        }
      : visibility
  }
  if (Object.prototype.hasOwnProperty.call(patch, 'layerName')) {
    ;(element as any).layerName = (patch as any).layerName
  }
}

export async function addElement(
  type: ElementType,
  config: AnyElementConfig,
  renderContext?: ElementRenderContext,
): Promise<FabricElement | null | undefined> {
  const handler = getElementHandler(type)
  if (!handler || !handler.add) {
    throw new Error(`[ElementManager] addElement: unknown type ${type}`)
  }
  assertElementRenderCurrent(renderContext)
  ;(config as any).displayStates = normalizeDisplayStates((config as any).displayStates, config)
  // 标准化调用：由调用方保证 config.eleType 与 type 一致
  const element = await handler.add(config, renderContext) as FabricElement | null | undefined
  assertElementRenderCurrent(renderContext)
  if (element) {
    ;(element as any).displayStates = normalizeDisplayStates((config as any).displayStates, config)
    applySharedElementPatch(element, config)
    const canvas = useCanvasStore().canvas
    if (canvas && element.interaction?.action === 'complication') installInteractionGuides(canvas as any)
    if (config.interaction !== undefined && element.id != null) {
      element.interaction = captureInteraction(element)
      useElementDataStore().patchElement(String(element.id), { interaction: element.interaction } as any)
    }
    const colorBindings = collectExplicitColorBindings(config as unknown as Record<string, unknown>)
    Object.assign(element as any, colorBindings)
    const id = (element as any).id
    if (id != null && Object.keys(colorBindings).length > 0) {
      useElementDataStore().patchElement(String(id), colorBindings as Partial<AnyElementConfig>)
    }
  }
  registerElementInstance(element as any)
  return element
}

export async function updateElement(element: FabricElement, patch: any): Promise<void> {
  if (!element) return

  const id = (element as any).id
  let resolved: FabricElement = element
  if (id != null) {
    const fromMap = getElementById(id)
    if (fromMap) {
      resolved = fromMap
    } else {
      const canvasStore = useCanvasStore()
      const canvas = canvasStore.canvas
      const found = (canvas?.getObjects?.() || []).find((o: any) => o?.id != null && String(o.id) === String(id)) as FabricElement | undefined
      if (found) {
        resolved = found
        registerElementInstance(found)
      }
    }
  }

  const type = (resolved as any).eleType as ElementType | undefined
  if (!type) {
    console.warn('[ElementManager] updateElement: element has no eleType', { element: resolved, patch })
    return
  }
  const handler = getElementHandler(type)
  const handlerOwnsRuntimePosition = type === 'rotatingHand'
  applySharedElementPatch(resolved, patch)
  const interactionCanvas = useCanvasStore().canvas
  if (interactionCanvas && resolved.interaction?.action === 'complication') installInteractionGuides(interactionCanvas as any)
  if (!handler || !handler.update) {
    console.warn('[ElementManager] updateElement: no update handler for type', { type, element: resolved, patch })
    if (id != null) {
      useElementDataStore().patchElement(String(id), patch as Partial<AnyElementConfig>)
      useLayerStore().applyPreviewVisibility()
      const persisted = useElementDataStore().getElementConfig(String(id)) as unknown as Record<string, unknown> | null
      rememberLastEditedElementStyle(
        { ...(resolved as any), ...(persisted || {}) },
        patch as Record<string, unknown>,
      )
    } else {
      rememberLastEditedElementStyle(resolved as any, patch as Record<string, unknown>)
    }
    if (id != null) scheduleReflowForElement(String(id))
    return
  }
  const positionPatch = (patch ?? {}) as Record<string, unknown>
  for (const field of [
  ]) {
    if (Object.prototype.hasOwnProperty.call(positionPatch, field)) {
      ;(resolved as any)[field] = positionPatch[field]
    }
  }
  const elementDataStore = useElementDataStore()
  // ActiveSelection can expose parent-relative runtime coordinates while the
  // store keeps canvas/business coordinates. Preserve both coordinate planes.
  const persistedBefore = id != null
    ? elementDataStore.getElementConfig?.(String(id)) as unknown as Record<string, unknown> | null
    : null
  const runtimePositionBefore = captureRuntimePosition(resolved)
  const businessPositionBefore = captureBusinessPosition(resolved, persistedBefore)

  try {
    Object.assign(resolved as any, collectExplicitColorBindings(positionPatch))
    await handler.update(resolved, patch)
  } catch (error) {
    if (restoreUnpatchedRuntimePosition(resolved, runtimePositionBefore, positionPatch)) {
      useCanvasStore().canvas?.requestRenderAll?.()
    }
    throw error
  }

  if (id != null) {
    const canvasStore = useCanvasStore()
    const canvas = canvasStore.canvas
    const current = ((canvas?.getObjects?.() || []).find(
      (o: any) => o?.id != null && String(o.id) === String(id),
    ) as FabricElement | undefined) ?? resolved
    applySharedElementPatch(current, { interaction: resolved.interaction })
    const positionRestored = handlerOwnsRuntimePosition
      ? false
      : restoreUnpatchedRuntimePosition(current, runtimePositionBefore, positionPatch)

    let stableBusinessPosition = applyStableBusinessPosition({}, businessPositionBefore, positionPatch)
    try {
      const encoded = handler.encode?.(current)
      if (encoded) {
        applySharedElementPatch(encoded as any, current as any)
        if (current.interaction !== undefined) encoded.interaction = captureInteraction(current)
        Object.assign(encoded as any, collectExplicitColorBindings(current as unknown as Record<string, unknown>))
        const stableEncoded = applyStableBusinessPosition(encoded as any, businessPositionBefore, positionPatch)
        stableBusinessPosition = stableEncoded
        syncWidgetBusinessPosition(current, stableEncoded)
        elementDataStore.upsertElement(stableEncoded as AnyElementConfig)
      } else {
        syncWidgetBusinessPosition(current, stableBusinessPosition)
        elementDataStore.patchElement?.(String(id), stableBusinessPosition as Partial<AnyElementConfig>)
      }
    } catch {
      syncWidgetBusinessPosition(current, stableBusinessPosition)
      elementDataStore.patchElement?.(String(id), stableBusinessPosition as Partial<AnyElementConfig>)
    }

    if (positionRestored) canvas?.requestRenderAll?.()
    registerElementInstance(current)
    useLayerStore().applyPreviewVisibility?.()
    const persisted = elementDataStore.getElementConfig(String(id)) as unknown as Record<string, unknown> | null
    rememberLastEditedElementStyle(
      { ...(current as any), ...(persisted || {}) },
      patch as Record<string, unknown>,
    )
  } else {
    rememberLastEditedElementStyle(resolved as any, patch as Record<string, unknown>)
  }

  if (id != null) scheduleReflowForElement(String(id))

}

export async function updateElementById(id: string | number | null | undefined, patch: any): Promise<void> {
  if (id == null) return
  const resolved = getElementById(id)
  if (resolved) {
    await updateElement(resolved, patch)
    return
  }
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  const found = (canvas?.getObjects?.() || []).find((o: any) => o?.id != null && String(o.id) === String(id)) as FabricElement | undefined
  if (!found) return
  registerElementInstance(found)
  await updateElement(found, patch)
}

export function removeElement(element: FabricElement) {
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const canvas = canvasStore.canvas
  if (!canvas || !element) return

  const id = (element as any).id
  if (id != null) removeElementFromLayoutGroups(String(id))

  // 为了兼容从 LayerPanel 传入的 Vue Proxy（不是画布上的真实 FabricObject 引用），
  // 这里优先通过 canvas.getObjects() 按 id 找一次真正挂在画布上的对象。
  const allObjects = (canvas.getObjects?.() || []) as any[]
  const resolvedTarget = (id != null ? allObjects.find((o) => (o as any)?.id != null && String((o as any).id) === String(id)) : undefined) || (element as any)

  try {
    canvas.remove(resolvedTarget as any)
  } catch (e) {
    console.warn('[ElementManager] removeElement: remove from canvas failed', { id: (element as any).id, e })
  }

  // 从运行时 Registry 中移除
  try {
    unregisterElementInstance(resolvedTarget as any)
  } catch (e) {
    console.warn('[ElementManager] removeElement: unregister element instance failed', { id: (element as any).id, e })
  }

  // 从 elementDataStore 中移除
  const elementDataStore = useElementDataStore()
  elementDataStore.removeElement(String(id))

  try {
    if (id != null) {
      layerStore.removeLayer(String(id))
    }
  } catch (e) {
    console.warn('[ElementManager] removeElement: remove layer failed', { id: (element as any).id, e })
  }

  useHistoryStore().saveState('remove:element', { coalesceIfSameFabric: true })
}

/**
 * 轻推当前选中元素（方向键/Shift+方向键）。
 */
export function nudgeSelection(direction: 'left' | 'right' | 'up' | 'down', step: number): void {
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  if (!canvas) return

  const dx = direction === 'left' ? -step : direction === 'right' ? step : 0
  const dy = direction === 'up' ? -step : direction === 'down' ? step : 0
  if (!dx && !dy) return

  const actives = canvas.getActiveObjects() as any[]
  if (!actives || actives.length === 0) return

  actives.forEach((obj) => {
    if (!obj) return
    const left = Number(obj.left ?? 0)
    const top = Number(obj.top ?? 0)
    const nextLeft = left + dx
    const nextTop = top + dy
    obj.set({ left: nextLeft, top: nextTop })
    obj.setCoords?.()
    if (String(obj.eleType ?? '') === 'layoutGroupProxy' && obj.layoutGroupId != null) {
      const center = obj.getCenterPoint?.()
      if (center && Number.isFinite(center.x) && Number.isFinite(center.y)) {
        moveLayoutGroupByProxyCenter(String(obj.layoutGroupId), Number(center.x), Number(center.y))
      }
      return
    }
    if (obj.id != null) {
      useElementDataStore().patchElement(String(obj.id), { left: nextLeft, top: nextTop } as any)
    }
  })

  canvas.requestRenderAll?.()
  const ids = actives.map(obj => obj?.eleType === 'layoutGroupProxy' ? obj.layoutGroupId : obj?.id)
  useHistoryStore().saveState(`nudge:${direction}`, {
    nudgeKey: ids.every(id => id != null) ? JSON.stringify(ids) : undefined,
  })
}

/**
 * 调整当前选中元素的字体大小（用于 Shift + +/-）。
 */
export function changeSelectionFontSize(delta: number): void {
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  if (!canvas) return

  const actives = canvas.getActiveObjects() as any[]
  if (!actives || actives.length === 0) return

  actives.forEach((obj) => {
    if (!obj) return
    const current = Number((obj as any).fontSize ?? 0)
    if (!Number.isFinite(current)) return
    const next = getFontSizeByStep(current, delta)
    if (next === current) return
    ;(obj as any).set?.('fontSize', next)
    obj.setCoords?.()
    if ((obj as any).id != null) {
      useElementDataStore().patchElement(String((obj as any).id), { fontSize: next } as any)
    }
  })

  canvas.requestRenderAll?.()
  useHistoryStore().saveState(`font-size:${delta > 0 ? 'increase' : 'decrease'}`)
}
