<template>
  <header class="app-header">
    <RouterLink :to="active ? designsPath(active) : '/'" class="brand" aria-label="Wristo Studio">
      <img src="https://cdn.wristo.io/brands/wristo-logo/svg/wristo-mark.svg" alt="" class="logo" />
      <span>Wristo <strong>Studio</strong></span>
    </RouterLink>
    <div class="platforms" role="group" :aria-label="zh ? '设计平台' : 'Design platform'">
      <button v-for="p in platforms" :key="p" type="button" :aria-pressed="active === p" @click="select(p)">
        <span :class="p" aria-hidden="true"></span>{{ p === 'apple' ? 'Apple Watch' : 'Garmin' }}
      </button>
      <select :value="active || ''" :aria-label="zh ? '设计平台' : 'Design platform'" @change="select(($event.target as HTMLSelectElement).value as DesignPlatform)">
        <option disabled value="">{{ zh ? '选择平台' : 'Platform' }}</option>
        <option value="garmin">Garmin</option><option value="apple">Apple Watch</option>
      </select>
    </div>
    <nav class="header-nav" :aria-label="t('header.mainNavigation')">
      <RouterLink
        v-for="item in navigation"
        :key="item.to"
        :to="item.to"
        class="nav-link"
        :class="{ active: isActive(item.to) }"
        :aria-current="isActive(item.to) ? 'page' : undefined"
      >{{ item.label === 'templates' ? (zh ? '模板中心' : 'Templates') : t(item.label) }}</RouterLink>
    </nav>
    <div class="header-tools">
      <RouterLink to="/tokens" class="tokens-link" :aria-label="t('tokens.nav')" :title="t('tokens.nav')">
        <Icon icon="material-symbols:data-object" />
      </RouterLink>
      <ThemeSwitcher />
      <LanguageSwitcher />
      <UserMenu />
    </div>
  </header>
</template>

<script setup lang="ts">
import { Icon } from '@iconify/vue'
import { computed } from 'vue'
import { designsPath, routePlatform, switchPath, useDesignPlatform, type DesignPlatform } from '@/stores/designPlatform'
import { useRouter, useRoute } from 'vue-router'
import '@fontsource/yantramanav/latin-400.css'
import '@fontsource/yantramanav/latin-700.css'
import ThemeSwitcher from '@/components/ThemeSwitcher.vue'
import LanguageSwitcher from '@/components/LanguageSwitcher.vue'
import UserMenu from './UserMenu.vue'
import { useI18n } from '@/i18n'

const route = useRoute()
const { t, locale } = useI18n()
const zh = computed(() => locale.value.startsWith('zh'))
const platforms = ['garmin', 'apple'] as const
const store = useDesignPlatform()
const router = useRouter()
const active = computed(() => routePlatform(route.path) ?? store.current)
function select(p: DesignPlatform) {
  if (p === active.value) return
  const path = switchPath(route.path, p)
  if (path) void router.push(route.path === '/' ? {path, query:route.query, hash:route.hash} : path)
  else store.remember(p)
}
const navigation = computed(() => active.value === 'apple' ? [
  { to: '/apple-watch/templates', label: 'templates' },
  { to: '/apple-watch/designs', label: 'header.myDesigns' },
  { to: '/wiki', label: 'header.wiki' },
] : route.path === '/' ? [] : [
  { to: '/faces', label: 'header.faces' },
  { to: '/designs', label: 'header.myDesigns' },
  { to: '/design', label: 'header.studio' },
  { to: '/prg-installer', label: 'header.installer' },
  { to: '/wiki', label: 'header.wiki' },
])
const isActive = (path: string): boolean => {
  return route.path === path || route.path.startsWith(`${path}/`)
}
</script>

<style scoped>
.app-header {
  display: grid;
  grid-template-columns: auto auto minmax(0, 1fr) auto;
  align-items: center;
  gap: 24px;
  box-sizing: border-box;
  height: var(--studio-header-height, 56px);
  min-height: var(--studio-header-height, 56px);
  padding: 0 14px;
  background: var(--studio-surface-raised);
  color: var(--studio-text);
  border-bottom: 1px solid var(--studio-border);
  position: sticky;
  top: 0;
  z-index: var(--studio-z-app-header);
  flex: 0 0 var(--studio-header-height, 56px);
  font-family: 'Yantramanav', sans-serif;
}
.brand, .header-nav, .header-tools, .tokens-link {
  display: flex;
  align-items: center;
}
.brand {
  gap: 10px;
  min-width: 0;
  font-size: 23px;
  white-space: nowrap;
  text-decoration: none;
  color: inherit;
}
.brand > span { overflow: hidden; text-overflow: ellipsis; }
.brand strong { font-weight: 400; color: var(--studio-text-muted); }
.logo { width: 32px; height: 32px; flex-shrink: 0; }
.header-nav { gap: 8px; min-width: 0; overflow-x: auto; }
.nav-link {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-height: 44px;
  padding: 0 14px;
  border-radius: 7px;
  font-size: 15px;
  font-weight: 700;
  color: inherit;
  text-decoration: none;
  white-space: nowrap;
}
.nav-link:hover { background: var(--studio-surface-soft); }
.nav-link.active { background: var(--studio-primary-soft); color: var(--studio-primary); }
.header-tools { gap: 4px; min-width: 0; }
.tokens-link { justify-content: center; width: 36px; min-height: 44px; color: var(--studio-text-muted); }
.tokens-link svg { width: 20px; height: 20px; }
.brand:focus-visible, .nav-link:focus-visible, .tokens-link:focus-visible {
  outline: 2px solid var(--studio-primary);
  outline-offset: -2px;
}
@media (max-width: 1200px) {
  .app-header { gap: 12px; padding: 0 10px; }
  .brand > span { display: none; }
}
@media (max-width: 600px) {
  .app-header { padding: 0 10px; gap: 4px; }
  .brand { gap: 6px; font-size: 18px; }
  .logo { width: 26px; height: 26px; }
  .header-tools { gap: 0; }
  .tokens-link { width: 32px; }
  .header-tools :deep(.theme-button), .header-tools :deep(.language-button) { width: 32px; padding: 0; justify-content: center; }
  .header-tools :deep(.theme-button span), .header-tools :deep(.language-button span), .header-tools :deep(.language-button .el-icon) { display: none; }
  .nav-link { padding: 0 12px; }
}
 .platforms { display:flex; gap:3px; padding:3px; border-radius:10px; background:var(--studio-bg); border:1px solid var(--studio-border) }
.platforms button,.platforms select { display:flex; align-items:center; gap:7px; white-space:nowrap; cursor:pointer; font:600 13px system-ui; padding:7px 10px; border:none; border-radius:7px; background:transparent; color:var(--studio-text-muted) }
.platforms button[aria-pressed=true],.platforms button:hover { color:var(--studio-primary); background:var(--studio-surface-raised); box-shadow:0 1px 4px #0002 }
.platforms span { width:12px; height:12px; border:2px solid currentColor; border-radius:50% }
.platforms .apple { width:10px; border-radius:4px }
.platforms select { display:none }
@media(max-width:900px) {
  .platforms button { display:none }
  .platforms select { display:block; padding:5px 2px; color:inherit; max-width:118px }
}
@media(max-width:520px) {
  .tokens-link { display:none }
  .nav-link { padding:0 6px; font-size:13px }
}
</style>
