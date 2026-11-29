import { nanoid } from 'nanoid'
import type { FabricElement } from '@/types/element'
import type { ImageSequenceElementConfig } from '@/types/elements/imageSequence'
import { DEFAULT_SEQUENCE_PLAYBACK } from './imageSequence.model'
export function encodeImageSequence(value: FabricElement): ImageSequenceElementConfig {
  return {
    eleType: 'imageSequence', id: String(value.id ?? ''), left: Number(value.left ?? 0), top: Number(value.top ?? 0),
    originX: value.originX ?? 'center', originY: value.originY ?? 'center',
    width: Math.max(1, Math.round(value.getScaledWidth?.() ?? value.frameWidth ?? value.width ?? 1)),
    height: Math.max(1, Math.round(value.getScaledHeight?.() ?? value.frameHeight ?? value.height ?? 1)),
    rotation: Number(value.angle ?? 0), items: JSON.parse(JSON.stringify(value.items ?? [])),
    playback: JSON.parse(JSON.stringify({ ...DEFAULT_SEQUENCE_PLAYBACK, ...value.playback })),
  }
}
export function decodeImageSequence(config: ImageSequenceElementConfig): Partial<FabricElement> {
  return { ...JSON.parse(JSON.stringify(config)), id: config.id || nanoid(), angle: config.rotation ?? 0 }
}
