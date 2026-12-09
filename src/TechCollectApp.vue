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
import TopNav from './components/TopNav.vue'
import AgeLock from './components/AgeLock.vue'
import TermsSheet from './components/TermsSheet.vue'
import FarewellSheet from './components/FarewellSheet.vue'
import { ui } from './lib/prefs'
import { settings, loadSettings } from './lib/settings'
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

// Transition entre les pages : léger fondu ; si la page s'ouvre depuis un bouton (← retour, 💬…),
// elle grandit depuis ce bouton (seulement transform et opacity : léger pour tous les appareils)
const pageZoom = ref(null)
watch(() => route.path + ':' + ui.refreshKey, () => {
  const o = takeOrigin()
  pageZoom.value = o ? { '--ox': `${o.rect.left + o.rect.width / 2}px`, '--oy': `${o.rect.top + o.rect.height / 2}px` } : null
})

// Réglages de l'admin (vérification de l'âge, version des conditions)
loadSettings()
watch(() => ui.refreshKey, loadSettings)
// Étagère, Brocante, Cercle : fermés tant que l'âge n'est pas vérifié (si la vérification est activée)
const ageLocked = computed(() => settings.age_check_enabled && route.meta.social && auth.profileLoaded && !auth.ageVerified && !auth.isAdmin)
// Conditions à accepter (nouveau compte, ou nouvelle version)
const termsPending = computed(() => auth.session && auth.profileLoaded && settings.loaded && auth.termsVersion != null
  && auth.termsVersion < settings.terms_version && route.name !== 'terms')
// Message d'adieu : à chaque ouverture de TechCollect (une fois par chargement)
const farewell = ref(true)
</script>

<template>
  <ForbiddenScreen v-if="auth.forbidden" />
  <BanScreen v-else-if="auth.ban" />
  <PauseScreen v-else-if="auth.session && pausedNow" />
  <AgeGate v-else-if="auth.session && auth.profileLoaded && auth.birthYear == null" />
  <template v-else>
    <TopNav v-if="auth.session" />
    <!-- La clé change aussi quand on appuie sur Rafraîchir -->
    <AgeLock v-if="ageLocked" />
    <RouterView v-else v-slot="{ Component, route: r }">
      <div :key="r.path + ':' + ui.refreshKey" :class="pageZoom ? 'page-zoom' : 'page-in'" :style="pageZoom">
        <component :is="Component" />
      </div>
    </RouterView>
    <TermsSheet v-if="termsPending" />
    <NoticeSheet v-if="auth.session" />
    <FarewellSheet v-if="farewell && route.name !== 'backspace'" @close="farewell = false" />
  </template>
</template>
