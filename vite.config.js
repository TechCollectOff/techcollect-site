import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

// base relative : fonctionne sur GitHub Pages quel que soit le nom du dépôt
export default defineConfig({
  plugins: [vue()],
  base: './',
  // Cibles navigateurs : le build ajoute lui-même -webkit-backdrop-filter pour Safari
  // (écrire les deux à la main faisait supprimer la version standard, et Chrome n'avait plus de flou)
  build: { cssTarget: ['chrome100', 'edge100', 'firefox103', 'safari15', 'ios15'] },
})
