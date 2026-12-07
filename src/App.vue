<script setup>
import { watch, computed, onMounted, onUnmounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { auth, reloadProfile } from './lib/auth'
import { loadNotices } from './lib/sos'
import ForbiddenScreen from './components/ForbiddenScreen.vue'
import PauseScreen from './components/PauseScreen.vue'
import NoticeSheet from './components/NoticeSheet.vue'
import { startInbox, stopInbox } from './lib/messages'
import { loadRelations, social } from './lib/social'
import BanScreen from './components/BanScreen.vue'
import AgeGate from './components/AgeGate.vue'
import BottomNav from './components/BottomNav.vue'
import { ui, prefs } from './lib/prefs'
import { takeOrigin } from './lib/morph'
import { ref } from 'vue'

const router = useRouter()
const route = useRoute()

// Redirige automatiquement à la connexion / déconnexion
// (on surveille seulement connecté / déconnecté, pas le renouvellement du jeton)
watch(() => !!auth.session, (loggedIn) => {
  if (!loggedIn) router.replace('/connexion')
  else if (route.name === 'auth') router.replace('/')
})

// Messages en direct et relations d'amitié dès qu'on est connecté
watch(() => auth.session?.user?.id, (uid) => {
  stopInbox()
  social.relations = []
  social.loaded = false
  if (uid) { startInbox(); loadRelations(); loadNotices() }
}, { immediate: true })

// Messages du modérateur et pause : vérifiés régulièrement et à chaque retour sur l'app
const pausedNow = computed(() => auth.pausedUntil && new Date(auth.pausedUntil) > new Date())
function poll() { if (auth.session) { loadNotices(); reloadProfile() } }
let pollTimer
onMounted(() => {
  pollTimer = setInterval(poll, 60000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && poll())
})
onUnmounted(() => clearInterval(pollTimer))
watch(() => ui.refreshKey, poll)

// Transition entre les pages : un voile de verre flou qui se dissipe (rien en mode opaque).
// Si la page s'ouvre depuis un bouton (← retour, 🛡️, 💬…), elle grandit depuis ce bouton.
const pageZoom = ref(null)
let veilTimer
watch(() => route.path + ':' + ui.refreshKey, () => {
  const o = takeOrigin()
  pageZoom.value = o ? { '--ox': `${o.rect.left + o.rect.width / 2}px`, '--oy': `${o.rect.top + o.rect.height / 2}px` } : null
  if (prefs.reduceGlass) return
  ui.veil++
  clearTimeout(veilTimer)
  veilTimer = setTimeout(() => (ui.veilOn = false), 450)
  ui.veilOn = true
})
</script>

<template>
  <ForbiddenScreen v-if="auth.forbidden" />
  <BanScreen v-else-if="auth.ban" />
  <PauseScreen v-else-if="auth.session && pausedNow" />
  <AgeGate v-else-if="auth.session && auth.profileLoaded && auth.birthYear == null" />
  <template v-else>
    <!-- Chaque page entre avec un léger fondu « verre » ; la clé change aussi quand on appuie sur Rafraîchir -->
    <RouterView v-slot="{ Component, route: r }">
      <div :key="r.path + ':' + ui.refreshKey" :class="pageZoom ? 'page-zoom' : 'page-in'" :style="pageZoom">
        <component :is="Component" />
      </div>
    </RouterView>
    <div v-if="ui.veilOn" :key="ui.veil" class="page-veil" aria-hidden="true" />
    <BottomNav v-if="auth.session && route.meta.tab" />
    <NoticeSheet v-if="auth.session" />
  </template>
</template>
