import { DEFAULT_SEQUENCE_PLAYBACK } from './imageSequence.model'
export const imageSequenceSchema = {
  type: 'imageSequence', name: 'Image Sequence', icon: 'mdi:filmstrip',
  defaultConfig: { width: 100, height: 100, rotation: 0, items: [], playback: { ...DEFAULT_SEQUENCE_PLAYBACK } },
  resizable: true, rotatable: true, disabled: false,
}
