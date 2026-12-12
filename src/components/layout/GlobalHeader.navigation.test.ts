// @vitest-environment jsdom
import { createPinia } from 'pinia'
import { useLocaleStore } from '@/stores/locale'
import { mount } from '@vue/test-utils'
import { createMemoryHistory, createRouter } from 'vue-router'
import { describe, expect, it, vi } from 'vitest'
import GlobalHeader from './GlobalHeader.vue'

vi.mock('@/components/ThemeSwitcher.vue', () => ({ default: { template: '<button>Theme</button>' } }))
vi.mock('@/components/LanguageSwitcher.vue', () => ({ default: { template: '<button>Language</button>' } }))
vi.mock('./UserMenu.vue', () => ({ default: { template: '<button>Account</button>' } }))

const setup = async (path: string) => {
  const router = createRouter({
    history: createMemoryHistory(),
    routes: [{ path: '/:pathMatch(.*)*', component: { template: '<div />' } }],
  })
  await router.push(path)
  await router.isReady()
  const pinia = createPinia()
  const locale = useLocaleStore(pinia)
  const wrapper = mount(GlobalHeader, { global: { plugins: [router, pinia], stubs: { Icon: true } } })
  return { wrapper, router, locale }
}

describe('shared Studio navigation', () => {

  it('updates selection on navigation without recreating the header', async () => {
    const { wrapper, router } = await setup('/faces')
    await wrapper.get('a[href="/wiki"]').trigger('click')
    await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/wiki'))
    expect(wrapper.get('.header-nav [aria-current="page"]').text()).toBe('Wiki & FAQ')
    wrapper.unmount()
  })
})

it('switches lists and hides Garmin-only tools for Apple', async () => {
  const {wrapper,router} = await setup('/designs')
  await wrapper.get('.platforms button:nth-child(2)').trigger('click')
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/apple-watch/designs'))
  expect(wrapper.find('a[href="/prg-installer"]').exists()).toBe(false)
  expect(wrapper.get('.platforms button:nth-child(2)').attributes('aria-pressed')).toBe('true')
  await wrapper.get('.platforms button').trigger('click')
  await vi.waitFor(() => expect(router.currentRoute.value.path).toBe('/designs'))
  wrapper.unmount()
})
