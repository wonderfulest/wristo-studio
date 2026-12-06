import { appleTemplates } from './appleTemplates'
import type { RouteRecordRaw } from 'vue-router'
export const appleWatchRoutes: RouteRecordRaw[] = [
  { path: '/apple-watch/templates', name: 'AppleTemplates', component: () => import('./AppleTemplatePicker.vue'), meta: { requiresAuth: true } },
  ...appleTemplates.map(
    (template): RouteRecordRaw => ({
      path: `/apple-watch/${template.id}`,
      name: template.id === 'modular' ? 'AppleModular' : `AppleTemplate-${template.id}`,
      component: () => import('./ModularEditor.vue'),
      meta: { requiresAuth: true },
      props: (route) => ({
        templateId: template.id,
        newDesignKey: typeof route.query.new === 'string' ? route.query.new : undefined,
        initialName: typeof route.query.name === 'string' ? route.query.name : undefined
      })
    })
  )
]
