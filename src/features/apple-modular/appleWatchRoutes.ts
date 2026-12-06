import type { RouteRecordRaw } from 'vue-router'
export const appleWatchRoutes: RouteRecordRaw[] = [
  { path: '/apple-watch/templates', name: 'AppleTemplates', component: () => import('./AppleTemplatePicker.vue'), meta: { requiresAuth: true } },
  {
    path: '/apple-watch/modular',
    name: 'AppleModular',
    component: () => import('./ModularEditor.vue'),
    meta: { requiresAuth: true },
    props: (route) => ({ newDesignKey: typeof route.query.new === 'string' ? route.query.new : undefined, initialName: typeof route.query.name === 'string' ? route.query.name : undefined })
  }
]
