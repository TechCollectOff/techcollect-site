import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base relative : fonctionne sur GitHub Pages quel que soit le nom du dépôt
export default defineConfig({
  plugins: [vue()],
  base: './',
  build: { outDir: 'docs', emptyOutDir: true, cssTarget: ['chrome100', 'edge100', 'firefox103', 'safari15', 'ios15'] },
})
