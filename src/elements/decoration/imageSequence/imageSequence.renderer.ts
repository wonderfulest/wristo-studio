import { DEFAULT_SEQUENCE_PLAYBACK } from './imageSequence.model'
import type { FabricElement } from '@/types/element'
import type { ImageSequenceElementConfig } from '@/types/elements/imageSequence'
import type { ElementRenderContext } from '@/engine/runtime/elementRenderContext'
import type { ElementUpdateContext } from '@/engine/registry/elementRegistry'
import { createImage, updateImage } from '../image/image.renderer'
import { useElementDataStore } from '@/stores/elementDataStore'
import { encodeImageSequence } from './imageSequence.encoder'
import { refreshImageSequencePreview } from './imageSequence.preview'
function persist(element: FabricElement) { useElementDataStore().patchElement(String(element.id), encodeImageSequence(element)) }
export async function createImageSequence(config: ImageSequenceElementConfig, context?: ElementRenderContext) {
  const element = await createImage({ ...config, imageUrl: config.items?.[0]?.imageUrl ?? '' }, context)
  Object.assign(element, { items: JSON.parse(JSON.stringify(config.items ?? [])), playback: { ...DEFAULT_SEQUENCE_PLAYBACK, ...config.playback }, frameWidth: config.width, frameHeight: config.height })
  element.off('modified')
  element.on('modified', () => { element.frameWidth = element.getScaledWidth(); element.frameHeight = element.getScaledHeight(); persist(element) })
  useElementDataStore().upsertElement(encodeImageSequence(element))
  refreshImageSequencePreview(element)
  return element
}
export async function updateImageSequence(element: FabricElement, patch: Partial<ImageSequenceElementConfig>, context: ElementUpdateContext = {}) {
  if (patch.items) element.items = JSON.parse(JSON.stringify(patch.items))
  if (patch.playback) element.playback = { ...DEFAULT_SEQUENCE_PLAYBACK, ...element.playback, ...patch.playback }
  if (patch.width !== undefined) element.frameWidth = patch.width
  if (patch.height !== undefined) element.frameHeight = patch.height
  await updateImage(element, { left: patch.left, top: patch.top, width: patch.width, height: patch.height, rotation: patch.rotation, ...(patch.items?.length === 0 ? { imageUrl: '' } : {}) }, { persist: false })
  refreshImageSequencePreview(element)
  if (context.persist !== false) persist(element)
}
