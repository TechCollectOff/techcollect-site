import { createRouter, createWebHashHistory } from 'vue-router'
import { auth } from './lib/auth'
import AuthView from './views/AuthView.vue'
import HomeView from './views/HomeView.vue'
import AddDeviceView from './views/AddDeviceView.vue'
import ManageView from './views/ManageView.vue'
import ChangesView from './views/ChangesView.vue'
import WrappedView from './views/WrappedView.vue'
import BrocanteView from './views/BrocanteView.vue'
import CircleView from './views/CircleView.vue'
import FriendView from './views/FriendView.vue'
import ChatView from './views/ChatView.vue'
import AdminView from './views/AdminView.vue'
import PrivacyView from './views/PrivacyView.vue'
import SettingsView from './views/SettingsView.vue'
import ShelfView from './views/ShelfView.vue'
import TermsView from './views/TermsView.vue'
import VerifyView from './views/VerifyView.vue'
import ParentView from './views/ParentView.vue'
import BackspaceView from './views/BackspaceView.vue'

// Historique en hash (#/) : indispensable sur GitHub Pages, qui ne gère pas les routes côté serveur
const router = createRouter({
  history: createWebHashHistory(),
  scrollBehavior: () => ({ top: 0 }),
  routes: [
    { path: '/', name: 'home', component: HomeView, meta: { requiresAuth: true, tab: true } },
    { path: '/ajouter', name: 'add', component: AddDeviceView, meta: { requiresAuth: true } },
    { path: '/gerer', name: 'manage', component: ManageView, meta: { requiresAuth: true } },
    { path: '/changements', name: 'changes', component: ChangesView, meta: { requiresAuth: true } },
    { path: '/wrapped', name: 'wrapped', component: WrappedView, meta: { requiresAuth: true } },
    { path: '/brocante', name: 'brocante', component: BrocanteView, meta: { requiresAuth: true, tab: true, social: true } },
    { path: '/cercle', name: 'circle', component: CircleView, meta: { requiresAuth: true, tab: true, social: true } },
    { path: '/ami/:id', name: 'friend', component: FriendView, meta: { requiresAuth: true, social: true } },
    { path: '/messages/:id', name: 'chat', component: ChatView, meta: { requiresAuth: true, social: true } },
    { path: '/admin', name: 'admin', component: AdminView, meta: { requiresAuth: true } },
    { path: '/etagere', name: 'shelf', component: ShelfView, meta: { requiresAuth: true, tab: true, social: true } },
    { path: '/parametres', name: 'settings', component: SettingsView, meta: { requiresAuth: true, tab: true } },
    { path: '/confidentialite', name: 'privacy', component: PrivacyView },
    { path: '/conditions', name: 'terms', component: TermsView },
    { path: '/verifier', name: 'verify', component: VerifyView, meta: { requiresAuth: true } },
    { path: '/parent/:token', name: 'parent', component: ParentView },
    { path: '/backspace', name: 'backspace', component: BackspaceView },
    { path: '/connexion', name: 'auth', component: AuthView },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
})

router.beforeEach((to) => {
  if (to.meta.requiresAuth && !auth.session) return { name: 'auth' }
  if (to.name === 'auth' && auth.session) return { name: 'home' }
})

export default router
