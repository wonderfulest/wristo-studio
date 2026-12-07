// @vitest-environment jsdom
import { mount } from '@vue/test-utils'
import { expect, it, vi } from 'vitest'
import FileDropZone from './FileDropZone.vue'
vi.mock('@/i18n', () => ({ useI18n: () => ({ locale: { value: 'zh' } }) }))
function setup(multiple = false) {
  const wrapper = mount(FileDropZone, { slots: { default: `<input type="file" ${multiple ? 'multiple' : ''}><button>Choose</button>` } })
  const input = wrapper.get('input').element as HTMLInputElement
  // jsdom has no DataTransfer; browser FileList assignment is checked separately.
  Object.defineProperty(input, 'files', { writable: true, value: [] })
  const changed = vi.fn()
  input.addEventListener('change', changed)
  return { wrapper, input, changed }
}
const file = (name = 'face.wrt') => new File(['test'], name)
it('forwards a drop through the existing file input change handler', async () => {
  const { wrapper, input, changed } = setup()
  const files = [file()]
  await wrapper.trigger('drop', { dataTransfer: { files } })
  expect(input.files).toEqual(files)
  expect(changed).toHaveBeenCalledTimes(1)
})
it('preserves multiple files and their order for batch imports', async () => {
  const { wrapper, input, changed } = setup(true)
  const files = [file('1.png'), file('2.png')]
  await wrapper.trigger('drop', { dataTransfer: { files } })
  expect(input.files).toEqual(files)
  expect(changed).toHaveBeenCalledTimes(1)
})
it('rejects multiple files in a single-file zone without losing the current selection', async () => {
  const { wrapper, input, changed } = setup()
  await wrapper.trigger('drop', { dataTransfer: { files: [file(), file()] } })
  expect(wrapper.get('[role="alert"]').text()).toContain('一个文件')
  expect(input.files).toEqual([])
  expect(changed).not.toHaveBeenCalled()
  await wrapper.get('input').trigger('change')
  expect(wrapper.find('[role="alert"]').exists()).toBe(false)
})
it('blocks disabled zones and disabled native inputs', async () => {
  const { wrapper, input, changed } = setup()
  await wrapper.setProps({ disabled: true })
  await wrapper.trigger('drop', { dataTransfer: { files: [file()] } })
  await wrapper.setProps({ disabled: false })
  input.disabled = true
  await wrapper.trigger('drop', { dataTransfer: { files: [file()] } })
  expect(changed).not.toHaveBeenCalled()
})
it('retains highlight while crossing child elements and resets on drop or disable', async () => {
  const { wrapper } = setup()
  const dataTransfer = { types: ['Files'], files: [] }
  await wrapper.trigger('dragenter', { dataTransfer })
  await wrapper.get('button').trigger('dragenter', { dataTransfer })
  await wrapper.get('button').trigger('dragleave', { dataTransfer })
  expect(wrapper.classes()).toContain('is-dragging')
  await wrapper.trigger('drop', { dataTransfer })
  expect(wrapper.classes()).not.toContain('is-dragging')
  await wrapper.trigger('dragenter', { dataTransfer })
  await wrapper.setProps({ disabled: true })
  expect(wrapper.classes()).not.toContain('is-dragging')
})
it('ignores text drags and empty drops', async () => {
  const { wrapper, changed } = setup()
  await wrapper.trigger('dragenter', { dataTransfer: { types: ['text/plain'] } })
  await wrapper.trigger('drop', { dataTransfer: { files: [] } })
  expect(wrapper.classes()).not.toContain('is-dragging')
  expect(changed).not.toHaveBeenCalled()
})
it('does not bubble a drop to an enclosing editor', async () => {
  const { wrapper } = setup()
  const event = new Event('drop', { bubbles: true, cancelable: true })
  wrapper.element.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
})
it('rejects folders instead of forwarding them as files', async () => {
  const { wrapper, changed } = setup(true)
  await wrapper.trigger('drop', { dataTransfer: { files: [file('folder')], items: [{ webkitGetAsEntry: () => ({ isDirectory: true }) }] } })
  expect(wrapper.get('[role="alert"]').text()).toContain('文件夹')
  expect(changed).not.toHaveBeenCalled()
})
