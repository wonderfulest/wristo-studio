import { defineStore } from 'pinia'
import { DEFAULT_EXPRESSION_TOKEN_CATALOG } from '@/engine/expression/tokenCatalog'
import type { ExpressionTokenValues } from '@/engine/expression/types'
import { useLayerStore } from '@/stores/layerStore'

import { tokenValue } from '@/engine/expression/textTemplateTokens'
import { getSimulatedDataByTokenCode, hasSimulatedMetric } from '@/utils/dataSimulator'
import type { AppLanguage } from '@/types/localization'

const liveTokens = DEFAULT_EXPRESSION_TOKEN_CATALOG.definitions.filter(
  token => token.id.startsWith('time.') || token.providerKey === 'chineseCalendar' || hasSimulatedMetric(token.code),
)
export const liveTokenIds = new Set(liveTokens.map(token => token.id))

const createExampleValues = (): Record<string, unknown> => Object.fromEntries(
  DEFAULT_EXPRESSION_TOKEN_CATALOG.definitions
    .map((definition) => [definition.id, definition.exampleValue]),
)

export const useExpressionPreviewStore = defineStore('expressionPreviewStore', {
  state: () => ({
    tokenValues: createExampleValues() as ExpressionTokenValues,
  }),
  actions: {
    syncFrame(now: Date, language: AppLanguage): void {
      const values = { ...this.tokenValues }
      let changed = false
      for (const token of liveTokens) {
        const data = !hasSimulatedMetric(token.code) ? undefined : getSimulatedDataByTokenCode(token.code, language)
        const value = !data ? tokenValue(token, now)
          : data.label === 'UNAVAILABLE' ? null
          : token.valueType === 'number' ? data.numeric ?? null : data.display
        changed ||= values[token.id] !== value
        values[token.id] = value
      }
      if (!changed) return
      this.tokenValues = values
      const layers = useLayerStore()
      if (layers.layers.some(layer => layer.eleType === 'dynamicImage' ||
        ((layer.element as any)?.visibility ?? layer.visibility)?.mode === 'expression')) {
        layers.applyPreviewVisibility(true)
      }
    },
    setTokenValue(tokenId: string, value: unknown): void {
      this.tokenValues = { ...this.tokenValues, [tokenId]: value }
      useLayerStore().applyPreviewVisibility()
    },
    resetExamples(): void {
      this.tokenValues = createExampleValues()
      useLayerStore().applyPreviewVisibility()
    },
  },
})
