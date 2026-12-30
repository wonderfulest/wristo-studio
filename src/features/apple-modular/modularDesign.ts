import { randomAppName } from '../../utils/randomAppName'
import { photoComplications } from './photoAppearance'
import type { PhotoAppearance } from './photoAppearance'
import { systemComplication, supportsPosition, type SystemComplicationID } from './systemComplications'
import { appleTemplate, slotDefinition, labels, type TemplateID, type Position } from './appleTemplates'
export { labels, type Position } from './appleTemplates'
export const positions = ['topLeft', 'center', 'bottomLeft', 'bottomCenter', 'bottomRight'] as const
export const symbols = ['star.fill', 'heart.fill', 'leaf.fill', 'sun.max.fill', 'moon.fill', 'flag.fill'] as const
export const symbolText: Record<string, string> = { 'star.fill': '★', 'heart.fill': '♥', 'leaf.fill': '❧', 'sun.max.fill': '☀', 'moon.fill': '☾', 'flag.fill': '⚑' }
export interface ModularSlot {
  position: Position
  source: 'wristo' | 'system' | 'off'
  systemId?: SystemComplicationID
  kind: 'text' | 'symbol' | 'progress'
  title: string
  text: string
  symbol: string
  progress: number
  color: string
}
export interface ModularDesign {
  format: 'wristo-modular'
  version: 2
  template: TemplateID
  photoAppearance?: PhotoAppearance
  photos?: { id: string; data: string }[]
  id: string
  revision: string
  name: string
  slots: ModularSlot[]
  showDate: boolean
}
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i
export const maximumBytes = 16_384
export function createDesign(template: TemplateID = 'modular'): ModularDesign {
  return {
    format: 'wristo-modular',
    version: 2,
    template,
    ...(template === 'photos' ? { photos: [] } : {}),
    id: crypto.randomUUID(),
    revision: crypto.randomUUID(),
    name: randomAppName(),
    showDate: appleTemplate(template).date,
    slots: appleTemplate(template).slots.map(({ position }) => ({
      position,
      ...(template === 'x-large' ? { source: 'system' as const, systemId: 'activity' as const } : { source: 'wristo' as const }),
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
  // Upgrade only the known v1 schema; do not mutate a caller's draft.
  const raw = value as ModularDesign & { version: number }
  const d = (
    raw && raw.template === 'modular' && Number(raw.version) === 1
      ? { ...raw, version: 2, showDate: true, slots: Array.isArray(raw.slots) ? raw.slots.map((s) => ({ ...s, source: 'wristo', systemId: undefined })) : raw.slots }
      : raw
  ) as ModularDesign
  const text = (s: unknown, max: number) => typeof s === 'string' && s.length <= max && !/[\u0000-\u001f\u007f]/.test(s)
  if (
    !d ||
    d.format !== 'wristo-modular' ||
    d.version !== 2 ||
    typeof d.showDate !== 'boolean' ||
    typeof d.template !== 'string' ||
    !uuid.test(d.id) ||
    !uuid.test(d.revision) ||
    !text(d.name, 40) ||
    !d.name.trim() ||
    !Array.isArray(d.slots) ||
    d.slots.length !== appleTemplate(d.template).slots.length
  )
    throw new Error('无效的 Modular 设计文件')
  if (d.slots.some((s) => !s || typeof s !== 'object')) throw new Error('复杂功能配置无效')
  if (new Set(d.slots.map((s) => s.position)).size !== appleTemplate(d.template).slots.length) throw new Error('复杂功能位置重复')
  for (const s of d.slots) {
    if (
      !slotDefinition(d.template, s.position) ||
      !['wristo', 'system', 'off'].includes(s.source) ||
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
    if (s.source === 'system') {
      const item = systemComplication(s.systemId)
      if (!item || !supportsPosition(item, s.position, d.template)) throw new Error('系统组件不支持此位置')
    } else if (s.systemId !== undefined) throw new Error('非系统槽位不能保留系统绑定')
  }
  if (d.photoAppearance !== undefined) {
    const a = d.photoAppearance
    if (
      d.template !== 'photos' ||
      !a ||
      !/^#[0-9a-f]{6}$/i.test(a.color) ||
      !['modern', 'rounded', 'classic'].includes(a.font) ||
      !photoComplications.some(item => item.id === a.top) ||
      !photoComplications.some(item => item.id === a.bottom)
    )
      throw new Error('照片表盘外观配置无效')
  }
  if (d.template === 'photos') {
    if (!Array.isArray(d.photos) || d.photos.length > 10 || new Set(d.photos.map((p) => p?.id)).size !== d.photos.length) throw new Error('照片列表无效')
    for (const p of d.photos)
      if (!p || !uuid.test(p.id) || typeof p.data !== 'string' || p.data.length > 600_000 || !/^data:image\/jpeg;base64,[A-Za-z0-9+/]+={0,2}$/.test(p.data)) throw new Error('照片资源无效')
  } else if (d.photos !== undefined) throw new Error('当前模板不支持照片')
  if (!appleTemplate(d.template).date && d.showDate) throw new Error('当前模板不支持系统日期')
  return d
}
export function decodeDesign(raw: string): ModularDesign {
  if (new TextEncoder().encode(raw).length > 6_100_000) throw new Error('设计文件超过 16 KB')
  const value = JSON.parse(raw)
  if (value?.template !== 'photos' && new TextEncoder().encode(raw).length > maximumBytes) throw new Error('设计文件超过 16 KB')
  return validateDesign(value)
}
export function exportDesign(design: ModularDesign): string {
  return JSON.stringify(validateDesign({ ...design, revision: crypto.randomUUID() }), null, 2)
}
