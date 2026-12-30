// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { mount, flushPromises } from '@vue/test-utils'
import { randomUUID } from 'node:crypto'
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
const mocks = vi.hoisted(() => ({ get: vi.fn(), syncPackage: vi.fn(), save: vi.fn(), replace: vi.fn(), user: null as any, leave: null as any }))
vi.mock('vue-router', () => ({
  useRouter: () => ({ replace: mocks.replace }),
  onBeforeRouteUpdate: vi.fn(),
  onBeforeRouteLeave: (fn: any) => {
    mocks.leave = fn
  }
}))
vi.mock('@/stores/user', async () => {
  const { reactive } = await import('vue')
  mocks.user = reactive({ userInfo: { id: 7 } })
  return { useUserStore: () => mocks.user }
})
vi.mock('./appleDesignApi', () => ({ appleDesignApi: mocks }))
vi.mock('./nativeModularPackage', () => ({ buildModularWatchface: async () => new Uint8Array([80, 75]) }))
vi.mock('./modularPreview', () => ({ renderModularPreview: async () => new Uint8Array([137, 80, 78, 71, 13, 10, 26, 10]) }))
import QrcodeVue from 'qrcode.vue'
import ModularEditor from './ModularEditor.vue'
import { createDesign } from './modularDesign'
let wrapper: ReturnType<typeof mount>
const setup = (props: Record<string, any> = {}) => {
  wrapper = mount(ModularEditor, { props: { templateId: 'modular', ...props }, global: { plugins: [createPinia()], stubs: { RouterLink: { template: '<a><slot /></a>' }, AppleFacePreview: true, ComplicationBadge: true } } })
  return wrapper
}
const button = (text: string) => wrapper.findAll('button').find((b) => b.text() === text)!
async function settle() {
  await new Promise((r) => setTimeout(r, 25))
  await flushPromises()
}
beforeEach(() => {
  vi.clearAllMocks()
  localStorage.clear()
  mocks.user.userInfo = { id: 7 }
  vi.stubGlobal('crypto', { randomUUID })
  mocks.save.mockResolvedValue({ version: 1 })
  mocks.replace.mockResolvedValue(undefined)
})
afterEach(() => {
  wrapper?.unmount()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})
describe('Apple Watch cloud editing', () => {
  it('keeps both photos design name fields in sync', async () => {
    setup({ templateId: 'photos', newDesignKey: randomUUID(), initialName: '旅行' })
    await settle()
    const header = wrapper.get<HTMLInputElement>('.header-name input')
    const panel = wrapper.get<HTMLInputElement>('.name-label input')
    expect(header.element.value).toBe('旅行')
    expect(header.element.disabled).toBe(false)
    await header.setValue('海岸')
    expect(panel.element.value).toBe('海岸')
    await panel.setValue('日落')
    expect(header.element.value).toBe('日落')
  })
  it('links the photos editor back button to My Designs', () => {
    setup({ templateId: 'photos', newDesignKey: randomUUID() })
    expect(wrapper.get('a.back[aria-label="返回我的设计"]').attributes('to')).toBe('/apple-watch/designs')
  })
  it('opens the QR for the synced extra-large version only', async () => {
    setup({ templateId: 'x-large', newDesignKey: randomUUID() })
    const dialog = wrapper.get('dialog.watch-qr').element as HTMLDialogElement
    dialog.showModal = vi.fn()
    await button('扫码预览').trigger('click')
    await settle()
    expect(dialog.showModal).not.toHaveBeenCalled()
    mocks.save.mockResolvedValueOnce({ version: 2, packageSync: true })
    mocks.syncPackage.mockResolvedValueOnce(true)
    await button('扫码预览').trigger('click')
    await settle()
    expect(mocks.replace).not.toHaveBeenCalledWith('/apple-watch/designs')
    expect(dialog.showModal).toHaveBeenCalledOnce()
    expect(wrapper.getComponent(QrcodeVue).props('value')).toBe(`wristo-review://studio/${mocks.syncPackage.mock.calls[0][0]}/2`)
  })
  it('keeps the private save when package generation fails and hides editorial controls for regular users', async () => {
    setup({ templateId: 'meridian', newDesignKey: randomUUID() })
    mocks.save.mockResolvedValueOnce({ version: 1, packageSync: true })
    await button('保存到账户').trigger('click')
    await settle()
    expect(wrapper.text()).toContain('已保存到账户，安装包同步失败')
    expect(wrapper.text()).not.toContain('加入运营草稿')
  })
  it('persists an extra-large official choice locally and in the account save payload', async () => {
    setup({ templateId: 'x-large', newDesignKey: randomUUID() })
    await wrapper.find('[aria-label="选择空气质量"]').trigger('click')
    await button('保存到账户').trigger('click')
    await settle()
    const design = mocks.save.mock.calls[0][0]
    expect(design.slots[0]).toMatchObject({ source: 'system', systemId: 'air-quality' })
    expect(JSON.parse(localStorage.getItem(`wristo.apple-modular.7.draft.v1.${design.id}`)!).slots[0].systemId).toBe('air-quality')
    wrapper.unmount()
    mocks.get.mockResolvedValue({ config: design, version: 1 })
    setup({ templateId: 'x-large', cloudDesignId: design.id })
    await settle()
    expect(wrapper.find('[aria-label="选择空气质量"]').attributes('aria-pressed')).toBe('true')
    await wrapper.find('[aria-label="关闭复杂功能"]').trigger('click')
    await button('保存到账户').trigger('click')
    await settle()
    const slot = mocks.save.mock.calls[1][0].slots[0]
    expect(slot.source).toBe('off')
    expect(slot.systemId).toBeUndefined()
  })

  it('saves a new design once and returns to the design list without a leave prompt', async () => {
    setup({ newDesignKey: randomUUID() })
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save).toHaveBeenCalledTimes(1)
    const [, version, cover] = mocks.save.mock.calls[0]
    expect(version).toBe(0)
    expect(cover).toMatch(/^data:image\/png;base64,/)
    expect(mocks.replace).toHaveBeenCalledWith('/apple-watch/designs')
    expect(mocks.leave()).toBeUndefined()
  })
  it('reopens cloud configuration and saves against its loaded version', async () => {
    const design = createDesign()
    design.name = '账户上的设计'
    design.slots[1].text = '恢复的内容'
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    setup({ cloudDesignId: design.id })
    await settle()
    expect(wrapper.find('input[maxlength="40"]').element).toBeTruthy()
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save).toHaveBeenCalledWith(design, 4, expect.any(String))
  })
  it('preserves the editable draft and version after failed cloud save', async () => {
    const design = createDesign()
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    mocks.save.mockRejectedValueOnce(new Error('设计版本冲突'))
    setup({ cloudDesignId: design.id })
    await settle()
    await button('保存到账户').trigger('click')
    await settle()
    expect(wrapper.text()).toContain('云端保存失败：设计版本冲突')
    expect(localStorage.getItem(`wristo.apple-modular.7.draft.v1.${design.id}`)).toContain(design.name)
    expect(mocks.replace).not.toHaveBeenCalled()
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save.mock.calls[1][1]).toBe(4)
  })
  it('saves a duplicate as a new record rather than overwriting the original', async () => {
    const design = createDesign()
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    setup({ cloudDesignId: design.id })
    await settle()
    await button('另存副本').trigger('click')
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save.mock.calls[0][0].id).not.toBe(design.id)
    expect(mocks.save.mock.calls[0][1]).toBe(0)
  })
  it('ignores an old load response after switching designs', async () => {
    let resolve!: (value: any) => void
    const first = createDesign(),
      second = createDesign()
    mocks.get
      .mockReturnValueOnce(
        new Promise((r) => {
          resolve = r
        })
      )
      .mockResolvedValueOnce({ config: second, version: 3 })
    setup({ cloudDesignId: first.id })
    await wrapper.setProps({ cloudDesignId: second.id })
    await settle()
    resolve({ config: first, version: 9 })
    await settle()
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save.mock.calls[0][0].id).toBe(second.id)
    expect(mocks.save.mock.calls[0][1]).toBe(3)
  })
  it('does not reuse another account’s in-memory design', async () => {
    const design = createDesign()
    mocks.get.mockResolvedValueOnce({ config: design, version: 4 }).mockRejectedValueOnce(new Error('无权访问'))
    setup({ cloudDesignId: design.id })
    await settle()
    mocks.user.userInfo = { id: 8 }
    await settle()
    expect(mocks.get).toHaveBeenCalledTimes(2)
    expect(button('保存到账户').attributes('disabled')).toBeDefined()
    expect(localStorage.getItem(`wristo.apple-modular.8.draft.v1.${design.id}`)).toBeNull()
  })
  it('offers differing local drafts as a new copy without overwriting cloud data', async () => {
    const design = createDesign(),
      local = { ...design, name: '未保存的修改' }
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    localStorage.setItem(`wristo.apple-modular.7.draft.v1.${design.id}`, JSON.stringify(local))
    setup({ cloudDesignId: design.id })
    await settle()
    await button('恢复为新副本').trigger('click')
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save.mock.calls[0][0]).toMatchObject({ name: local.name })
    expect(mocks.save.mock.calls[0][0].id).not.toBe(design.id)
    expect(mocks.save.mock.calls[0][1]).toBe(0)
  })
  it('keeps all divergent drafts through editing, autosave and repeated reopen', async () => {
    const design = createDesign(),
      local = { ...design, name: '最初未保存草稿' }
    const key = `wristo.apple-modular.7.draft.v1.${design.id}`
    localStorage.setItem(key, JSON.stringify(local))
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    setup({ cloudDesignId: design.id })
    await settle()
    await wrapper.find('input[maxlength="40"]').setValue('第二份未保存修改')
    await new Promise((r) => setTimeout(r, 550))
    expect(localStorage.getItem(`${key}.recovery`)).toContain(local.name)
    wrapper.unmount()
    setup({ cloudDesignId: design.id })
    await settle()
    expect(wrapper.text()).toContain(local.name)
    expect(wrapper.text()).toContain('第二份未保存修改')
    wrapper.unmount()
    setup({ cloudDesignId: design.id })
    await settle()
    expect(wrapper.text()).toContain(local.name)
    expect(wrapper.text()).toContain('第二份未保存修改')
  })
  it('clears previous design undo history when restoring a recovery copy', async () => {
    const design = createDesign(),
      local = { ...design, name: '恢复版本' }
    mocks.get.mockResolvedValue({ config: design, version: 4 })
    localStorage.setItem(`wristo.apple-modular.7.draft.v1.${design.id}`, JSON.stringify(local))
    setup({ cloudDesignId: design.id })
    await settle()
    await wrapper.find('input[maxlength="40"]').setValue('原设计修改')
    expect(button('撤销').attributes('disabled')).toBeUndefined()
    await button('恢复为新副本').trigger('click')
    expect(button('撤销').attributes('disabled')).toBeDefined()
    expect(button('重做').attributes('disabled')).toBeDefined()
    await button('保存到账户').trigger('click')
    await settle()
    expect(mocks.save.mock.calls[0][0].id).not.toBe(design.id)
    expect(mocks.save.mock.calls[0][0].name).toBe(local.name)
    expect(mocks.save.mock.calls[0][1]).toBe(0)
  })
})
