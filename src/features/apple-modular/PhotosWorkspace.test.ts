// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { mount } from '@vue/test-utils'
import { expect, it } from 'vitest'
import { randomUUID } from 'node:crypto'
import { createDesign, decodeDesign, exportDesign } from './modularDesign'
import { photoAppearance } from './photoAppearance'
import PhotosWorkspace from './PhotosWorkspace.vue'
import { vi } from 'vitest'
vi.stubGlobal('crypto', { randomUUID })
it('preserves legacy defaults and round-trips new appearance settings', () => {
  const design = createDesign('photos')
  expect(photoAppearance(design).top).toBe('date')
  design.photoAppearance = { color: '#ffcc00', font: 'classic', top: 'battery', bottom: 'heart' }
  expect(decodeDesign(exportDesign(design)).photoAppearance).toEqual(design.photoAppearance)
  expect(() => decodeDesign(JSON.stringify({ ...design, photoAppearance: { ...design.photoAppearance, font: 'invalid' } }))).toThrow()
})
it('changes complications, font and photo selection without replacing the design', async () => {
  const design = createDesign('photos')
  design.photos = [{ id: randomUUID(), data: 'data:image/jpeg;base64,/9j/2Q==' }]
  const wrapper = mount(PhotosWorkspace, { global: { plugins: [createPinia()] }, props: { design, photoIndex: 0, uploading: false } })
  await wrapper.find('select').setValue('classic')
  await wrapper.findAll('.complication-control > button')[1].trigger('click')
  await wrapper.find('[aria-label="选择空气质量"]').trigger('click')
  expect(design.photoAppearance?.font).toBe('classic')
  expect(design.photoAppearance?.bottom).toBe('air-quality')
  await wrapper.find('.thumbnail').trigger('click')
  expect(wrapper.emitted('select')?.[0]).toEqual([0])
  await wrapper.find('[aria-label="缩小画布"]').trigger('click')
  expect(wrapper.find('.zoom').text()).toContain('75%')
  wrapper.unmount()
})
