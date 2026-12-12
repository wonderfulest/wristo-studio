import { defineStore } from 'pinia'
import { computed, ref } from 'vue'
import { useUserStore } from './user'

export type DesignPlatform = 'garmin' | 'apple'
export const designsPath = (p: DesignPlatform) => (p === 'apple' ? '/apple-watch/designs' : '/designs')

export function routePlatform(path: string): DesignPlatform | null {
  if (path.startsWith('/apple-watch/')) return 'apple'
  return /^\/(designs?|faces|authors|prg-installer)(\/|$)/.test(path) ? 'garmin' : null
}

export function switchPath(path: string, target: DesignPlatform) {
  if (path === '/faces' || path === '/apple-watch/templates') return target === 'apple' ? '/apple-watch/templates' : '/faces'
  if (path === '/' || routePlatform(path)) return designsPath(target)
  return null
}

export const useDesignPlatform = defineStore('designPlatform', () => {
  const user = useUserStore()
  const key = computed(() => 'studio:platform:' + (user.userInfo?.id ?? 'guest'))
  const choices = ref<Record<string, DesignPlatform>>({})
  const current = computed(() => {
    if (choices.value[key.value]) return choices.value[key.value]
    try {
      const saved = localStorage.getItem(key.value)
      if (saved === 'apple' || saved === 'garmin') return saved
    } catch {
      /* Storage can be disabled. */
    }
    return null
  })
  function remember(platform: DesignPlatform) {
    choices.value[key.value] = platform
    try {
      localStorage.setItem(key.value, platform)
    } catch {
      /* session only */
    }
  }
  return { current, remember }
})
