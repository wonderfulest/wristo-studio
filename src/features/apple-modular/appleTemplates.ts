export type TemplateID = 'photos' | 'x-large' | 'modular' | 'modular-compact' | 'modular-white' | 'modular-black' | 'meridian' | 'modular-duo'
export type Position = 'topLeft' | 'topRight' | 'center' | 'bottomLeft' | 'bottomCenter' | 'bottomRight' | 'subdialTop' | 'subdialLeft' | 'subdialRight' | 'subdialBottom' | 'upper' | 'lower'
export type Family = 'circular' | 'rectangular' | 'corner' | 'extraLarge'
export interface TemplateSlot {
  position: Position
  native: string
  family: Family
  box: [number, number, number, number]
}
export interface AppleTemplate {
  id: TemplateID
  name: string
  description: string
  compatibility: string
  clock: 'digital' | 'analog' | 'photos'
  light?: boolean
  date: boolean
  dial?: [number, number, number]
  time?: [number, number, number]
  slots: TemplateSlot[]
}
const s = (position: Position, native: string, family: Family, box: TemplateSlot['box']): TemplateSlot => ({ position, native, family, box })
const subdials = [
  s('subdialTop', 'subdial top', 'circular', [119, 78, 70, 70]),
  s('subdialLeft', 'subdial left', 'circular', [48, 149, 70, 70]),
  s('subdialRight', 'subdial right', 'circular', [190, 149, 70, 70]),
  s('subdialBottom', 'subdial bottom', 'circular', [119, 220, 70, 70])
]
// Meridian's light style follows the rounded display edge. Use the same
// coordinates in the editor and the exported snapshot.
export const meridianTicks = Array.from({ length: 72 }, (_, i) => {
  const hour = i >= 60
  const angle = ((hour ? (i - 60) * 5 : i) * Math.PI) / 30
  const dx = Math.sin(angle)
  const dy = -Math.cos(angle)
  const u = Math.abs(dx)
  const v = Math.abs(dy)
  let edge = Math.min(150 / u, 180 / v)
  // Use a 60 pt corner arc when the ray misses both straight edges.
  if (edge * u > 90 && edge * v > 120) {
    const projection = 90 * u + 120 * v
    edge = projection + Math.sqrt(Math.max(0, projection ** 2 - 90 ** 2 - 120 ** 2 + 60 ** 2))
  }
  const start = hour ? edge - 17 : edge
  const end = hour ? Math.max(121, edge - 40) : edge - 10
  return { hour, x1: 154 + dx * start, y1: 184 + dy * start, x2: 154 + dx * end, y2: 184 + dy * end }
})
const corners = [
  s('topLeft', 'top left', 'corner', [17, 22, 62, 62]),
  s('topRight', 'top right', 'corner', [229, 22, 62, 62]),
  s('bottomLeft', 'bottom left', 'corner', [17, 284, 62, 62]),
  s('bottomRight', 'bottom right', 'corner', [229, 284, 62, 62])
]
export const appleTemplates: AppleTemplate[] = [
  { id: 'photos', name: 'Photos', description: '多张照片 · 系统数字时间', compatibility: 'watchOS 11 及以上', clock: 'photos', date: true, time: [154, 68, 52], slots: [] },
  {
    id: 'x-large',
    name: 'X-Large',
    description: '大号数字 · 一个大号复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'digital',
    date: false,
    time: [154, 36, 70],
    slots: [s('center', 'center', 'extraLarge', [64, 145, 180, 180])]
  },
  {
    id: 'modular',
    name: 'Infograph Modular',
    description: '数字时间 · 一个矩形与四个圆形复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'digital',
    date: true,
    time: [214, 40, 52],
    slots: [
      s('topLeft', 'top left', 'circular', [17, 28, 76, 76]),
      s('center', 'center', 'rectangular', [18, 144, 272, 104]),
      s('bottomLeft', 'bottom left', 'circular', [17, 274, 76, 76]),
      s('bottomCenter', 'bottom center', 'circular', [116, 274, 76, 76]),
      s('bottomRight', 'bottom right', 'circular', [215, 274, 76, 76])
    ]
  },
  {
    id: 'modular-compact',
    name: 'Modular Compact',
    description: '指针时间 · 两个圆形与一个矩形复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'analog',
    date: false,
    dial: [211, 108, 82],
    slots: [s('topLeft', 'top', 'circular', [22, 27, 66, 66]), s('bottomLeft', 'center', 'circular', [22, 117, 66, 66]), s('center', 'bottom', 'rectangular', [18, 218, 272, 112])]
  },
  {
    id: 'modular-white',
    name: 'Modular White',
    description: '白色指针表盘 · 八个复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'analog',
    light: true,
    date: false,
    dial: [154, 184, 130],
    slots: [...corners, ...subdials.map((slot, index) => ({ ...slot, native: ['bezel', 'slot 1', 'slot 3', 'slot 2'][index] }))]
  },
  {
    id: 'modular-black',
    name: 'Modular Black',
    description: '黑色指针表盘 · 八个复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'analog',
    date: false,
    dial: [154, 184, 130],
    slots: [...corners, ...subdials.map((slot, index) => ({ ...slot, native: ['bezel', 'slot 1', 'slot 3', 'slot 2'][index] }))]
  },
  {
    id: 'meridian',
    name: 'Meridian',
    description: '全屏指针表盘 · 四个圆形复杂功能',
    compatibility: '设备支持情况以 Watch App 为准',
    clock: 'analog',
    date: false,
    light: true,
    dial: [154, 184, 145],
    slots: [
      s('subdialTop', 'subdial top', 'circular', [119, 67, 70, 70]),
      s('subdialLeft', 'subdial left', 'circular', [37, 149, 70, 70]),
      s('subdialRight', 'subdial right', 'circular', [201, 149, 70, 70]),
      s('subdialBottom', 'subdial bottom', 'circular', [119, 231, 70, 70])
    ]
  },
  {
    id: 'modular-duo',
    name: 'Modular Duo',
    description: '数字时间 · 一个圆形与两个矩形复杂功能',
    compatibility: '不支持 Apple Watch SE、Series 6 及更早机型',
    clock: 'digital',
    date: false,
    time: [214, 40, 52],
    slots: [s('topLeft', 'top left', 'circular', [17, 28, 76, 76]), s('upper', 'center', 'rectangular', [18, 125, 272, 100]), s('lower', 'bottom', 'rectangular', [18, 240, 272, 100])]
  }
]
export function appleTemplate(id: string): AppleTemplate {
  const template = appleTemplates.find((t) => t.id === id)
  if (!template) throw new Error('不支持的 Apple Watch 模板')
  return template
}
export const labels: Record<Position, string> = {
  topLeft: '左上',
  topRight: '右上',
  center: '中间',
  bottomLeft: '左下',
  bottomCenter: '下方中间',
  bottomRight: '右下',
  subdialTop: '表盘上方',
  subdialLeft: '表盘左侧',
  subdialRight: '表盘右侧',
  subdialBottom: '表盘下方',
  upper: '上方矩形',
  lower: '下方矩形'
}
export function slotDefinition(template: TemplateID, position: Position) {
  return appleTemplate(template).slots.find((s) => s.position === position)
}
