import { createRouter, createWebHashHistory } from 'vue-router'
import PostsView from './views/PostsView.vue'
import MoiView from './views/MoiView.vue'
import AdminView from './views/AdminView.vue'
import ParentView from './views/ParentView.vue'
import LegalView from './views/LegalView.vue'

export default createRouter({
  history: createWebHashHistory(),
  routes: [
    { path: '/', name: 'posts', component: PostsView },
    { path: '/moi', name: 'moi', component: MoiView },
    { path: '/admin', name: 'admin', component: AdminView },
    { path: '/parent/:token', name: 'parent', component: ParentView, meta: { public: true } },
    { path: '/conditions', name: 'conditions', component: LegalView, meta: { public: true, tab: 'conditions' } },
    { path: '/confidentialite', name: 'confidentialite', component: LegalView, meta: { public: true, tab: 'confidentialite' } },
    { path: '/mentions', name: 'mentions', component: LegalView, meta: { public: true, tab: 'mentions' } },
    { path: '/:pathMatch(.*)*', redirect: '/' },
  ],
  scrollBehavior: () => ({ top: 0 }),
})
