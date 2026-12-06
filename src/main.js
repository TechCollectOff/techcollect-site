import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import { initAuth } from './lib/auth'
import './style.css'

// On restaure la session avant d'afficher la première page
initAuth().then(() => {
  createApp(App).use(router).mount('#app')
})
