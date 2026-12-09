<script setup>
import { ref, onMounted } from 'vue'
import { auth, signOut, changePassword, deleteMyAccount } from '../lib/auth'
import { myPosts, deletePost, remaining } from '../lib/bs'
import { DATA_END, canDownload } from '../lib/transition'
import ParentGate from '../components/ParentGate.vue'
import ExportButton from '../components/ExportButton.vue'
import InstallGuide from '../components/InstallGuide.vue'
import Countdown from '../components/Countdown.vue'

const posts = ref([]), loading = ref(true), error = ref('')
async function load() {
  try { posts.value = await myPosts() } catch (e) { error.value = e.message } finally { loading.value = false }
}
onMounted(load)

async function remove(p) {
  if (!confirm('Supprimer ce post maintenant ? Il disparaîtra pour tout le monde.')) return
  try { await deletePost(p.id); posts.value = posts.value.filter((x) => x.id !== p.id) } catch (e) { error.value = e.message }
}

const calm = ref((() => { try { return localStorage.getItem('bs-calm') === '1' } catch { return false } })())
function toggleCalm() {
  calm.value = !calm.value
  document.documentElement.classList.toggle('calm', calm.value)
  try { localStorage.setItem('bs-calm', calm.value ? '1' : '0') } catch { /* rien */ }
}

const pw = ref(''), pwMsg = ref(''), pwErr = ref('')
async function savePw() {
  pwMsg.value = ''; pwErr.value = ''
  try { await changePassword(pw.value); pw.value = ''; pwMsg.value = 'Mot de passe changé.' } catch (e) { pwErr.value = e.message }
}

const delStep = ref(0), delText = ref(''), delErr = ref('')
async function del() {
  delErr.value = ''
  try { await deleteMyAccount() } catch (e) { delErr.value = e.message }
}
const joined = (d) => (d ? new Date(d).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }) : '')
</script>

<template>
  <div class="moi">
    <section class="id">
      <div class="sil" role="img" aria-label="Photo de profil : aucune image"><span>No Image Available</span></div>
      <div>
        <p class="pseudo">{{ auth.me?.pseudo }}</p>
        <p class="muted small">Visible par toi seul · membre depuis le {{ joined(auth.me?.joined_at) }}</p>
        <p class="muted small">Espace : {{ auth.me?.space === 'minor' ? 'moins de 18 ans' : 'adultes' }}</p>
      </div>
    </section>

    <ParentGate v-if="auth.me?.needs_parent" />

    <section class="panel">
      <h2>Mes posts du jour</h2>
      <p v-if="loading" class="muted">Chargement…</p>
      <p v-else-if="error" class="error">{{ error }}</p>
      <p v-else-if="!posts.length" class="muted small">Aucun post en ligne. Tes posts restent 24 heures, puis disparaissent.</p>
      <article v-for="p in posts" :key="p.id" class="mine">
        <div class="head small"><span class="g">UID {{ p.uid_tag }}</span><span class="muted">disparaît dans {{ remaining(p.expires_at) }}</span></div>
        <p class="body">{{ p.body }}</p>
        <p v-if="p.hidden" class="small warn">Caché après plusieurs signalements, en attente de la modération.</p>
        <div class="head"><span class="m">♥ {{ p.likes }}</span><button class="link" @click="remove(p)">Supprimer</button></div>
      </article>
    </section>

    <section v-if="auth.me?.has_techcollect && canDownload" class="panel">
      <h2>Tes données TechCollect</h2>
      <p class="small">Ta collection, tes photos, ton Cercle et tes messages, dans un fichier ZIP. Disponible jusqu'au 1er janvier 2027 à 00:00.</p>
      <Countdown :to="DATA_END" />
      <ExportButton label="Télécharger mes données TechCollect" />
    </section>

    <section class="panel">
      <h2>Réglages</h2>
      <label class="check"><input type="checkbox" :checked="calm" @change="toggleCalm" /><span>Réduire les animations</span></label>
      <label>Nouveau mot de passe<input v-model="pw" type="password" autocomplete="new-password" /></label>
      <p v-if="pwMsg" class="ok">{{ pwMsg }}</p><p v-if="pwErr" class="error">{{ pwErr }}</p>
      <button class="btn ghost small" :disabled="!pw" @click="savePw">Changer le mot de passe</button>
      <details>
        <summary>Installer Backspace sur l'écran d'accueil</summary>
        <InstallGuide name="Backspace" />
      </details>
      <button class="btn ghost" @click="signOut">Se déconnecter</button>
    </section>

    <section class="panel">
      <h2>Supprimer mon compte</h2>
      <p class="small">Ton compte, tes posts, tes j'aime{{ auth.me?.has_techcollect ? ' et tes données TechCollect' : '' }} seront effacés pour toujours.</p>
      <button v-if="!delStep" class="btn ghost small" @click="delStep = 1">Supprimer mon compte…</button>
      <template v-else>
        <label>Écris SUPPRIMER pour confirmer<input v-model="delText" type="text" autocapitalize="characters" /></label>
        <p v-if="delErr" class="error">{{ delErr }}</p>
        <button class="btn danger" :disabled="delText.trim().toUpperCase() !== 'SUPPRIMER'" @click="del">Supprimer définitivement</button>
      </template>
    </section>

    <nav class="legal small">
      <RouterLink to="/conditions">Conditions</RouterLink> · <RouterLink to="/confidentialite">Confidentialité</RouterLink> · <RouterLink to="/mentions">Mentions légales</RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.moi { display: flex; flex-direction: column; gap: 16px; }
.id { display: flex; gap: 16px; align-items: center; }
.id p { margin: 0; }
.pseudo { font-size: 20px; font-weight: 700; }
.sil { flex: none; width: 96px; height: 96px; background: #8e8e93; position: relative; overflow: hidden; display: flex; align-items: flex-end; }
.sil::before { content: ''; position: absolute; width: 36px; height: 36px; border-radius: 50%; background: #000; top: 18px; left: 30px; }
.sil::after { content: ''; position: absolute; width: 74px; height: 52px; border-radius: 37px 37px 0 0; background: #000; bottom: -10px; left: 11px; }
.sil span { position: relative; z-index: 1; width: 100%; text-align: center; font: 700 9px/1.8 Arial, sans-serif; color: #fff; background: rgba(0, 0, 0, 0.55); }
.mine { border-top: 1px solid var(--line); padding-top: 10px; display: flex; flex-direction: column; gap: 6px; }
.head { display: flex; justify-content: space-between; align-items: center; gap: 8px; }
.body { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; }
.warn { color: var(--warn); margin: 0; }
details summary { cursor: pointer; color: var(--g); padding: 6px 0; }
details[open] summary { margin-bottom: 10px; }
.legal { text-align: center; color: var(--muted); }
.legal a { color: var(--muted); }
</style>
