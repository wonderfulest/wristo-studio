// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { expect, it, vi } from 'vitest'
import { routePlatform, switchPath, useDesignPlatform } from './designPlatform'
import { reactive } from 'vue'

const account = reactive({ userInfo: { id: 1 } })
vi.mock('./user', () => ({ useUserStore: () => account }))

it('isolates platform preferences by account and restores after reload', () => {
  localStorage.clear()
  const store = useDesignPlatform(createPinia())
  expect(store.current).toBeNull()
  store.remember('apple')
  account.userInfo.id = 2
  expect(store.current).toBeNull()
  store.remember('garmin')
  account.userInfo.id = 1
  expect(useDesignPlatform(createPinia()).current).toBe('apple')
})
it('keeps shared pages and maps lists and discovery pages', () => {
  expect(routePlatform('/apple-watch/photos')).toBe('apple')
  expect(routePlatform('/design')).toBe('garmin')
  expect(switchPath('/profile', 'apple')).toBeNull()
  expect(switchPath('/faces', 'apple')).toBe('/apple-watch/templates')
  expect(switchPath('/apple-watch/designs', 'garmin')).toBe('/designs')
  expect(switchPath('/', 'apple')).toBe('/apple-watch/designs')
})
