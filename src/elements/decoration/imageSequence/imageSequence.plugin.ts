import { registerElement } from '@/engine/registry/elementRegistry'
import { registerSettings } from '@/engine/registry/settingsRegistry'
import Panel from './imageSequence.panel.vue'
import { createImageSequence, updateImageSequence } from './imageSequence.renderer'
import { encodeImageSequence, decodeImageSequence } from './imageSequence.encoder'
export default function registerImageSequencePlugin() {
  registerElement('imageSequence', { add: (config, context) => createImageSequence(config as any, context), update: updateImageSequence as any, encode: encodeImageSequence, decode: config => decodeImageSequence(config as any) })
  registerSettings('imageSequence', Panel)
}
