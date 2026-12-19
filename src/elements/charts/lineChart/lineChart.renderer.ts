import { Polygon, Polyline, FixedLayout, LayoutManager, Group, Line, Circle, Rect } from 'fabric'
import { nanoid } from 'nanoid'
import type { FabricElement } from '@/types/element'
import type { LineChartElementConfig } from '@/types/elements/charts'
import { useCanvasStore } from '@/stores/canvasStore'
import { useLayerStore } from '@/stores/layerStore'
import { useElementDataStore } from '@/stores/elementDataStore'
import { applyControlsToObject } from '@/utils/controlManager'
import { normalizeChartSize } from '@/elements/charts/chartSize'
import { lineChartSchema } from './lineChart.schema'
import { encodeLineChart } from './lineChart.encoder'

function attachScaleHandler(group: any): void {
  if (group.__chartScaleHandlerBound) return
  group.__chartScaleHandlerBound = true
  let committing = false

  group.on('modified', () => {
    if (committing) return
    const scaleX = Number(group.scaleX ?? 1)
    const scaleY = Number(group.scaleY ?? 1)
    const hasScale = Math.abs(scaleX - 1) >= 0.001 || Math.abs(scaleY - 1) >= 0.001

    committing = true
    try {
      if (hasScale) {
        const size = normalizeChartSize(
          'lineChart',
          Number(group.width ?? 0),
          Number(group.height ?? 0),
          scaleX,
          scaleY,
        )
        group.set({ scaleX: 1, scaleY: 1 })
        updateLineChart(group as FabricElement, size)
      }

      useElementDataStore().patchElement(String(group.id), encodeLineChart(group as FabricElement))
    } finally {
      committing = false
    }
  })
}

function resolveSeries(group: any): Array<number | null> {
  const injected = (group as any).__simData
  if (Array.isArray(injected) && injected.length) {
    return injected.map((v: any) => {
      if (v == null) return null
      const n = Number(v)
      return Number.isFinite(n) ? n : null
    })
  }
  return [34, 62, 45, 83, 56, 72, 49]
}

function createBaseRect(group: any) {
  const { width, height } = group
  const rect: any = new Rect({
    left: -width / 2,
    top: -height / 2,
    width,
    height,
    fill: 'transparent',
    strokeWidth: 0,
    selectable: true,
    hasControls: false,
    evented: false,
  })
  group.add(rect)
  group.clipPath = new Rect({
    width,
    height,
    originX: 'center',
    originY: 'center',
    strokeWidth: 0,
  })
}

function createPolyline(group: any) {
  const { width, height, color, lineWidth, showPoints, pointColor, pointRadius } = group
  const data = resolveSeries(group)
  const valid = data.filter((v: number | null) => v !== null) as number[]
  if (!valid.length) {
    return
  }
  if (group.phosphor && data.length === 7) {
    const low = Math.min(...valid)
    const range = Math.max(1, Math.max(...valid) - low)
    const r = Math.max(1, pointRadius)
    const pad = Math.max(r, lineWidth * 2)
    const bottom = height / 2 - pad
    const points = data.flatMap((v, i) => v == null ? [] : [{
      x: (width - 2 * pad) * (i / 6 - 0.5),
      y: bottom - (height - 2 * pad) * (v - low) / range,
    }])
    const last = points[points.length - 1]
    if (points.length > 1) {
      group.add(new Polygon([...points, { x: last.x, y: bottom }, { x: points[0].x, y: bottom }],
        { fill: '#164607', strokeWidth: 0 }))
      for (const [stroke, strokeWidth] of [['#358507', lineWidth * 3], [color, lineWidth]] as const) {
        group.add(new Polyline(points, { stroke, strokeWidth, fill: '', strokeLineJoin: 'round' }))
      }
    }
    group.add(new Polygon([{x:last.x-r,y:last.y},{x:last.x,y:last.y-r},{x:last.x+r,y:last.y},{x:last.x,y:last.y+r}],
      { fill: pointColor, strokeWidth: 0 }))
    return
  }
  const minY = Math.min(...valid) - 5
  const maxY = Math.max(...valid) + 5
  const rangeY = maxY - minY || 1

  const count = data.length
  const inset = Math.max(lineWidth / 2, showPoints ? pointRadius : 0)
  const spanX = Math.max(0, width - 2 * inset)
  const spanY = Math.max(0, height - 2 * inset)
  let prev: { x: number; y: number } | null = null

  for (let i = 0; i < count; i++) {
    const v = data[i]
    if (v === null) continue
    const x = count === 1 ? 0 : spanX * (i / (count - 1) - 0.5)
    const y = spanY * (0.5 - (v - minY) / rangeY)

    if (prev) {
      const seg: any = new Line([prev.x, prev.y, x, y], {
        stroke: color,
        strokeWidth: lineWidth,
        selectable: true,
      })
      group.add(seg)
    }
    if (showPoints) {
      const dot: any = new Circle({
        left: x - pointRadius,
        top: y - pointRadius,
        radius: pointRadius,
        strokeWidth: 0,
        fill: pointColor,
        selectable: true,
      })
      group.add(dot)
    }
    prev = { x, y }
  }
}

export async function createLineChart(config: LineChartElementConfig): Promise<FabricElement> {
  const canvasStore = useCanvasStore()
  const layerStore = useLayerStore()
  const canvas = canvasStore.canvas
  if (!canvas) {
    throw new Error('Canvas is not initialized, cannot add lineChart element')
  }

  const id = String((config as any)?.id ?? '') || nanoid()
  const schemaDefaults = lineChartSchema.defaultConfig
  const width = config.width || schemaDefaults.width
  const height = config.height || schemaDefaults.height
  const left = config.left ?? canvas.getWidth?.() ?? 227
  const top = config.top ?? canvas.getHeight?.() ?? 227

  const group: any = new Group([], {
    layoutManager: new LayoutManager(new FixedLayout()),
    id,
    eleType: 'lineChart',
    left: 0,
    top: 0,
    originX: 'center',
    originY: 'center',
    width,
    height,
    chartProperty: config.chartProperty,
    color: config.color ?? schemaDefaults.color,
    colorProperty: config.colorProperty ?? schemaDefaults.colorProperty,
    phosphor: config.phosphor === true,
    lineWidth: config.lineWidth ?? schemaDefaults.lineWidth,
    showPoints: config.showPoints ?? schemaDefaults.showPoints,
    pointColor: config.pointColor ?? schemaDefaults.pointColor,
    pointColorProperty: config.pointColorProperty ?? schemaDefaults.pointColorProperty,
    pointRadius: config.pointRadius ?? schemaDefaults.pointRadius,
    designerControlMode: 'resize8',
    selectable: true,
    hasControls: true,
    hasBorders: true,
    lockScalingX: false,
    lockScalingY: false,
    lockScalingFlip: true,
  } as any)

  createBaseRect(group)
  createPolyline(group)
  attachScaleHandler(group)
  applyControlsToObject(group)

  group.set({ left, top, originX: 'center', originY: 'center' })
  group.setCoords()
  canvas.add(group)
  layerStore.addLayer(group)
  canvas.discardActiveObject()
  canvas.setActiveObject(group)
  canvas.renderAll()
  return group as FabricElement
}

export function updateLineChart(
  element: FabricElement,
  patch: Partial<LineChartElementConfig> = {},
): void {
  const canvasStore = useCanvasStore()
  const canvas = canvasStore.canvas
  if (!canvas) return

  const group: any = canvas.getObjects().find((obj: any) => (obj as any).id === (element as any).id)
  if (!group || !group.getObjects) return

  const currentLeft = group.left
  const currentTop = group.top
  const currentWidth = group.width
  const currentHeight = group.height

  Object.keys(patch).forEach((key) => {
    const k = key as keyof LineChartElementConfig
    const v = patch[k]
    if (v !== undefined) group.set(k as any, v as any)
  })

  if ((patch as any).__simData !== undefined) {
    ;(group as any).__simData = (patch as any).__simData
  }

  group.remove(...group.getObjects())

  const nextWidth = Number((patch as any).width ?? currentWidth)
  const nextHeight = Number((patch as any).height ?? currentHeight)
  const width = Number.isFinite(nextWidth) && nextWidth > 0 ? nextWidth : currentWidth
  const height = Number.isFinite(nextHeight) && nextHeight > 0 ? nextHeight : currentHeight

  // Fabric Group.add converts canvas coordinates to local coordinates.
  group.set({ width, height, left: 0, top: 0 })

  createBaseRect(group)
  createPolyline(group)

  group.set({
    left: Number((patch as any).left ?? currentLeft),
    top: Number((patch as any).top ?? currentTop),
    width,
    height,
  })
  group.setCoords()
  applyControlsToObject(group)
  canvas.renderAll()
}
