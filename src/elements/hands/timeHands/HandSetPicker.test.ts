// @vitest-environment jsdom
import { flushPromises, mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import HandSetPicker from './HandSetPicker.vue'

const mocks = vi.hoisted(() => ({
  hands: ['minuteHand', 'secondHand', 'hourHand'].map((eleType, id) => ({
    eleType, id: String(id), config: { imageUrl: eleType + '.png', assetId: id + 1 },
  })),
  update: vi.fn(),
  save: vi.fn(),
  atomic: vi.fn((_label, task) => task()),
}))
vi.mock('@/i18n', () => ({ useI18n: () => ({ t: (key: string) => key }) }))
vi.mock('@/stores/user', () => ({ useUserStore: () => ({ userInfo: { id: 42 } }) }))
vi.mock('@/stores/canvasStore', () => ({ useCanvasStore: () => ({ canvas: { getObjects: () => mocks.hands } }) }))
vi.mock('@/stores/elementDataStore', () => ({ useElementDataStore: () => ({ elements: mocks.hands }) }))
vi.mock('@/stores/historyStore', () => ({ useHistoryStore: () => ({ runAtomicMutation: mocks.atomic, saveState: mocks.save }) }))
vi.mock('@/engine/managers/elementManager', () => ({ updateElement: mocks.update }))
vi.mock('./TimeHandsDialog.vue', () => ({ default: { template: '<div />' } }))
vi.mock('@/components/asset-picker/index.vue', () => ({ default: {
  props: ['onSelect'],
  template: `<button class="pick" @click="onSelect('new.png', { id: 8 })" />`,
} }))

it('previews a saved trio without mutating the canvas and applies it as one history entry', async () => {
  const wrapper = mount(HandSetPicker, { global: { stubs: {
    ElButton: { template: '<button><slot /></button>' },
    ElDialog: { template: '<div><slot /><slot name="footer" /></div>' },
    ElPopconfirm: true, ElAlert: true,
  } } })
  const click = (text: string) => wrapper.findAll('button').find(b => b.text() === text)!.trigger('click')
  await click('timeHands.set')
  await wrapper.find('.pick').trigger('click')
  await click('timeHands.saveSet')
  await click('common.cancel')
  await click('timeHands.set')
  await wrapper.find('.sets button').trigger('click')
  expect(mocks.update).not.toHaveBeenCalled()
  await click('timeHands.apply')
  await flushPromises()
  expect(mocks.update).toHaveBeenCalledTimes(3)
  expect(mocks.update).toHaveBeenCalledWith(mocks.hands[2], { imageUrl: 'new.png', assetId: 8 })
  expect(mocks.atomic).toHaveBeenCalledTimes(1)
  expect(mocks.save).toHaveBeenCalledTimes(1)
})
