import { FabricObject } from 'fabric'
import { VISUAL_THEME_COLOR_BINDINGS } from '@/engine/services/visualThemeElementFields'

// 默认需要参与序列化的自定义字段
const DEFAULT_FABRIC_PROPS = [
  'id',
  'eleType',
  'layerName',
  'metricSymbol',
  'metricGroup',
  'guideline',
  'keyGuideline',
  'type',
  // 常见绑定字段
  'textProperty',
  'dataProperty',
  'goalProperty',
  'layoutVisibility',
  'visibility',
  'interaction',
  'displayStates',
  // Bindings must survive the initial snapshot, before interactive discovery runs.
  ...VISUAL_THEME_COLOR_BINDINGS.map(([, propertyField]) => propertyField),
  // 滚动字段
  'scrollAreaWidth',
  'scrollAreaLeft',
  'scrollAreaTop',
  'scrollAreaBackground',
  // 时间/日期与 bitmap 字体字段
  'formatter',
  'fontRenderType',
  'bitmapFontId',
  'fontGap',
  'letterSpacing',
  'assetFontFamily',
  // 背景/图片运行时元数据
  'wristoImageUrl',
  'wristoImageId',
  'imageUrl',
  'imageId',
  // Icon identity and display state must survive undo, redo and cloning.
  'customIconId',
  'iconDisplayType',
  'amoledImageUrl',
  'amoledIconUnicode',
  'iconFont',
  'iconSize',
  'amoledWidth',
  'amoledHeight',
  'assetId',
  'assetType',
  // Undo/redo and clone restore Fabric objects directly, without the dynamic-image decoder.
  'items',
  'playback',
  'selectionMode',
  'progress',
  'frameWidth',
  'frameHeight',
] as const

const registry = new Set<string>(DEFAULT_FABRIC_PROPS)

// 允许其他模块注册额外属性
export function registerFabricProps(props: readonly string[]): void {
  props.forEach((p) => registry.add(p))
  // 同步到 Fabric
  FabricObject.customProperties = Array.from(registry)
}

// 扫描当前画布对象，自动发现以 Property 结尾或以 bind 开头的自定义绑定字段
export function discoverAndRegisterCanvasProps(objs: unknown[]): void {
  const skip = new Set<string>([...Object.keys((FabricObject.prototype as unknown as Record<string, unknown>))])
  for (const obj of objs as Array<Record<string, unknown>>) {
    for (const key of Object.keys(obj)) {
      if (skip.has(key)) continue
      if (registry.has(key)) continue
      if (/(?:Property|Binding)$/.test(key) || key.startsWith('bind')) {
        registry.add(key)
      }
    }
  }
  FabricObject.customProperties = Array.from(registry)
}

export function getFabricProps(): string[] {
  return Array.from(registry)
}

export function applyFabricCustomProperties(): void {
  FabricObject.customProperties = Array.from(registry)
}
