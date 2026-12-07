import type { ModularDesign } from './modularDesign'
import { systemComplications, supportsFamily, type SystemComplicationID } from './systemComplications'
export type PhotoComplication = 'none' | 'heart' | SystemComplicationID
export const photoComplications: { id: PhotoComplication; label: string; sample: string }[] = [
  { id: 'none', label: '无', sample: '' },
  ...systemComplications.filter(item => supportsFamily(item, 'inline')).map(item => ({ id: item.id, label: item.name, sample: `${item.value} ${item.detail}`.trim() })),
  // Preserve older preview-only drafts; unsupported selections must be replaced before native export.
  { id: 'battery', label: '电池（旧预览选项）', sample: '100%' },
  { id: 'heart', label: '心率（旧预览选项）', sample: '89 BPM' }
]
export interface PhotoAppearance {
  color: string
  font: 'modern' | 'rounded' | 'classic'
  top: PhotoComplication
  bottom: PhotoComplication
}
export const photoFonts = { modern: '"Roboto Condensed", sans-serif', rounded: '"Arial Rounded MT Bold", sans-serif', classic: 'Georgia, serif' }
export function photoAppearance(design: ModularDesign): PhotoAppearance {
  return design.photoAppearance || { color: '#ffffff', font: 'modern', top: design.showDate ? 'date' : 'none', bottom: 'none' }
}
export function photoSample(id: PhotoComplication) {
  return photoComplications.find((item) => item.id === id)?.sample || ''
}
