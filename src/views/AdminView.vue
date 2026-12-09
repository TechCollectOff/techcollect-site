<script setup>
import { ref, onMounted } from 'vue'
import { auth } from '../lib/auth'
import { adminReports, adminAuthorPosts, adminPost, adminBan, CAUSES, remaining } from '../lib/bs'

const rows = ref([]), loading = ref(true), error = ref(''), msg = ref('')
const others = ref({}), banFor = ref(null), banText = ref(''), banClient = ref(true)
const label = Object.fromEntries(CAUSES)

async function load() {
  error.value = ''
  try { rows.value = await adminReports() } catch (e) { error.value = e.message } finally { loading.value = false }
}
onMounted(load)

async function act(r, action) {
  msg.value = ''
  try { await adminPost(r.post_id, action); msg.value = action === 'delete' ? 'Post supprimé.' : 'Classé sans suite : le post est de nouveau visible.'; await load() } catch (e) { error.value = e.message }
}
async function showOthers(r) {
  if (others.value[r.post_id]) { others.value[r.post_id] = null; return }
  try { others.value[r.post_id] = await adminAuthorPosts(r.author) } catch (e) { error.value = e.message }
}
async function ban(r) {
  msg.value = ''; error.value = ''
  if (!banText.value.trim()) { error.value = 'Écris le message que la personne verra.'; return }
  try {
    await adminBan(r.author, banText.value.trim(), banClient.value)
    msg.value = `Compte ${r.author_pseudo} banni et supprimé.`; banFor.value = null; banText.value = ''; await load()
  } catch (e) { error.value = e.message }
}
const when = (d) => new Date(d).toLocaleString('fr-FR', { dateStyle: 'short', timeStyle: 'short' })
</script>

<template>
  <div v-if="!auth.me?.is_admin" class="panel"><p>Page réservée à la modération.</p></div>
  <div v-else class="modo">
    <h1 class="g">MODÉRATION</h1>
    <section class="panel small info">
      <p><b>Contenu grave</b> (menace, violence, pédocriminalité, apologie du terrorisme) : supprime le post, bannis le compte, puis signale-le sur <b>internet-signalement.gouv.fr</b> (PHAROS). Danger immédiat : <b>17</b>. Enfant en danger : <b>119</b>.</p>
    </section>
    <div class="bar small"><span class="muted">{{ rows.length }} post(s) signalé(s)</span><button class="link" @click="load">↻ Actualiser</button></div>
    <p v-if="msg" class="ok">{{ msg }}</p>
    <p v-if="error" class="error">{{ error }}</p>
    <p v-if="loading" class="muted">Chargement…</p>
    <p v-else-if="!rows.length" class="panel muted">Aucun signalement en attente.</p>

    <article v-for="r in rows" :key="r.post_id" class="panel">
      <div class="head small">
        <span class="g">UID {{ r.uid_tag }}</span>
        <span class="muted">{{ r.space === 'minor' ? 'Espace mineurs' : 'Espace adultes' }} · {{ new Date(r.expires_at) > new Date() ? 'expire dans ' + remaining(r.expires_at) : 'expiré, gardé pour décision' }}</span>
      </div>
      <p class="body">{{ r.body }}</p>
      <p class="small"><b class="m">{{ r.reports }} signalement(s)</b> : {{ r.causes.map((c) => label[c] || c).join(', ') }} · dernier le {{ when(r.last_report) }}</p>
      <p class="small muted">Auteur : <b class="who">{{ r.author_pseudo }}</b> ({{ r.author_age }} ans) · {{ r.author_posts_24h }} post(s) en 24 h<span v-if="r.hidden"> · caché pour tout l'espace</span><span v-if="r.removed"> · retiré par l'auteur</span></p>
      <div class="actions">
        <button class="btn small danger" @click="act(r, 'delete')">Supprimer le post</button>
        <button class="btn small ghost" @click="act(r, 'dismiss')">Classer sans suite</button>
        <button class="btn small ghost" @click="showOthers(r)">{{ others[r.post_id] ? 'Masquer' : 'Ses autres posts' }}</button>
        <button class="btn small ghost" @click="banFor = banFor === r.post_id ? null : r.post_id">Bannir…</button>
      </div>
      <ul v-if="others[r.post_id]" class="others small">
        <li v-for="o in others[r.post_id]" :key="o.id"><span class="muted">{{ when(o.created_at) }}</span> {{ o.body }}</li>
      </ul>
      <div v-if="banFor === r.post_id" class="ban">
        <label>Message affiché à la personne bannie<textarea v-model="banText" rows="3" maxlength="1000"></textarea></label>
        <label class="check"><input v-model="banClient" type="checkbox" /><span>Bloquer aussi sa connexion et son appareil</span></label>
        <p class="small muted">Le compte est supprimé, avec ses posts et ses données.</p>
        <button class="btn small danger" @click="ban(r)">Bannir {{ r.author_pseudo }}</button>
      </div>
    </article>
  </div>
</template>

<style scoped>
.modo { display: flex; flex-direction: column; gap: 14px; }
h1 { font-size: 20px; }
.info p { margin: 0; line-height: 1.5; }
.bar, .head { display: flex; justify-content: space-between; gap: 10px; flex-wrap: wrap; }
.body { margin: 0; white-space: pre-wrap; overflow-wrap: anywhere; border-left: 3px solid var(--m); padding-left: 10px; }
.panel p { margin: 0; }
.who { color: var(--warn); }
.actions { display: flex; flex-wrap: wrap; gap: 8px; }
.others { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
.ban { display: flex; flex-direction: column; gap: 10px; border-top: 1px solid var(--line); padding-top: 10px; }
</style>
