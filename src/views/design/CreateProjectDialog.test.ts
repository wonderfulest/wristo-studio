// @vitest-environment jsdom
import { readFileSync } from 'node:fs'
import { flushPromises, mount } from '@vue/test-utils'
import { reactive } from 'vue'
import { afterEach, beforeEach, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ templates: vi.fn(), start: vi.fn(), list: vi.fn(), status: vi.fn(), file: vi.fn(), capabilities: vi.fn(), prices: vi.fn(), balance: vi.fn(), user: null as any }))
vi.mock('@/api/wristo/design', () => ({ designApi: { getTemplateDesigns: mocks.templates, getDesignImageUrl: () => null } }))
vi.mock('@/api/wristo/aiWatchface', () => ({ aiWatchfaceApi: mocks, isWatchfacePending: (j: any) => !!j && ['queued', 'running', 'refund_pending'].includes(j.status) }))
vi.mock('@/api/wristo/studioAi', () => ({ getAiCapabilities: mocks.capabilities, getAiPrices: mocks.prices }))
vi.mock('@/api/wristo/studioCredits', () => ({ studioCreditsApi: mocks }))
vi.mock('@/stores/user', () => ({ useUserStore: () => mocks.user }))
vi.mock('@/i18n', () => ({ useI18n: () => ({ locale: { value: 'zh' } }) }))
import CreateProjectDialog from './CreateProjectDialog.vue'
const wrappers: any[] = []
function setup() {
  const importFile = vi.fn().mockResolvedValue(true)
  const wrapper = mount(CreateProjectDialog, { props: { width: 454, height: 454, canvasVersion: () => 3, importFile }, global: { stubs: {
    ElDialog: { name: 'ElDialog', props: ['modelValue'], template: '<section v-if="modelValue" role="dialog"><slot name="header"/><slot/><slot name="footer"/></section>' },
    ElInput: { name: 'ElInput', props: ['modelValue', 'disabled', 'type'], emits: ['update:modelValue'], template: '<textarea v-if="type === \'textarea\'" :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value)"/><input v-else :value="modelValue" :disabled="disabled" @input="$emit(\'update:modelValue\', $event.target.value)"/>' },
    ElSwitch: { name: 'ElSwitch', props: ['modelValue', 'disabled'], emits: ['update:modelValue'], template: '<button role="switch" :aria-checked="modelValue" :disabled="disabled" @click="$emit(\'update:modelValue\', !modelValue)"/>' },
    ElRadioGroup: { name: 'ElRadioGroup', props: ['modelValue'], template: '<div role="group" :data-value="modelValue"><slot/></div>' },
    ElRadioButton: { template: '<button><slot/></button>' },
    ElButton: { props: ['disabled', 'loading'], template: '<button :disabled="disabled || loading"><slot/></button>' },
  } } })
  wrappers.push(wrapper)
  const choice = wrapper.vm.show()
  const choose = async (method: string) => {
    if (wrapper.find('.back').exists()) await wrapper.get('.back').trigger('click')
    await wrapper.get('[data-method="' + method + '"]').trigger('click')
    await flushPromises()
  }
  return { wrapper, choice, importFile, choose, button: (text: string) => wrapper.findAll('button').find(b => b.text() === text)! }
}
beforeEach(() => {
  vi.clearAllMocks(); vi.useFakeTimers()
  vi.stubGlobal('fetch', vi.fn().mockRejectedValue(new Error('offline')))
  mocks.user = reactive({ userInfo: { id: 7 } })
  mocks.capabilities.mockResolvedValue({ data: { WATCHFACE: true } }); mocks.prices.mockResolvedValue({ data: { WATCHFACE: 20 } }); mocks.balance.mockResolvedValue({ data: { balance: 50 } }); mocks.list.mockResolvedValue({ data: [] })
  mocks.start.mockResolvedValue({ data: { id: 'job', status: 'running' } })
  mocks.status.mockResolvedValue({ data: { id: 'job', status: 'succeeded' } })
  mocks.file.mockResolvedValue(new File(['wrt'], 'result.wrt'))
})
afterEach(() => { wrappers.splice(0).forEach(w => w.unmount()); vi.useRealTimers(); vi.unstubAllGlobals() })
it('defaults to English and hides AI fields without fetching AI services', async () => {
  const s = setup(); await flushPromises()
  expect(s.wrapper.findAll('[data-method]').map(b => b.attributes('data-method'))).toEqual(['template', 'ai', 'blank', 'import'])
  expect(mocks.templates).not.toHaveBeenCalled()
  await s.choose('blank')
  expect(s.wrapper.findAll('[role="group"]')[0].attributes('data-value')).toBe('eng')
  expect(s.wrapper.find('textarea').exists()).toBe(false)
  expect(mocks.capabilities).not.toHaveBeenCalled()
  await s.button('取消').trigger('click')
  expect(await s.choice).toBeNull()
})
it('submits the selected name, language and independent sharing switches once', async () => {
  const s = setup(); await flushPromises()
  await s.choose('blank')
  await s.wrapper.get('#new-project-name').setValue('  Orbit  ')
  s.wrapper.findAllComponents({ name: 'ElRadioGroup' })[0].vm.$emit('update:modelValue', 'zhs')
  await s.wrapper.get('[aria-label="对外公开"]').trigger('click')
  await s.wrapper.get('[aria-label="允许他人复制"]').trigger('click')
  await s.button('创建项目').trigger('click')
  expect(await s.choice).toEqual({ name: 'Orbit', appLanguage: 'zhs', publiclyVisible: false, allowRemix: true, useAi: false })
  expect(s.button('创建项目').attributes('disabled')).toBeDefined()
  await s.wrapper.vm.initialized(); await flushPromises()
  expect(s.wrapper.find('[role="dialog"]').exists()).toBe(false)
})
it('keeps AI inputs and generation in the same dialog and starts only after project initialization', async () => {
  const s = setup(); await flushPromises()
  await s.choose('ai'); await flushPromises()
  expect(s.wrapper.findAll('[role="dialog"]')).toHaveLength(1)
  expect(s.wrapper.text()).toContain('本次使用 20 AI 点数')
  expect(s.button('创建并生成').attributes('disabled')).toBeDefined()
  await s.wrapper.get('textarea').setValue('Minimal orange dial')
  await s.button('创建并生成').trigger('click'); await s.choice
  expect(mocks.start).not.toHaveBeenCalled()
  await s.wrapper.vm.initialized(); await flushPromises()
  expect(mocks.start).toHaveBeenCalledOnce()
  expect(mocks.start).toHaveBeenCalledWith(expect.any(String), 'Minimal orange dial', 454, 454, 20, undefined)
  await vi.advanceTimersByTimeAsync(2000); await flushPromises()
  expect(s.importFile).toHaveBeenCalledWith(expect.any(File), true, 'new-project', 3)
  expect(s.wrapper.find('[role="dialog"]').exists()).toBe(false)
})
it('hides the description and reference input again when AI is disabled', async () => {
  const s = setup(); await flushPromises()
  await s.choose('ai'); await flushPromises()
  expect(s.wrapper.find('input[type="file"]').exists()).toBe(true)
  await s.choose('import')
  expect(s.wrapper.find('textarea').exists()).toBe(false)
  expect(s.wrapper.find('input[accept=".wrt"]').exists()).toBe(true)
  expect(mocks.start).not.toHaveBeenCalled()
})
it('prevents AI submission with insufficient points but allows blank creation', async () => {
  mocks.balance.mockResolvedValue({ data: { balance: 1 } })
  const s = setup(); await flushPromises()
  await s.choose('ai'); await flushPromises()
  await s.wrapper.get('textarea').setValue('Dial')
  expect(s.button('创建并生成').attributes('disabled')).toBeDefined()
  await s.choose('blank')
  expect(s.button('创建项目').attributes('disabled')).toBeUndefined()
})

async function selectWrt(s: ReturnType<typeof setup>, name = 'design.wrt') {
  if (!s.wrapper.find('input[accept=".wrt"]').exists()) await s.choose('import')
  const file = new File(['package'], name)
  const input = s.wrapper.get('input[accept=".wrt"]')
  Object.defineProperty(input.element, 'files', { value: [file], configurable: true })
  await input.trigger('change')
  return file
}
it('imports WRT only after creating the project and closes on success', async () => {
  const s = setup(); await flushPromises()
  const file = await selectWrt(s)
  expect(s.wrapper.text()).toContain('design.wrt')
  expect(s.importFile).not.toHaveBeenCalled()
  await s.button('创建并导入').trigger('click')
  expect(await s.choice).toMatchObject({ useAi: false })
  await s.wrapper.vm.initialized(); await flushPromises()
  expect(s.importFile).toHaveBeenCalledWith(file, true, 'new-project', 3)
  expect(s.wrapper.find('[role="dialog"]').exists()).toBe(false)
})
it('keeps failed imports open and retries without creating another project', async () => {
  const s = setup(); await flushPromises()
  await selectWrt(s)
  s.importFile.mockResolvedValueOnce(false)
  await s.button('创建并导入').trigger('click'); await s.choice
  await s.wrapper.vm.initialized(); await flushPromises()
  expect(s.wrapper.get('[role="alert"]').text()).toContain('导入失败')
  await selectWrt(s, 'replacement.WRT')
  await s.button('重试导入').trigger('click'); await flushPromises()
  expect(s.importFile).toHaveBeenCalledTimes(2)
  expect(s.importFile.mock.calls[1][0].name).toBe('replacement.WRT')
  expect(s.wrapper.find('[role="dialog"]').exists()).toBe(false)
})
it('rejects other file types and clears WRT selection when switching creation mode', async () => {
  const s = setup(); await flushPromises()
  await selectWrt(s, 'bad.zip')
  expect(s.wrapper.get('[role="alert"]').text()).toContain('请选择 .wrt')
  await selectWrt(s)
  await s.choose('ai'); await flushPromises()
  await s.choose('blank')
  expect(s.wrapper.text()).not.toContain('design.wrt')
  expect(s.button('创建项目')).toBeDefined()
})
it('routes dropped WRT files through validation and imports only after project creation', async () => {
  const s = setup(); await flushPromises()
  await s.choose('import')
  expect(s.button('创建并导入').attributes('disabled')).toBeDefined()
  const input = s.wrapper.get('input[accept=".wrt"]')
  Object.defineProperty(input.element, 'files', { writable: true, value: [] })
  const zone = s.wrapper.get('.file-drop-zone')
  await zone.trigger('drop', { dataTransfer: { files: [new File(['x'], 'bad.zip')] } })
  expect(s.wrapper.get('[role="alert"]').text()).toContain('请选择 .wrt')
  const file = new File(['wrt'], 'dropped.WRT')
  await zone.trigger('drop', { dataTransfer: { files: [file] } })
  expect(s.wrapper.text()).toContain('dropped.WRT')
  expect(s.importFile).not.toHaveBeenCalled()
  await s.button('创建并导入').trigger('click')
  await s.choice
  await zone.trigger('drop', { dataTransfer: { files: [new File(['wrt'], 'ignored.wrt')] } })
  expect(s.wrapper.text()).not.toContain('ignored.wrt')
  await s.wrapper.vm.initialized(); await flushPromises()
  expect(s.importFile).toHaveBeenCalledWith(file, true, 'new-project', 3)
})

it('loads templates on demand, retries failures and requires an explicit selection', async () => {
  mocks.templates.mockRejectedValueOnce(new Error('offline')).mockResolvedValueOnce({ code: 0, data: [{ designUid: 'source', name: 'Orbit' }] })
  const s = setup(); await flushPromises()
  await s.choose('template')
  expect(s.wrapper.get('[role="alert"]').text()).toContain('模板加载失败')
  await s.button('重试').trigger('click'); await flushPromises()
  expect(s.button('创建副本').attributes('disabled')).toBeDefined()
  await s.wrapper.get('.template-grid button').trigger('click')
  await s.button('创建副本').trigger('click')
  expect(await s.choice).toMatchObject({ templateUid: 'source', useAi: false })
  expect(mocks.start).not.toHaveBeenCalled()
})

it('offers the bundled Ember example when the template catalog is empty', async () => {
  vi.useRealTimers()
  mocks.templates.mockResolvedValueOnce({ code: 0, data: [] })
  const bytes = readFileSync('public/downloads/Wristo-Starter.zip')
  vi.stubGlobal('fetch', vi.fn().mockResolvedValue({ ok: true, arrayBuffer: async () => bytes }))
  const s = setup()
  await flushPromises()
  await s.choose('template')
  await vi.waitFor(() => expect(s.wrapper.text()).toContain('Ember'))
  expect(mocks.templates).toHaveBeenCalledWith({ populate: 'cover,background' })
  expect(s.button('创建副本').attributes('disabled')).toBeDefined()
  await s.wrapper.get('.template-grid button').trigger('click')
  expect(s.wrapper.get('.template-grid img').attributes('src')).toMatch(/^data:image\/png;base64,/)
  await s.button('创建副本').trigger('click')
  expect(await s.choice).not.toHaveProperty('templateUid')
  expect(s.importFile).not.toHaveBeenCalled()
  await s.wrapper.vm.initialized()
  const file = s.importFile.mock.calls[0][0]
  expect(file.name).toBe('Ember.wrt')
  expect(file.size).toBeGreaterThan(0)
})

it('suggests a copy name until the user edits it and keeps private copies non-remixable', async () => {
  mocks.templates.mockResolvedValueOnce({ code: 0, data: [
    { designUid: 'one', name: 'Orbit' }, { designUid: 'two', name: 'Ember' }
  ] })
  const s = setup()
  await flushPromises()
  await s.choose('template')
  const [first, second] = s.wrapper.findAll('.template-grid button')
  const name = s.wrapper.get<HTMLInputElement>('#new-project-name')
  await first.trigger('click')
  expect(name.element.value).toBe('Orbit 副本')
  await second.trigger('click')
  expect(name.element.value).toBe('Ember 副本')
  await name.setValue('Custom')
  await first.trigger('click')
  expect(first.attributes('aria-pressed')).toBe('true')
  expect(second.attributes('aria-pressed')).toBe('false')
  const [visibility, remix] = s.wrapper.findAll('[role="switch"]')
  await remix.trigger('click')
  await visibility.trigger('click')
  expect(remix.attributes('disabled')).toBeDefined()
  await s.button('创建副本').trigger('click')
  expect(await s.choice).toMatchObject({ name: 'Custom', templateUid: 'one', allowRemix: false })
})
