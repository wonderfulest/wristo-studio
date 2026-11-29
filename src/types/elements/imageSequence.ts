import type { BaseElementConfig } from './base'
export interface ImageSequenceItem { id: string; imageUrl: string; assetId?: number }
export interface ImageSequencePlayback {
  frameDurationMs: number
  loop: boolean
  restartOnWake: boolean
  ambientMode: 'static' | 'hide'
  ambientFrameIndex: number
}
export interface ImageSequenceElementConfig extends BaseElementConfig {
  eleType: 'imageSequence'
  width: number
  height: number
  rotation?: number
  items: ImageSequenceItem[]
  playback: ImageSequencePlayback
}
