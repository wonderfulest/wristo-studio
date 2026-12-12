import { designsPath, routePlatform, useDesignPlatform } from '@/stores/designPlatform'
import { appleWatchRoutes } from '@/features/apple-modular/appleWatchRoutes'
import { ElMessageBox } from 'element-plus'
import { useI18n } from '@/i18n'
import { promptStudioMembership } from '@/auth/promptStudioMembership'
import { searchPages } from '@/content/searchPages'
import { applySearchSeo } from '@/content/searchSeo'
import { trackConversion } from '@/utils/studioConversion'
import { wikiRoutes } from './wikiRoutes'
import { createRouter, createWebHistory, type RouteRecordRaw } from 'vue-router'
import Layout from '@/components/layout/Layout.vue'
import { useUserStore } from '@/stores/user'
import { useDataCatalogStore } from '@/stores/dataCatalogStore'
import { redirectToSsoLogin } from '@/utils/ssoRedirect'
import { guardStudioRoute, canEnterStudio, requiresStudioLogin } from '@/auth/studioAccess'
import { attemptChunkLoadRecovery } from './chunkLoadRecovery'
import { initializeEditorRuntime } from '@/startup/editorRuntime'
import { shouldLoadDataCatalog } from '@/startup/dataCatalogStartup'
import { createDataCatalogRouteGuard } from '@/startup/dataCatalogRouteGuard'

const loadDesignDataCatalog = createDataCatalogRouteGuard({
  load: (force) => useDataCatalogStore().load(force),
})

const ensureDesignDataCatalog = (to: { path: string; fullPath: string }) =>
  shouldLoadDataCatalog(to.path) ? loadDesignDataCatalog(to.fullPath) : true

const routes: RouteRecordRaw[] = [
  ...appleWatchRoutes,
  ...searchPages.filter(page => page.path !== '/').map(page => ({
    path: page.path,
    component: () => import('@/views/public/SearchPage.vue'),
    meta: { requiresAuth: false },
  })),
  {
    path: '/create-watch-face',
    name: 'CreateWatchFaceGuide',
    component: () => import('@/features/onboarding/GuideEntry.vue'),
    meta: { requiresAuth: true, allowsAllUsers: true },
  },
  {
    path: '/designs/:designUid',
    name: 'DesignDetail',
    component: () => import('@/views/faces/FaceDetail.vue'),
    meta: { requiresAuth: true },
  },
  {
    path: '/authors/:userId',
    name: 'AuthorProfile',
    component: () => import('@/views/faces/AuthorProfile.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/faces/:appId',
    name: 'FaceDetail',
    component: () => import('@/views/faces/FaceDetail.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/faces',
    name: 'Faces',
    component: () => import('@/views/Faces.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/auth/callback',
    name: 'AuthCallback',
    component: () => import('@/views/AuthCallback.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/auth/signed-out',
    name: 'AuthSignedOut',
    component: () => import('@/views/AuthSignedOut.vue'),
    meta: { requiresAuth: false },
  },
  {
    path: '/moon',
    name: 'MoonPreview',
    component: () => import('@/views/MoonView.vue'),
    meta: { requiresAuth: true, allowsAllUsers: true },
  },
  ...wikiRoutes,
  {
    path: '/prg-installer',
    component: Layout,
    meta: { requiresAuth: true, allowsAllUsers: true },
    children: [
      {
        path: '',
        name: 'PrgInstallerGuide',
        component: () => import('@/views/PrgInstallerGuide.vue'),
        meta: { requiresAuth: true, allowsAllUsers: true },
      },
    ],
  },
  {
    path: '/tokens',
    name: 'Tokens',
    component: { render: () => null },
    beforeEnter: to => {
      window.location.replace('https://wristo.io/tokens' + to.fullPath.slice('/tokens'.length))
      return false
    },
    meta: { requiresAuth: false },
  },
  {
    path: '/token-editor',
    component: Layout,
    meta: { requiresAuth: false },
    children: [
      {
        path: '',
        name: 'TokenEditor',
        component: () => import('@/views/Tokens.vue'),
        meta: { requiresAuth: false },
      },
    ],
  },
  {
    path: '/',
    name: 'Workspace',
    component: Layout,
    meta: { requiresAuth: true },
    children: [
      {
        path: '',
        name: 'PlatformSelect',
        component: () => import('@/views/PlatformSelect.vue'),
      },
      {
        path: 'data-catalog-unavailable',
        name: 'DataCatalogUnavailable',
        component: () => import('@/views/DataCatalogUnavailable.vue'),
      },
      {
        path: 'design',
        name: 'Design',
        component: () => import('@/views/Design.vue'),
        beforeEnter: [ensureDesignDataCatalog, initializeEditorRuntime],
        props: (route) => ({ designKey: (route.query as Record<string, any>).new }),
        meta: { requiresAuth: true },
      },
      {
        path: 'designs',
        component: () => import('@/views/DesignList.vue'),
        children: [
          {
            path: '',
            name: 'my-designs',
            component: () => import('@/views/designs/MyDesigns.vue'),
          },
          {
            path: 'pending',
            name: 'pending-go-live',
            component: () => import('@/views/designs/PendingGoLiveList.vue'),
          },
          {
            path: 'new-projects',
            name: 'new-projects',
            redirect: (to) => ({ path: '/design', query: to.query }),
          },
          {
            path: 'copy',
            name: 'copy-design-entry',
            component: () => import('@/views/designs/CopyDesignEntry.vue'),
          },
        ],
      },
      {
        path: 'fonts',
        name: 'Fonts',
        component: () => import('@/views/fonts/Fonts.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'fonts/bitmap-maker',
        name: 'BitmapFontMaker',
        component: () => import('@/views/fonts/bitmap-maker/BitmapFontMaker.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'number-font-library',
        name: 'NumberFontLibrary',
        component: () => import('@/views/fonts/number/NumberFontLibrary.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'icon-library',
        name: 'IconLibrary',
        component: () => import('@/views/fonts/icons/IconLibrary.vue'),
        props: { fontType: 'icon_font' },
        meta: { requiresAuth: true },
      },
      {
        path: 'weather-font-library',
        name: 'WeatherFontLibrary',
        component: () => import('@/views/fonts/icons/IconLibrary.vue'),
        props: { fontType: 'weather_font' },
        meta: { requiresAuth: true },
      },
      {
        path: 'icon-assets',
        name: 'IconAssets',
        component: () => import('@/views/fonts/icons/IconAssets.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'FAQ',
        name: 'FAQ',
        component: () => import('@/views/FAQ.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'devices',
        name: 'Devices',
        component: () => import('@/views/Devices.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'tickets',
        name: 'Tickets',
        component: () => import('@/views/Tickets.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'meter/app/:appId',
        name: 'MeterAppDetail',
        component: () => import('@/views/meter/AppDetail.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'profile',
        name: 'UserProfile',
        component: () => import('@/views/UserProfile.vue'),
        meta: { requiresAuth: true },
      },
      {
        path: 'design-unlocks/:uid',
        name: 'DesignUnlock',
        component: () => import('@/views/DesignUnlock.vue'),
        meta: { allowsAllUsers: true },
      },
      {
        path: 'design-slots',
        name: 'DesignSlots',
        component: () => import('@/views/DesignSlots.vue'),
        meta: { requiresAuth: true, allowsAllUsers: true },
      },
      {
        path: 'credits',
        name: 'BuyCredits',
        component: () => import('@/views/BuyCredits.vue'),
        meta: { requiresAuth: true, allowsAllUsers: true },
      },
      {
        path: 'pricing',
        name: 'Pricing',
        component: () => import('@/views/Pricing.vue'),
        meta: { requiresAuth: true, hideForMerchant: true },
      },
      {
        path: 'packaging-logs/:id/build-log',
        name: 'PackagingBuildLog',
        component: () => import('@/views/PackagingBuildLog.vue'),
        meta: { requiresAuth: true },
      },
    ],
  },
]

const router = createRouter({
  history: createWebHistory(),
  routes,
})

router.onError((error, to) => {
  attemptChunkLoadRecovery(error, to.fullPath, {
    now: Date.now,
    storage: window.sessionStorage,
    assign: (path) => window.location.assign(path),
  })
})

// 导航守卫
router.beforeEach(async (to, from) => {
  const userStore = useUserStore()
  if (!to.path.startsWith('/auth/')) trackConversion('studio_enter', userStore.token || '')
  const requiresAuth = requiresStudioLogin(to.path)
  if (requiresAuth && userStore.isAuthenticated) {
    // Refresh persisted membership so purchases and expiry take effect on entry.
    const response = await userStore.refreshUserInfo()
    if (response.code !== 0 || !response.data) return false
  }

  const accessResult = guardStudioRoute({
    requiresAuth,
    isAuthenticated: userStore.isAuthenticated,
    hasAccess: canEnterStudio(userStore.userInfo),
    fullPath: to.fullPath,
    redirectToLogin: (fullPath) => { void redirectToSsoLogin('studio', 0, fullPath).catch(error => console.error('Sign in failed', error)) },
    redirectToMembership: () => {
      const { t } = useI18n()
      void promptStudioMembership({
        confirm: () => ElMessageBox.confirm(t('membership.designToolsRequired'), t('membership.title'), {
          type: 'warning',
          confirmButtonText: t('membership.upgradeMembership'),
          cancelButtonText: t('common.cancel'),
        }),
        navigate: (url) => window.location.assign(url),
        onCancel: () => {
          // Direct links have no previous Studio page to return to.
          if (from.matched.length === 0) window.location.replace('https://www.wristo.io/')
        },
      })
    },
  })
  if (accessResult !== undefined) {
    return accessResult
  }

  if (to.path === '/') {
    const platform = useDesignPlatform().current
    if (platform) return { path: designsPath(platform), query: to.query, hash: to.hash }
  }

  if (userStore.isAuthenticated && userStore.isStudioConsumer && ['/credits', '/design-slots', '/pricing'].includes(to.path)) {
    return '/designs'
  }

  if ((to.meta as any).hideForMerchant && userStore.isMerchantUser) {
    return '/design'
  }

  if ((to.meta as any).requiresMerchant && !userStore.isMerchantUser) {
    return '/design'
  }
})

router.afterEach((to, _from, failure) => {
  const platform = routePlatform(to.path)
  if (!failure && platform) useDesignPlatform().remember(platform)
  if (!failure) applySearchSeo(to.path)
  if (!failure && to.path === '/design') trackConversion('design_start', useUserStore().token || '')
})

export default router
