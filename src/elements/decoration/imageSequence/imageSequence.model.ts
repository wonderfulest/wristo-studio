import type { ImageSequencePlayback } from '@/types/elements/imageSequence'
export const DEFAULT_SEQUENCE_PLAYBACK: ImageSequencePlayback = {
  frameDurationMs: 125, loop: true, restartOnWake: true, ambientMode: 'static', ambientFrameIndex: 0,
}
export function validateImageSequence(value: any, allowEmpty = false): string[] {
  const errors: string[] = []
  const items = value.items
  if (!Array.isArray(items) || (!allowEmpty && !items.length)) errors.push('Image sequence requires at least one PNG frame.')
  if (items?.length > 256) errors.push('Image sequence supports at most 256 frames.')
  const ids = new Set<string>()
  for (const item of Array.isArray(items) ? items : []) {
    if (typeof item?.id !== 'string' || !item.id.trim() || ids.has(item.id)) errors.push('Image sequence frame IDs must be unique.')
    ids.add(item?.id)
    if (typeof item?.imageUrl !== 'string' || !item.imageUrl.trim()) errors.push('Image sequence frame image is missing.')
    if (item?.expression !== undefined) errors.push('Image sequence frames cannot contain expressions.')
  }
  const p = value.playback
  if (!p || !Number.isInteger(p.frameDurationMs) || p.frameDurationMs < 125 || p.frameDurationMs > 60000) errors.push('Frame duration must be an integer of 125 to 60000 ms.')
  if (!p || typeof p.loop !== 'boolean' || typeof p.restartOnWake !== 'boolean') errors.push('Image sequence playback options are invalid.')
  if (!p || !['static', 'hide'].includes(p.ambientMode)) errors.push('Ambient mode must be static or hide.')
  if (!p || !Number.isInteger(p.ambientFrameIndex) || p.ambientFrameIndex < 0 || (items?.length && p.ambientFrameIndex >= items.length)) errors.push('Ambient frame index is out of range.')
  return errors
}
export function sequenceFrameAt(elapsed: number, count: number, playback: ImageSequencePlayback): number {
  if (!count) return 0
  const frame = Math.floor(Math.max(0, elapsed) / Math.max(125, playback.frameDurationMs))
  return playback.loop ? frame % count : Math.min(frame, count - 1)
}
export function naturalFrameOrder<T extends { name: string }>(files: readonly T[]): T[] {
  return [...files].sort((a, b) => a.name.localeCompare(b.name, 'en', { numeric: true, sensitivity: 'base' }) || a.name.localeCompare(b.name))
}
