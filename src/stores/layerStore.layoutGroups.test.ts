// @vitest-environment jsdom

import { beforeEach, describe, expect, it, vi } from 'vitest'
import { createPinia, setActivePinia } from 'pinia'

const { reflowAllLayoutGroups } = vi.hoisted(() => ({ reflowAllLayoutGroups: vi.fn() }))
vi.mock('@/engine/layout/studioLayoutController', () => ({ reflowAllLayoutGroups }))

import { useElementDataStore } from './elementDataStore'
import { useLayerStore } from './layerStore'

describe('layerStore layout group refresh', () => {
  beforeEach(() => {
    setActivePinia(createPinia())
    vi.clearAllMocks()
  })

  it.each(['text', 'textTemplate'])('restores %s when switching to ambient', (field) => {
    const store = useLayerStore()
    const element = {
      id: 'bottom', eleType: 'text', text: 'New Text', textTemplate: 'New Text',
      set(values: any) { Object.assign(this, values) },
    }
    store.addLayer(element)
    useElementDataStore().upsertElement({ id: element.id, eleType: 'text', [field]: 'TIME' } as any)
    store.setLayerDisplayStates(element.id, { active: false, ambient: true })
    store.setPreviewMode('ambient')
    expect(element).toMatchObject({ visible: true, text: 'TIME', textTemplate: 'TIME' })
    store.setPreviewMode('active')
    expect(element).toMatchObject({ visible: false, text: 'TIME' })
  })

  it('reflows groups after switching Active/Ambient preview mode', () => {
    useLayerStore().setPreviewMode('ambient')

    expect(reflowAllLayoutGroups).toHaveBeenCalledOnce()
  })
})
