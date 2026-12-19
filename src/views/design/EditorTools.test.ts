// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import EditorTools from './EditorTools.vue'

const mocks = vi.hoisted(() => ({
  paste: vi.fn(),
  render: vi.fn((scale: number) => ({ width: Math.round(908 * scale), height: Math.round(908 * scale), toDataURL: () => 'data:,' }))
}))
vi.mock('@/i18n', () => ({ useI18n: () => ({ locale: { value: 'en' } }) }))
vi.mock('@/stores/historyStore', () => ({ useHistoryStore: () => ({ timeline: [] }) }))
vi.mock('@/stores/designStore', () => ({ useDesignStore: () => ({ designSpec: { width: 454, height: 454 } }) }))
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => ({ canvas: { getZoom: () => 2, viewportTransform: [2, 0, 0, 2, 20, 40], toCanvasElement: mocks.render } }) }))
vi.mock('@/engine/managers/clipboardManager', () => ({ captureSelection: () => ({ items: [{ eleType: 'time' }] }), pasteSelection: mocks.paste }))
function setup(owner = 'a') {
  return mount(EditorTools, {
    props: { status: 'local', owner, disabled: false },
    global: {
      stubs: {
        ElDialog: { template: '<div><slot/></div>' },
        ElInput: { template: '<input @input="$emit(\'update:modelValue\',$event.target.value)">' },
        ElButton: { template: '<button><slot/></button>' }
      }
    }
  })
}
it('renders all sizes using the current pan and zoom', async () => {
  const w = setup()
  await w.findAll('button')[1].trigger('click')
  expect(w.findAll('img')).toHaveLength(6)
  expect(mocks.render).toHaveBeenCalledWith(0.5, { left: 20, top: 40, width: 908, height: 908 })
  w.unmount()
})
it('reuses saved selections across designs for the same owner only', async () => {
  const w = setup()
  await w.findAll('button')[2].trigger('click')
  await w.find('input').setValue('My time')
  await w.find('.row button').trigger('click')
  w.unmount()
  const other = setup('b')
  await other.findAll('button')[2].trigger('click')
  expect(other.text()).not.toContain('My time')
  other.unmount()
  const next = setup()
  await next.findAll('button')[2].trigger('click')
  await next.findAll('.row button')[1].trigger('click')
  expect(mocks.paste).toHaveBeenCalledWith({ items: [{ eleType: 'time' }] })
  next.unmount()
})
