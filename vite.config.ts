import { searchPagesPlugin } from './scripts/search-pages'
import { defineConfig, loadEnv } from 'vite'
import vue from '@vitejs/plugin-vue'
import Components from 'unplugin-vue-components/vite'
import { ElementPlusResolver } from 'unplugin-vue-components/resolvers'
import * as path from 'path'

const joinUrl = (baseUrl: string | undefined, childPath: string) => `${(baseUrl || '').replace(/\/$/, '')}/${childPath}`
const envValue = (rootEnv: Record<string, string>, ...keys: string[]) => keys.map((key) => rootEnv[key]).find(Boolean) || ''

// 获取环境变量
const env = process.env.NODE_ENV

// 自定义插件：在生产环境中移除 console.log
const removeConsolePlugin = {
  name: 'remove-console',
  transform(code: string, id: string) {
    if (process.env.NODE_ENV === 'production') {
      return {
        code: code.replace(/console\.log\(.*?\);?/g, ''),
        map: null
      }
    }
    return null
  }
}

export default defineConfig(({ mode }) => {
  const sharedEnvDir = path.resolve(__dirname, '..')
  const envDir = mode === 'prod' || mode === 'production' ? __dirname : sharedEnvDir
  const rootEnv = { ...loadEnv(mode, sharedEnvDir, ''), ...loadEnv(mode, envDir, '') }

  return {
    envDir,
    define: {
      'import.meta.env.VITE_WRISTO_SSO_REDIRECT_URI': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_SSO_REDIRECT_URI || ''),
      'import.meta.env.VITE_WRISTO_SSO_LOGIN_URL': JSON.stringify(joinUrl(rootEnv.VITE_WRISTO_SSO_URL, 'login')),
      'import.meta.env.VITE_WRISTO_PADDLE_ENVIRONMENT': JSON.stringify(envValue(rootEnv, 'VITE_WRISTO_STUDIO_PADDLE_ENVIRONMENT', 'VITE_WRISTO_PADDLE_ENVIRONMENT')),
      'import.meta.env.VITE_WRISTO_PADDLE_CLIENT_TOKEN': JSON.stringify(envValue(rootEnv, 'VITE_WRISTO_STUDIO_PADDLE_CLIENT_TOKEN', 'VITE_WRISTO_PADDLE_CLIENT_TOKEN')),
      'import.meta.env.VITE_WRISTO_STUDIO_PADDLE_PRICE_MONTHLY': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_PADDLE_PRICE_MONTHLY || ''),
      'import.meta.env.VITE_WRISTO_STUDIO_PADDLE_PRICE_QUARTERLY': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_PADDLE_PRICE_QUARTERLY || ''),
      'import.meta.env.VITE_WRISTO_STUDIO_PADDLE_PRICE_SEMIANNUAL': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_PADDLE_PRICE_SEMIANNUAL || ''),
      'import.meta.env.VITE_WRISTO_STUDIO_PADDLE_PRICE_ANNUAL': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_PADDLE_PRICE_ANNUAL || ''),
      'import.meta.env.VITE_WRISTO_STUDIO_PADDLE_PRICE_PREMIUM_30D': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_PADDLE_PRICE_PREMIUM_30D || ''),
      'import.meta.env.VITE_WRISTO_STUDIO_URL': JSON.stringify(rootEnv.VITE_WRISTO_STUDIO_URL || 'https://studio.wristo.io'),
      'import.meta.env.VITE_WRISTO_STORE_URL': JSON.stringify(rootEnv.VITE_WRISTO_STORE_URL || 'https://wristo.io'),
    },
    optimizeDeps: { exclude: ['@ffmpeg/ffmpeg', '@ffmpeg/core'] },
    plugins: [
      vue(),
      searchPagesPlugin(rootEnv.VITE_WRISTO_STUDIO_URL || 'https://studio.wristo.io'),
      Components({
        // Test servers must not rewrite the developer's tracked component declarations.
        ...(mode === 'test' ? { dts: false } : {}),
        resolvers: [ElementPlusResolver({ importStyle: 'css' })],
      }),
      // removeConsolePlugin
    ],
    base: '/', // Ensure base URL is set to root
    resolve: {
      alias: {
        '@': path.resolve(__dirname, './src'),
        vue: 'vue/dist/vue.esm-bundler.js'
      }
    },
    server: {
      host: true,
      port: 3004,
      strictPort: true,
      proxy: {
        '/api': {
          target: 'http://127.0.0.1:1338',
          // target: 'https://api.garminface.com',
          changeOrigin: true,
          // rewrite: (path) => path.replace(/^\/api/, '')  // 如果后端不需要 /api 前缀，可以启用这行
        },
        '/wristo-api': {
          target: 'http://127.0.0.1:8088',
          // target: 'https://api.wristo.io',
          changeOrigin: true,
          rewrite: (path) => path.replace(/^\/wristo-api/, '/api')
        }
      },
    },
    assetsInclude: ['**/*.woff2'],
    build: {
      minify: 'terser',
      rollupOptions: {
        output: {
          manualChunks(id) {
            if (!id.includes('node_modules')) return
            if (/node_modules\/(vue|vue-router|pinia|pinia-plugin-persistedstate|@vueuse)\//.test(id)) return 'vue-vendor'
            if (id.includes('node_modules/fabric/')) return 'fabric'
          }
        }
      },
      terserOptions: {
        compress: {
          // drop_console: true,
          drop_debugger: true
        }
      }
    }
  }
})
