export const positions = ['topLeft', 'center', 'bottomLeft', 'bottomCenter', 'bottomRight'] as const
export type Position = (typeof positions)[number]
export const labels: Record<Position, string> = { topLeft: '左上', center: '中间', bottomLeft: '左下', bottomCenter: '下方中间', bottomRight: '右下' }
export const symbols = ['star.fill', 'heart.fill', 'leaf.fill', 'sun.max.fill', 'moon.fill', 'flag.fill'] as const
export const symbolText: Record<string, string> = { 'star.fill': '★', 'heart.fill': '♥', 'leaf.fill': '❧', 'sun.max.fill': '☀', 'moon.fill': '☾', 'flag.fill': '⚑' }
export interface ModularSlot {
  position: Position
  kind: 'text' | 'symbol' | 'progress'
  title: string
  text: string
  symbol: string
  progress: number
  color: string
}
export interface ModularDesign {
  format: 'wristo-modular'
  version: 1
  template: 'modular'
  id: string
  revision: string
  name: string
  slots: ModularSlot[]
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const maximumBytes = 16_384
export function createDesign(): ModularDesign {
  return {
    format: 'wristo-modular',
    version: 1,
    template: 'modular',
    id: crypto.randomUUID(),
    revision: crypto.randomUUID(),
    name: '我的 Modular',
    slots: positions.map((position) => ({
      position,
      kind: 'text',
      title: labels[position],
      text: position === 'center' ? '今天，专注一件事' : 'Wristo',
      symbol: 'star.fill',
      progress: 0.5,
      color: '#7DD3FC'
    }))
  }
}
export function validateDesign(value: unknown): ModularDesign {
  const d = value as ModularDesign
  const text = (s: unknown, max: number) => typeof s === 'string' && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s)
  if (
    !d ||
    d.format !== 'wristo-modular' ||
    d.version !== 1 ||
    d.template !== 'modular' ||
    !uuid.test(d.id) ||
    !uuid.test(d.revision) ||
    !text(d.name, 40) ||
    !d.name.trim() ||
    !Array.isArray(d.slots) ||
    d.slots.length !== 5
  )
    throw new Error('无效的 Modular 设计文件')
  if (new Set(d.slots.map((s) => s.position)).size !== 5) throw new Error('复杂功能位置重复')
  for (const s of d.slots) {
    if (
      !positions.includes(s.position) ||
      !['text', 'symbol', 'progress'].includes(s.kind) ||
      !text(s.title, 20) ||
      !text(s.text, 40) ||
      !symbols.includes(s.symbol as (typeof symbols)[number]) ||
      !Number.isFinite(s.progress) ||
      s.progress < 0 ||
      s.progress > 1 ||
      !/^#[0-9a-f]{6}$/i.test(s.color)
    )
      throw new Error('复杂功能配置无效')
  }
  return d
}
export function decodeDesign(raw: string): ModularDesign {
  if (new TextEncoder().encode(raw).length > maximumBytes) throw new Error('设计文件超过 16 KB')
  return validateDesign(JSON.parse(raw))
}
export function exportDesign(design: ModularDesign): string {
  return JSON.stringify(validateDesign({ ...design, revision: crypto.randomUUID() }), null, 2)
}
