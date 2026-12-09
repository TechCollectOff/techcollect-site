<script setup>
// Barre de navigation globale, façon apple.com : liens au centre sur ordinateur,
// menu déroulant plein écran sur téléphone. Opaque, sans flou : légère pour tous les appareils.
import { computed, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { auth } from '../lib/auth'
import { inbox, totalUnread } from '../lib/messages'
import { social } from '../lib/social'
import { ui } from '../lib/prefs'
import RefreshButton from './RefreshButton.vue'
import { ref } from 'vue'
import { openReportsCount } from '../lib/reports'
import { openSosCount } from '../lib/sos'

// Signalements et SOS en attente (admin)
const adminCount = ref(0)
watch([() => auth.isAdmin, () => ui.refreshKey], async ([a]) => {
  if (!a) return
  try { adminCount.value = (await openReportsCount()) + (await openSosCount()) } catch { /* rien */ }
}, { immediate: true })

const route = useRoute()
const router = useRouter()
const links = [
  { path: '/', label: 'Collection' },
  { path: '/etagere', label: 'Étagère' },
  { path: '/brocante', label: 'Brocante' },
  { path: '/cercle', label: 'Cercle' },
  { path: '/backspace', label: 'Projet Backspace', special: true },
]
const badge = computed(() => {
  inbox.version // dépendance réactive
  return totalUnread() + social.relations.filter((r) => r.incoming && r.status === 'pending').length
})
const active = (p) => (p === '/' ? route.path === '/' : route.path.startsWith(p))
function go(p) { ui.menuOpen = false; if (route.path !== p) router.push(p) }
watch(() => route.fullPath, () => (ui.menuOpen = false))
</script>

<template>
  <header class="gnav" :class="{ open: ui.menuOpen }">
    <nav class="inner" aria-label="Navigation principale">
      <a class="logo" href="#/" aria-label="TechCollect, accueil" @click.prevent="go('/')">
        <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="2" /><rect x="13.5" y="3.5" width="7" height="7" rx="2" /><rect x="3.5" y="13.5" width="7" height="7" rx="2" /><rect x="13.5" y="13.5" width="7" height="7" rx="3.5" /></svg>
        <span>TechCollect</span>
      </a>
      <ul class="links">
        <li v-for="l in links" :key="l.path">
          <a :href="`#${l.path}`" :class="{ on: active(l.path), bs: l.special }" :aria-current="active(l.path) ? 'page' : undefined" @click.prevent="go(l.path)">
            {{ l.label }}<em v-if="l.path === '/cercle' && badge">{{ badge }}</em>
          </a>
        </li>
      </ul>
      <div class="tools">
        <a v-if="auth.isAdmin" class="ico" href="#/admin" title="Administration" aria-label="Administration" @click.prevent="go('/admin')">
          <svg viewBox="0 0 24 24"><path d="M12 3l7 3v5c0 4.6-3 8.4-7 10-4-1.6-7-5.4-7-10V6z" /></svg>
          <em v-if="adminCount" class="dot" />
        </a>
        <a class="ico" href="#/parametres" :class="{ on: active('/parametres') }" title="Réglages" aria-label="Réglages" @click.prevent="go('/parametres')">
          <svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="3.2" /><path d="M19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 0 1-1.9 1.1l-.3 2h-3.6l-.3-2a7 7 0 0 1-1.9-1.1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 0 1 0-2.9L3 9.3l1.8-3.1 1.9.7a7 7 0 0 1 1.9-1.1l.3-2h3.6l.3 2a7 7 0 0 1 1.9 1.1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 0 1 0 2.9z" /></svg>
        </a>
        <RefreshButton />
        <button class="ico burger" :aria-expanded="ui.menuOpen" aria-label="Menu" @click="ui.menuOpen = !ui.menuOpen">
          <span /><span />
          <em v-if="badge && !ui.menuOpen" class="dot" />
        </button>
      </div>
    </nav>

    <!-- Menu plein écran sur téléphone -->
    <Transition name="menu">
      <div v-if="ui.menuOpen" class="menu">
        <a v-for="(l, i) in links" :key="l.path" :href="`#${l.path}`" :style="{ '--i': i }" :class="{ on: active(l.path), bs: l.special }" @click.prevent="go(l.path)">
          {{ l.label }}<em v-if="l.path === '/cercle' && badge">{{ badge }}</em>
        </a>
        <div class="small" :style="{ '--i': links.length }">
          <a href="#/parametres" @click.prevent="go('/parametres')">Réglages</a>
          <a v-if="auth.isAdmin" href="#/admin" @click.prevent="go('/admin')">Administration</a>
          <a href="#/conditions" @click.prevent="go('/conditions')">Conditions</a>
          <a href="#/confidentialite" @click.prevent="go('/confidentialite')">Confidentialité</a>
        </div>
      </div>
    </Transition>
  </header>
</template>

<style scoped>
.gnav {
  position: sticky; top: 0; z-index: 30; height: calc(var(--nav-h) + env(safe-area-inset-top));
  padding-top: env(safe-area-inset-top);
  background: var(--nav-bg); border-bottom: 1px solid var(--line-soft);
}
.gnav.open { border-bottom-color: transparent; }
.inner { max-width: 1024px; height: var(--nav-h); margin: 0 auto; padding: 0 16px; display: flex; align-items: center; gap: 8px; }
.logo { display: flex; align-items: center; gap: 8px; color: var(--text); text-decoration: none; font-weight: 600; font-size: 17px; letter-spacing: -0.02em; flex-shrink: 0; }
.logo svg { width: 20px; height: 20px; fill: var(--text); }
.links { flex: 1; display: flex; justify-content: center; gap: 4px; list-style: none; margin: 0; padding: 0; }
.links a {
  position: relative; display: block; padding: 6px 14px; color: var(--text); opacity: 0.8; text-decoration: none;
  font-size: 13px; letter-spacing: -0.01em; border-radius: 980px;
}
.links a:hover { opacity: 1; }
.links a.on { opacity: 1; font-weight: 600; }
.links a.bs, .menu > a.bs { color: var(--danger); opacity: 1; }
.links em, .menu em {
  display: inline-block; margin-left: 5px; min-width: 16px; height: 16px; padding: 0 4px; border-radius: 99px; vertical-align: 1px;
  background: var(--danger); color: #fff; font-size: 10px; font-style: normal; font-weight: 700; line-height: 16px; text-align: center;
}
.tools { display: flex; align-items: center; gap: 2px; margin-left: auto; }
.ico {
  position: relative; width: 36px; height: 36px; border-radius: 50%; display: inline-flex; align-items: center; justify-content: center;
  color: var(--text); opacity: 0.85; background: transparent; border: 0; cursor: pointer; padding: 0;
}
.ico:hover, .ico.on { opacity: 1; background: var(--chip); }
.ico svg { width: 18px; height: 18px; fill: none; stroke: currentColor; stroke-width: 1.7; stroke-linejoin: round; }
.burger { display: none; flex-direction: column; gap: 6px; }
.burger span { display: block; width: 17px; height: 1.5px; background: currentColor; border-radius: 2px; transition: transform 0.3s cubic-bezier(0.3, 0.9, 0.3, 1); }
.open .burger span:first-child { transform: translateY(3.75px) rotate(45deg); }
.open .burger span:last-child { transform: translateY(-3.75px) rotate(-45deg); }
.dot { position: absolute; top: 7px; right: 6px; width: 8px; height: 8px; border-radius: 50%; background: var(--danger); }

.menu {
  position: fixed; left: 0; right: 0; top: calc(var(--nav-h) + env(safe-area-inset-top)); bottom: 0; z-index: 29;
  background: var(--nav-bg); padding: 18px 40px 40px; display: flex; flex-direction: column; gap: 6px; overflow-y: auto;
}
.menu > a { color: var(--text); text-decoration: none; font-size: 28px; font-weight: 600; letter-spacing: -0.02em; padding: 6px 0; opacity: 0.9; }
.menu > a.on { color: var(--accent-2); }
.menu .small { display: flex; flex-direction: column; gap: 12px; margin-top: 26px; }
.menu .small a { color: var(--muted); text-decoration: none; font-size: 17px; }
/* Les liens apparaissent l'un après l'autre */
.menu-enter-active { transition: opacity 0.25s ease; }
.menu-leave-active { transition: opacity 0.18s ease; }
.menu-enter-from, .menu-leave-to { opacity: 0; }
.menu-enter-active > * { animation: menu-in 0.4s cubic-bezier(0.2, 0.8, 0.2, 1) both; animation-delay: calc(var(--i, 0) * 0.04s); }
@keyframes menu-in { from { opacity: 0; transform: translateY(-10px); } to { opacity: 1; transform: none; } }

@media (max-width: 833px) {
  .links { display: none; }
  .burger { display: inline-flex; }
}
@media (min-width: 834px) { .menu { display: none; } }
</style>
