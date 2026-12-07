import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initAuth } from './lib/auth'
import './style.css'
import { applyPrefs } from './lib/prefs'
import './lib/morph' // animations des boutons et des panneaux

// Anti « clickjacking » : l'app refuse de s'afficher dans le cadre d'un autre site
if (window.top !== window.self) {
  try { window.top.location = window.self.location.href } catch { document.documentElement.innerHTML = '' }
}

// Thème clair ou sombre, verre ou opaque, réfraction réelle sur Chromium (voir lib/prefs.js)
applyPrefs()

// On restaure la session avant d'afficher la première page
initAuth().then(() => {
  createApp(App).use(router).mount('#app')
})
