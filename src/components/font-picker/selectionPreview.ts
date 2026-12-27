import { provide, ref, watch, type InjectionKey, type Ref } from 'vue'

export const selectionPreviewKey: InjectionKey<Readonly<Ref<string>>> = Symbol('selectionPreview')

interface PreviewCanvas {
  getObjects(): object[]
  on(event: 'after:render', listener: () => void): () => void
}

type PreviewObject = { id?: unknown; text?: unknown; metricValue?: unknown }

// Fabric objects are not reactive. Read the rendered text (including formatted
// tokens) once per frame for all fonts, even when a bitmap group was replaced.
export function provideSelectionPreview(getCanvas: () => PreviewCanvas | null, getIds: () => string[]) {
  const text = ref('')
  provide(selectionPreviewKey, text)
  watch([getCanvas, () => getIds().slice()], ([canvas, ids], _, cleanup) => {
    text.value = ''
    if (!canvas || ids.length !== 1) return
    const sync = () => {
      const item = canvas.getObjects().find((obj: PreviewObject) => String(obj.id) === ids[0]) as PreviewObject | undefined
      const value = item?.text ?? item?.metricValue
      text.value = typeof value === 'string' || typeof value === 'number' ? String(value) : ''
    }
    sync()
    const dispose = canvas.on?.('after:render', sync)
    if (dispose) cleanup(dispose)
  }, { immediate: true })
}
