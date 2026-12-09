import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initAuth } from './lib/auth'
import './style.css'

// Anti « clickjacking » : l'app refuse de s'afficher dans le cadre d'un autre site
if (window.top !== window.self) {
  try { window.top.location = window.self.location.href } catch { document.documentElement.innerHTML = '' }
}
// Réglage « Réduire les animations »
try { if (localStorage.getItem('bs-calm') === '1') document.documentElement.classList.add('calm') } catch { /* rien */ }

initAuth().then(() => createApp(App).use(router).mount('#app'))
