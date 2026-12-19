import vue from '@vitejs/plugin-vue'
import { build } from 'vite'
await build({ configFile: false, plugins: [vue()], resolve: {alias: {'@':process.cwd()+'/src'}}, mode: 'prod', build: { outDir: process.argv[2] || 'dist-palette', minify: false,
  rollupOptions: { input: 'palette-worker/index.html' } } })
