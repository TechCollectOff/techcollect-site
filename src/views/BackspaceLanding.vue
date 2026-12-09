<script setup>
// Page affichée à l'adresse de TechCollect après sa fermeture (10 décembre 2026, 00:00)
// En attendant l'ouverture de Backspace : connexion avec son compte et téléchargement des données TechCollect.
import { ref, onMounted } from 'vue'
import { auth, signIn, signOut } from '../lib/auth'
import { DATA_END, canDownload } from '../lib/transition'
import Countdown from '../components/Countdown.vue'
import ExportButton from '../components/ExportButton.vue'
import InstallGuide from '../components/InstallGuide.vue'

const email = ref('')
const password = ref('')
const busy = ref(false)
const error = ref('')

async function login() {
  busy.value = true
  error.value = ''
  try { await signIn(email.value, password.value) } catch (e) { error.value = e.message }
  busy.value = false
}

// Nom, icône et couleurs de l'app installée : ceux de Backspace
function setHead() {
  document.title = 'Backspace'
  const set = (sel, make, attrs) => {
    let el = document.head.querySelector(sel)
    if (!el) { el = document.createElement(make); document.head.appendChild(el) }
    for (const [k, v] of Object.entries(attrs)) el.setAttribute(k, v)
  }
  set('meta[name="theme-color"]', 'meta', { name: 'theme-color', content: '#000000' })
  set('meta[name="apple-mobile-web-app-status-bar-style"]', 'meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' })
  set('meta[name="apple-mobile-web-app-title"]', 'meta', { name: 'apple-mobile-web-app-title', content: 'Backspace' })
  set('meta[name="mobile-web-app-capable"]', 'meta', { name: 'mobile-web-app-capable', content: 'yes' })
  set('link[rel="apple-touch-icon"]', 'link', { rel: 'apple-touch-icon', href: './backspace-180.png' })
  set('link[rel="icon"]', 'link', { rel: 'icon', type: 'image/png', href: './backspace-192.png' })
  set('link[rel="manifest"]', 'link', { rel: 'manifest', href: './backspace.webmanifest' })
  document.documentElement.classList.add('bs')
}
onMounted(setHead)
</script>

<template>
  <div class="bs-root">
    <div class="scan" aria-hidden="true" />
    <main class="wrap">
      <header class="top">
        <span class="mark" aria-hidden="true">⌫</span>
        <span class="name">BACKSPACE</span>
        <span class="status">// EN CONSTRUCTION</span>
      </header>

      <section class="bs-hero">
        <p class="prompt">&gt; techcollect.exe <span class="ok">terminé</span></p>
        <h1 class="glitch" data-text="BACKSPACE">BACKSPACE</h1>
        <p class="tag">Le réseau social qui efface ton identité.</p>
        <p class="lead">TechCollect a fermé ses portes. Backspace arrive bientôt à cette adresse : anonyme, éphémère, sans profil ni abonné.</p>
      </section>

      <section class="panel">
        <h2><span class="idx">01</span> Ton compte est conservé</h2>
        <p>Tu te connecteras à Backspace avec le même mail et le même mot de passe que sur TechCollect.</p>
      </section>

      <section class="panel">
        <h2><span class="idx">02</span> Tes données TechCollect</h2>
        <template v-if="canDownload">
          <p>Télécharge ta collection, tes photos, ton Cercle et tes messages avant la fin du compte à rebours.</p>
          <Countdown :to="DATA_END" />
          <div v-if="auth.session" class="me">
            <p>Connecté : <b>{{ auth.pseudo || auth.session.user.email }}</b></p>
            <ExportButton label="Télécharger mes données TechCollect" />
            <button class="link" @click="signOut()">Se déconnecter</button>
          </div>
          <form v-else class="login" @submit.prevent="login">
            <label>Mail<input v-model="email" type="email" autocomplete="email" required /></label>
            <label>Mot de passe<input v-model="password" type="password" autocomplete="current-password" required /></label>
            <p v-if="error" class="err">{{ error }}</p>
            <button class="btn-bs" :disabled="busy">{{ busy ? 'Connexion…' : 'Se connecter' }}</button>
          </form>
        </template>
        <p v-else>Le téléchargement des données TechCollect est terminé depuis le 1er janvier 2027.</p>
      </section>

      <section class="panel">
        <h2><span class="idx">03</span> Réinstalle l'app</h2>
        <p>Si TechCollect est sur ton écran d'accueil, remplace-le par Backspace pour avoir la nouvelle icône.</p>
        <InstallGuide name="Backspace" />
      </section>

      <footer class="foot">
        <p>Merci aux testeurs et à tous ceux qui ont fait vivre TechCollect.</p>
      </footer>
    </main>
  </div>
</template>

<style scoped>
.bs-root {
  --text: #e8f5ee; --muted: #7d8f86; --chip: #10201a; --panel: #0b1712; --bg: #0b1712; --ok: #00ff9c;
  --g: #00ff9c; --m: #ff2bd6;
  position: relative; min-height: 100dvh; background: #000; color: var(--text);
  font-family: ui-monospace, 'SF Mono', Menlo, Consolas, 'DejaVu Sans Mono', 'Liberation Mono', monospace;
  padding: env(safe-area-inset-top) 0 env(safe-area-inset-bottom);
}
.scan { position: fixed; inset: 0; pointer-events: none; background: repeating-linear-gradient(0deg, rgba(255, 255, 255, 0.03) 0 1px, transparent 1px 3px); }
.wrap { position: relative; max-width: 720px; margin: 0 auto; padding: 18px 18px 60px; display: flex; flex-direction: column; gap: 22px; }
.top { display: flex; align-items: center; gap: 10px; font-size: 13px; letter-spacing: 0.12em; }
.mark { color: var(--g); font-size: 22px; }
.name { font-weight: 700; }
.status { margin-left: auto; color: var(--m); }
.bs-hero { display: flex; flex-direction: column; gap: 12px; padding: 30px 0 10px; }
.prompt { margin: 0; color: var(--muted); font-size: 14px; }
.ok { color: var(--g); }
h1 { margin: 0; font-size: clamp(3rem, 14vw, 6rem); line-height: 0.95; letter-spacing: 0.02em; }
.tag { margin: 0; color: var(--g); font-size: 18px; }
.lead { margin: 0; line-height: 1.55; color: var(--text); opacity: 0.85; }
.glitch { position: relative; }
.glitch::before, .glitch::after { content: attr(data-text); position: absolute; inset: 0; opacity: 0; }
.glitch::before { color: var(--m); animation: gl1 2.6s steps(1) infinite; clip-path: inset(0 0 55% 0); }
.glitch::after { color: var(--g); animation: gl2 3.1s steps(1) infinite; clip-path: inset(55% 0 0 0); }
@keyframes gl1 { 0%, 86%, 95%, 100% { opacity: 0; transform: none; } 88% { opacity: 0.9; transform: translate(-4px, 1px); } 92% { opacity: 0.9; transform: translate(3px, -1px); } }
@keyframes gl2 { 0%, 80%, 88%, 100% { opacity: 0; transform: none; } 82% { opacity: 0.9; transform: translate(4px, 0); } 85% { opacity: 0.9; transform: translate(-3px, 1px); } }
.panel { border: 1px solid #16362a; background: var(--panel); padding: 18px; display: flex; flex-direction: column; gap: 12px; }
h2 { margin: 0; font-size: 17px; letter-spacing: 0.04em; text-transform: uppercase; }
.idx { color: var(--g); margin-right: 8px; }
.panel p { margin: 0; line-height: 1.5; }
.me { display: flex; flex-direction: column; align-items: center; gap: 10px; }
.login { display: flex; flex-direction: column; gap: 12px; }
.login label { display: flex; flex-direction: column; gap: 6px; font-size: 13px; color: var(--muted); }
.login input { background: #000; border: 1px solid #1f4a39; color: var(--text); padding: 12px; font: inherit; font-size: 16px; border-radius: 0; }
.login input:focus { outline: none; border-color: var(--g); }
.err { color: #ff5a7a; font-size: 14px; }
.btn-bs, .me :deep(.btn) {
  background: var(--g); color: #000; border: 0; padding: 13px 18px; font: inherit; font-weight: 700; letter-spacing: 0.06em;
  text-transform: uppercase; cursor: pointer; border-radius: 0;
}
.btn-bs:disabled, .me :deep(.btn:disabled) { opacity: 0.5; }
.link { background: none; border: 0; color: var(--muted); font: inherit; font-size: 14px; text-decoration: underline; cursor: pointer; }
.panel :deep(.part) { border-radius: 0; border: 1px solid #16362a; background: #000; }
.panel :deep(.part b) { color: var(--g); }
.panel :deep(.seg) { border-radius: 0; }
.panel :deep(.seg button) { border-radius: 0; color: var(--text); font-family: inherit; }
.panel :deep(.seg button.on) { background: var(--g); color: #000; box-shadow: none; }
.foot { color: var(--muted); font-size: 13px; text-align: center; }
@media (prefers-reduced-motion: reduce) { .glitch::before, .glitch::after { animation: none; } }
</style>
