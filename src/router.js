import { createRouter, createWebHashHistory } from 'vue-router'
import { auth } from './lib/auth'
import AuthView from './views/AuthView.vue'
import HomeView from './views/HomeView.vue'
import AddDeviceView from './views/AddDeviceView.vue'

// Historique en hash (#/) : indispensable sur GitHub Pages, qui ne gère pas les routes côté serveur
const router = createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { requiresAuth: true } },
    { path: '/ajouter', name: 'add', component: AddDeviceView, meta: { requiresAuth: true } },
    { path: '/connexion', name: 'auth', component: AuthView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !auth.session) return { name: 'auth' }
  if (to.name === 'auth' && auth.session) return { name: 'home' }
})

export default router
