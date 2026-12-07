// Development-only isolated entry; production retains the normal Studio access guards.
import { createPinia } from 'pinia'
import { createApp, h } from 'vue'
import { createRouter, createWebHashHistory, RouterView } from 'vue-router'
import { appleWatchRoutes } from './appleWatchRoutes'
if (import.meta.env.DEV) {
  const router = createRouter({ history: createWebHashHistory(), routes: [{ path: '/', redirect: '/apple-watch/templates' }, ...appleWatchRoutes] })
  createApp({ render: () => h(RouterView) })
    .use(createPinia())
    .use(router)
    .mount('#app')
}
