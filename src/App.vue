<!-- src/App.vue -->
<template>
  <ElConfigProvider :locale="localeStore.currentLocale === 'zh' ? zhCn : en">
    <router-view />
    <FirstDesignGuide />
    <CookieConsent />
    <CustomOrderPrompt />
    <InsufficientCreditsDialog />
    <DesignLimitDialog />
    <WrtImportProgressDialog />
  </ElConfigProvider>
</template>

<script setup>
import { defineAsyncComponent } from 'vue'
import { ElConfigProvider } from 'element-plus'
import en from 'element-plus/es/locale/lang/en'
import zhCn from 'element-plus/es/locale/lang/zh-cn'
const FirstDesignGuide = defineAsyncComponent(() => import('@/features/onboarding/FirstDesignGuide.vue'))
import WrtImportProgressDialog from '@/components/WrtImportProgressDialog.vue'
import InsufficientCreditsDialog from '@/components/InsufficientCreditsDialog.vue'
import DesignLimitDialog from '@/components/DesignLimitDialog.vue'
import CookieConsent from '@/components/CookieConsent.vue'
import CustomOrderPrompt from '@/components/CustomOrderPrompt.vue'
import { useLocaleStore } from '@/stores/locale'
import { useShareVisit } from '@/composables/useShareVisit'
import { useThemeStore } from '@/stores/theme'

useShareVisit()

const localeStore = useLocaleStore()
localeStore.syncDocumentLang()

const themeStore = useThemeStore()
themeStore.syncDocumentTheme()
</script>

<style>
html,
body {
  margin: 0;
  padding: 0;
  height: 100%;
}

body {
  -webkit-font-smoothing: antialiased;
  -moz-osx-font-smoothing: grayscale;
}

#app {
  height: 100vh;
}

* {
  box-sizing: border-box;
}
</style>
