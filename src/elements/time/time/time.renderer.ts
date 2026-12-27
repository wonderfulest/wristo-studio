import { nanoid } from 'nanoid'
import { normalizeDisplayStates } from '@/utils/displayStates'
import { FabricText, TextProps } from 'fabric'
import { useCanvasStore } from '@/stores/canvasStore'
import { useLayerStore } from '@/stores/layerStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { getSimulatedNow } from '@/engine/simulator/simulatedClock'
import { formatTimePreview, normalizeHourFormatRenderConfig } from './formatTimePreview'
import type { TimeElementConfig } from '@/types/elements'
import type { FabricElement } from '@/types/element'
import type { ElementRenderContext } from '@/engine/runtime/elementRenderContext'
import { assertElementRenderCurrent } from '@/engine/runtime/elementRenderContext'
import type { ElementUpdateContext } from '@/engine/registry/elementRegistry'
import { applyCurrentElementPreviewFont, resolveCurrentElementPreviewFont } from '@/composables/useGarminSystemFont'
import { savedTextStyle } from '@/features/bitmap-font-maker/recipePreview'
import { getPersistedTextFont, getSavedFontFamily } from '@/utils/systemFontElement'

type TimeElementOptions = TimeElementConfig & TextProps

export { invalidateBitmapTimeFontCache } from '@/elements/common/bitmapGlyphGroup'
import { createBitmapGlyphGroup as createBitmapTimeGroup } from '@/elements/common/bitmapGlyphGroup'
const bitmapUpdateLocks = new Set<string>()

// 确保同一 id 的 bitmap 时间元素在画布上只存在一个 Group
function removeBitmapTimeGroupsById(canvas: any, id: string) {
  if (!canvas || !canvas.getObjects) return
  const objects = canvas.getObjects()
  objects.forEach((o: any) => {
    if (!o) return
    if (o.eleType !== 'time') return
    if (!o.bitmapFontId) return
    if (String(o.id) !== String(id)) return
    canvas.remove(o)
  })
}

function formatTime(date: Date, formatter: number) {
  return formatTimePreview(date, formatter)
}

export async function createTime(
  config: TimeElementConfig,
  renderContext?: ElementRenderContext,
): Promise<FabricElement> {
  config = normalizeHourFormatRenderConfig(config)
  config = { ...config, displayStates: normalizeDisplayStates(config.displayStates, config) }
  assertElementRenderCurrent(renderContext)
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const elementDataStore = useElementDataStore()

  if (!canvasStore.canvas) {
    console.error('[time/createTime] Canvas is not initialized, cannot add time element', {
      config,
    })
    throw new Error('Canvas is not initialized, cannot add time element')
  }

  const canvas = canvasStore.canvas as any

  try {
    const text = formatTime(getSimulatedNow(), config.formatter)
    const id = config.id || nanoid()
    // bitmap 模式：创建由图片组成的 Group
    if (config.fontRenderType === 'bitmap' && config.bitmapFontId) {
      const group = await createBitmapTimeGroup({
        id,
        text,
        options: config,
      })
      assertElementRenderCurrent(renderContext)
      
      // 先移除画布上同 id 的旧 bitmap Group，避免同一个元素残留多份
      removeBitmapTimeGroupsById(canvas, String(id))
      canvas.add(group as any)
      layerStore.addLayer(group as any)
      canvas.setActiveObject(group as any)
      canvas.renderAll()

      elementDataStore.upsertElement({
        id: String(id),
        eleType: 'time',
        left: (group as any).left,
        top: (group as any).top,
        originX: (group as any).originX,
        originY: (group as any).originY,
        fill: (group as any).fill,
        fontSize: config.fontSize,
        fontFamily: config.fontFamily,
        formatter: config.formatter,
        fontRenderType: 'bitmap',
        bitmapFontId: config.bitmapFontId,
        fontGap: config.fontGap,
      } as any)
      return group as any
    }

    // 默认：使用文本渲染
    const previewFont = resolveCurrentElementPreviewFont(config, text)
    const timeOptions: Partial<TimeElementOptions> = {
      id,
      eleType: 'time',
      displayStates: config.displayStates,
      left: config.left,
      top: config.top,
      originX: config.originX as any,
      originY: config.originY as any,
      fill: config.fill ?? '#ffffff',
      fontSize: Number(previewFont.fontSize),
      fontFamily: String(previewFont.fontFamily ?? 'roboto-condensed-regular'),
      formatter: config.formatter,
      fontRenderType: config.fontRenderType ?? 'truetype',
      bitmapFontId: config.fontRenderType === 'bitmap' ? config.bitmapFontId ?? null : null,
      hasControls: false,
      evented: true,
      selectable: true,
      lockScalingX: false,
      lockScalingY: false,
    }

    const element = new FabricText(text, timeOptions as TimeElementOptions)
    applyCurrentElementPreviewFont(element, config, text)
    assertElementRenderCurrent(renderContext)
    canvas.add(element as FabricText)
    layerStore.addLayer(element as any)
    canvas.setActiveObject(element as FabricText)
    canvas.renderAll()
    elementDataStore.upsertElement({
      id: String(id),
      eleType: 'time',
      left: (element as any).left,
      top: (element as any).top,
      originX: (element as any).originX,
      originY: (element as any).originY,
      fill: savedTextStyle(element).fill,
      ...getPersistedTextFont(config, element),
      formatter: config.formatter,
      fontRenderType: (element as any).fontRenderType,
      bitmapFontId: config.fontRenderType === 'bitmap' ? config.bitmapFontId ?? null : null,
      fontGap: (config as any).fontGap,
    } as any)
    return element as any
  } catch (error) {
    throw error
  }
}

export async function updateTime(element: FabricElement, config: Partial<TimeElementConfig> & { simulatedTime?: Date }, context: ElementUpdateContext = {}): Promise<void> {
  config = normalizeHourFormatRenderConfig(config)
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const elementDataStore = useElementDataStore()

  if (!canvasStore.canvas) return

  const canvas: any = canvasStore.canvas
  const obj: FabricElement = canvas.getObjects().find((o: any) => o.id === element.id)
  if (!obj) return

  const syncLayerElementRef = (id: string, newEl: any) => {
    const layer = layerStore.layers.find((l: any) => l.id === id)
    if (layer) {
      layer.element = newEl
    }
  }

  const isGroup = (obj as any).type === 'group'

  const patchConfigFromObject = (target: any) => {
    if (context.persist === false || !target?.id) return
    elementDataStore.patchElement(String(target.id), {
      left: target.left,
      top: target.top,
      originX: target.originX,
      originY: target.originY,
      fill: savedTextStyle(target).fill,
      fontSize: target.fontSize,
      fontFamily: getSavedFontFamily(target),
      formatter: target.formatter,
      fontRenderType: target.fontRenderType,
      bitmapFontId: target.bitmapFontId,
      fontGap: (target as any).fontGap,
    } as any)
  }

  // 从 bitmap 切回 truetype：用 FabricText 替换 Group（用真实类型判断）
  if (config.fontRenderType === 'truetype' && isGroup) {
    try {
      const formatter = config.formatter ?? (obj as any).formatter ?? 0
      const text = formatTime(getSimulatedNow(), Number(formatter))

      const timeOptions: Partial<TimeElementOptions> = {
        id: String(obj.id || element.id || nanoid()),
        eleType: 'time',
        left: config.left ?? obj.left,
        top: config.top ?? obj.top,
        originX: (config.originX ?? obj.originX) as any,
        originY: (config.originY ?? obj.originY) as any,
        fill: config.fill ?? (obj as any).fill ?? '#ffffff',
        fontSize: Number(config.fontSize ?? (obj as any).fontSize ?? 14),
        fontFamily: config.fontFamily ?? getSavedFontFamily(obj, 'roboto-condensed-regular'),
        formatter,
        fontRenderType: 'truetype',
        bitmapFontId: null,
        hasControls: false,
        evented: true,
        selectable: true,
        lockScalingX: false,
        lockScalingY: false,
      }

      const newText: any = new FabricText(text, timeOptions as TimeElementOptions)
      applyCurrentElementPreviewFont(newText, {
        fontFamily: timeOptions.fontFamily,
        fontSize: timeOptions.fontSize,
        fill: timeOptions.fill,
      }, text)
      newText.id = (timeOptions as any).id
      newText.eleType = 'time'
      newText.fontRenderType = 'truetype'
      newText.bitmapFontId = null
      newText.set({
        scaleX: Number(obj.scaleX ?? 1),
        scaleY: Number(obj.scaleY ?? 1),
        hasControls: false,
        evented: true,
        selectable: true,
        lockScalingX: false,
        lockScalingY: false,
      })

      const index = canvas.getObjects().indexOf(obj)
      canvas.remove(obj)
      canvas.add(newText)
      if (index >= 0) {
        canvas.moveObjectTo(newText, index)
      }
      syncLayerElementRef(String((newText as any).id), newText)
      canvas.setActiveObject(newText as any)
      canvas.renderAll()

      patchConfigFromObject(newText)
    } catch (e) {
      console.warn('[time/updateElement] switch bitmap->truetype failed', e)
    }
    return
  }

  // 从 truetype 切到 bitmap：用 Group 替换 FabricText（需要 bitmapFontId）
  if (config.fontRenderType === 'bitmap' && !isGroup) {
    const fontId = config.bitmapFontId ?? (obj as any).bitmapFontId
    if (fontId) {
      try {
        const lockId = String(obj.id || element.id || '')
        if (lockId && bitmapUpdateLocks.has(lockId)) {
          return
        }
        if (lockId) bitmapUpdateLocks.add(lockId)
        const formatter = config.formatter ?? (obj as any).formatter ?? 0
        const text = formatTime(getSimulatedNow(), Number(formatter))
        const group = await createBitmapTimeGroup({
          id: String(obj.id || element.id || nanoid()),
          text,
          options: {
            ...(config as any),
            id: String(obj.id || element.id || nanoid()),
            eleType: 'time',
            left: config.left ?? obj.left,
            top: config.top ?? obj.top,
            originX: (config.originX ?? obj.originX) as any,
            originY: (config.originY ?? obj.originY) as any,
            fontSize: config.fontSize ?? (obj as any).fontSize,
            formatter,
            fontRenderType: 'bitmap',
            bitmapFontId: fontId,
            fontGap: (config as any).fontGap ?? (obj as any).fontGap,
            topBase: 0,
          } as TimeElementConfig,
        })
        ;(group as any).set?.({
          scaleX: Number(obj.scaleX ?? 1),
          scaleY: Number(obj.scaleY ?? 1),
          hasControls: false,
          evented: true,
          selectable: true,
          lockScalingX: false,
          lockScalingY: false,
        })

        const index = canvas.getObjects().indexOf(obj)
        canvas.remove(obj)
        removeBitmapTimeGroupsById(canvas, String(obj.id || element.id || ''))
        canvas.add(group as any)
        if (index >= 0) {
          canvas.moveObjectTo(group as any, index)
        }
        syncLayerElementRef(String((group as any).id), group)
        canvas.setActiveObject(group as any)
        canvas.renderAll()

        console.debug('[time/updateElement] switched truetype->bitmap', { id: (group as any).id, fontId })
        patchConfigFromObject(group)
      } catch (e) {
        console.warn('[time/updateElement] switch truetype->bitmap failed', e)
      } finally {
        const lockId = String(obj.id || element.id || '')
        if (lockId) bitmapUpdateLocks.delete(lockId)
      }
      return
    }
  }

  // bitmap Group 的属性更新：避免对 Group 调用 set('text', ...)，统一采用重建方式
  if (isGroup && (config.fontRenderType == null || config.fontRenderType === 'bitmap')) {
    const fontId = config.bitmapFontId ?? (obj as any).bitmapFontId
    if (fontId) {
      const simulatedTime = config.simulatedTime
      const formatter = config.formatter ?? (obj as any).formatter ?? 0
      const nextText = formatTime(simulatedTime ?? getSimulatedNow(), Number(formatter))
      const shouldRebuild =
        (simulatedTime !== undefined && String((obj as any).text ?? '') !== nextText) ||
        config.formatter !== undefined ||
        config.fontSize !== undefined ||
        config.bitmapFontId !== undefined ||
        config.left !== undefined ||
        config.top !== undefined ||
        config.originX !== undefined ||
        config.originY !== undefined ||
        config.fill !== undefined ||
        (config as any).fontGap !== undefined

      if (shouldRebuild) {
        try {
          const lockId = String(obj.id || element.id || '')
          if (lockId && bitmapUpdateLocks.has(lockId)) {
            return
          }
          if (lockId) bitmapUpdateLocks.add(lockId)
          const group = await createBitmapTimeGroup({
            id: String(obj.id || element.id || nanoid()),
            text: nextText,
            options: {
              ...(config as any),
              id: String(obj.id || element.id || nanoid()),
              eleType: 'time',
              left: config.left ?? obj.left,
              top: config.top ?? obj.top,
              originX: (config.originX ?? obj.originX) as any,
              originY: (config.originY ?? obj.originY) as any,
              fill: config.fill ?? (obj as any).fill,
              fontSize: config.fontSize ?? (obj as any).fontSize,
              formatter,
              fontRenderType: 'bitmap',
              bitmapFontId: fontId,
              fontGap: (config as any).fontGap ?? (obj as any).fontGap,
              topBase: 0,
            } as TimeElementConfig,
          })
          ;(group as any).set?.({
            scaleX: Number(obj.scaleX ?? 1),
            scaleY: Number(obj.scaleY ?? 1),
            hasControls: false,
            evented: true,
            selectable: true,
            lockScalingX: false,
            lockScalingY: false,
          })

          const index = canvas.getObjects().indexOf(obj)
          const wasActiveObject = canvas.getActiveObject?.() === obj
          canvas.remove(obj)
          removeBitmapTimeGroupsById(canvas, String(obj.id || element.id || ''))
          canvas.add(group as any)
          if (index >= 0) {
            canvas.moveObjectTo(group as any, index)
          }
          syncLayerElementRef(String((group as any).id), group)
          if (wasActiveObject) {
            canvas.setActiveObject(group as any)
          }
          canvas.renderAll()
          console.debug('[time/updateElement] bitmap group rebuilt', { id: (group as any).id, fontId })
          patchConfigFromObject(group)
        } catch (e) {
          console.warn('[time/updateElement] bitmap group rebuild failed', e)
        } finally {
          const lockId = String(obj.id || element.id || '')
          if (lockId) bitmapUpdateLocks.delete(lockId)
        }
        return
      }
    }
  }

  // 仅在传入字段有值时才更新，避免用 undefined 覆盖现有 fontFamily 等有效值
  const updateProps: Record<string, any> = {}
  if (config.fontSize !== undefined) {
    updateProps.fontSize = config.fontSize
  }
  if (config.fill !== undefined) {
    updateProps.fill = config.fill
  }
  if (config.fontFamily !== undefined) {
    updateProps.fontFamily = config.fontFamily
  }
  if (config.formatter !== undefined) {
    updateProps.formatter = config.formatter
  }
  if (config.fontRenderType !== undefined) {
    updateProps.fontRenderType = config.fontRenderType
  }
  if ((config.fontRenderType ?? (obj as any).fontRenderType ?? 'truetype') !== 'bitmap') {
    updateProps.bitmapFontId = null
  } else if (config.bitmapFontId !== undefined) {
    updateProps.bitmapFontId = config.bitmapFontId
  }
  if (config.originX !== undefined) {
    updateProps.originX = config.originX
  }
  if (config.originY !== undefined) {
    updateProps.originY = config.originY
  }

  if (Object.keys(updateProps).length > 0) {
    if ((obj as any).set) {
      ;(obj as any).set(updateProps)
    } else {
      Object.assign(obj as any, updateProps)
    }
    if (!isGroup) {
      applyCurrentElementPreviewFont(obj, {
        fontFamily: config.fontFamily ?? getSavedFontFamily(obj),
        fontSize: (obj as any).fontSize,
        fill: config.fill,
      }, (obj as any).text)
    }
    obj.setCoords?.()
    if (canvas.requestRenderAll) canvas.requestRenderAll()
    else canvas.renderAll?.()
    patchConfigFromObject(obj)
  }
}
