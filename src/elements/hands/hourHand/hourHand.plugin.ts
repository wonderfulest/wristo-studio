import { registerElement } from '@/engine/registry/elementRegistry'
import { registerSettings } from '@/engine/registry/settingsRegistry'
import type { ElementType } from '@/types/element'
import type { HandElementConfig } from '@/types/elements'
import { createHand, updateHand } from '@/elements/hands/common/hand.renderer'
import { encodeHand, decodeHand } from '@/elements/hands/common/hand.encoder'
import HourHandPanel from '@/elements/hands/hourHand/hourHand.panel.vue'

export default function registerHourHandPlugin() {
  for (const type of ['hourHand', 'fourthHand'] as const) {
    registerElement(type as ElementType, {
      add: (config, renderContext) => {
        return createHand(config as HandElementConfig, renderContext)
      },
      update: (element, patch, context) => {
        return updateHand(element as any, patch as Partial<HandElementConfig>, context)
      },
      encode: (element) => {
        return encodeHand(element as any)
      },
      decode: (config) => {
        return decodeHand(config as HandElementConfig)
      },
    })
    registerSettings(type as ElementType, HourHandPanel)
  }
}
