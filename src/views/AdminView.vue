<script setup>
import { ref, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import { auth } from '../lib/auth'
import { listUsers, listBans, banUser, deletePost } from '../lib/admin'
import { listReports, closeReports, reasonLabel } from '../lib/reports'
import { pseudosFor } from '../lib/social'
import { photoUrl } from '../lib/devices'
import { supabase } from '../lib/supabase'
import RefreshButton from '../components/RefreshButton.vue'

const router = useRouter()
const route = useRoute()
const users = ref([])
const bans = ref([])
const query = ref('')
const group = ref('all')
const error = ref('')
const loading = ref(true)
const target = ref(null)   // utilisateur en cours de bannissement
const message = ref('')
const confirm = ref(false)
const busy = ref(false)
const notice = ref('')

// ---------- Signalements (espace moins de 18 ans) ----------
const reports = ref([])
const reportNames = ref({})
const reportPosts = ref({})   // device_id -> appareil encore en ligne
const reportPhotos = ref({})
const reportsError = ref('')
const openQuote = ref(null)

async function loadReports() {
  reportsError.value = ''
  try {
    const list = await listReports('open')
    reports.value = list
    reportNames.value = await pseudosFor(list.flatMap((r) => [r.reporter, r.target_user]))
    const ids = [...new Set(list.map((r) => r.device_id).filter(Boolean))]
    if (ids.length) {
      const { data } = await supabase.from('devices').select('*').in('id', ids)
      reportPosts.value = Object.fromEntries((data ?? []).map((d) => [d.id, d]))
      for (const d of data ?? []) if (d.photo_path) photoUrl(d.photo_path).then((u) => (reportPhotos.value[d.id] = u))
    }
  } catch (e) { reportsError.value = e.message }
}
// Nombre de signalements par post (3 personnes = post masqué automatiquement)
const countFor = (deviceId) => reports.value.filter((r) => r.device_id === deviceId).length

async function closeReport(r) {
  try {
    await closeReports([r.id])
    reports.value = reports.value.filter((x) => x.id !== r.id)
  } catch (e) { reportsError.value = e.message }
}
async function deleteReportedPost(r) {
  const d = reportPosts.value[r.device_id]
  if (!d) return
  try {
    const same = reports.value.filter((x) => x.device_id === r.device_id).map((x) => x.id)
    await closeReports(same)
    await deletePost(d)
    reports.value = reports.value.filter((x) => x.device_id !== r.device_id)
    notice.value = 'Post supprimé et signalements classés.'
  } catch (e) { reportsError.value = e.message }
}
function banFromReport(r) {
  const u = users.value.find((x) => x.id === r.target_user)
  if (u) openBan(u)
}

const TEMPLATES = [
  'Publication de contenus inappropriés dans la Brocante.',
  'Harcèlement ou insultes envers d\'autres collectionneurs.',
  'Spam ou faux appareils publiés en masse.',
  'Tentative d\'arnaque lors d\'une vente.',
]

async function load() {
  loading.value = true
  try {
    ;[users.value, bans.value] = await Promise.all([listUsers(), listBans()])
  } catch (e) { error.value = e.message }
  loading.value = false
  if (route.query.user) {
    const u = users.value.find((x) => x.id === route.query.user)
    router.replace({ query: {} })
    if (u) openBan(u)
  }
}
onMounted(() => { load(); loadReports() })

const filtered = computed(() => {
  const q = query.value.trim().toLowerCase()
  return users.value.filter((u) => (!q || u.pseudo.toLowerCase().includes(q)) && (group.value === 'all' || u.age_group === group.value || (group.value === 'none' && !u.age_group)))
})
const stats = computed(() => ({
  users: users.value.length,
  devices: users.value.reduce((t, u) => t + Number(u.devices), 0),
  brocante: users.value.reduce((t, u) => t + Number(u.in_brocante), 0),
}))

function openBan(u) {
  target.value = u
  message.value = ''
  confirm.value = false
  notice.value = ''
}

async function doBan() {
  if (!message.value.trim()) { notice.value = 'Écris le message qui s\'affichera sur son écran.'; return }
  if (!confirm.value) { confirm.value = true; return }
  busy.value = true
  try {
    await banUser(target.value.id, message.value.trim())
    notice.value = `${target.value.pseudo} a été banni. Son compte et toutes ses données ont été supprimés.`
    target.value = null
    await load()
  } catch (e) { notice.value = e.message } finally { busy.value = false }
}

const date = (iso) => new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' })
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="router.push('/')">←</button>
      <span class="title">🛡️ Administration</span>
      <RefreshButton />
    </header>

    <main class="content">
      <p v-if="!auth.isAdmin" class="card error">Cette page est réservée aux administrateurs.</p>
      <template v-else>
        <p v-if="notice" class="card notice">{{ notice }}</p>
        <p v-if="error" class="error">{{ error }}</p>

        <p class="muted small-note">Tu vois les comptes de tous les âges et les posts en brocante des deux espaces, pour la modération. Comme tout le monde, tu ne peux écrire qu'aux amis de ton espace d'âge.</p>
        <section class="stats">
          <div class="card"><strong>{{ stats.users }}</strong><span class="muted">comptes</span></div>
          <div class="card"><strong>{{ stats.devices }}</strong><span class="muted">appareils</span></div>
          <div class="card"><strong>{{ stats.brocante }}</strong><span class="muted">en brocante</span></div>
        </section>

        <section>
          <h2>🚩 Signalements des moins de 18 ans <span v-if="reports.length" class="count">{{ reports.length }}</span></h2>
          <p v-if="reportsError" class="error">{{ reportsError }}</p>
          <p v-else-if="!reports.length" class="card muted">Aucun signalement en attente.</p>
          <ul v-else class="list card reports">
            <li v-for="r in reports" :key="r.id">
              <img v-if="reportPhotos[r.device_id]" :src="reportPhotos[r.device_id]" class="rthumb" alt="" />
              <span v-else class="rthumb ph">{{ reasonLabel(r.reason).icon }}</span>
              <div class="grow">
                <strong>{{ reasonLabel(r.reason).icon }} {{ reasonLabel(r.reason).label }}</strong>
                <small class="muted">
                  {{ reportNames[r.reporter] }} a signalé {{ r.device_id || r.device_label ? 'le post' : 'le compte' }}
                  <b>{{ r.device_label ? `« ${r.device_label} » de ` : '' }}{{ reportNames[r.target_user] }}</b>
                  · {{ date(r.created_at) }}
                  <template v-if="r.device_label && !reportPosts[r.device_id]"> · post supprimé ou retiré de la brocante</template>
                  <template v-else-if="r.device_id && countFor(r.device_id) >= 3"> · masqué automatiquement ({{ countFor(r.device_id) }} signalements)</template>
                </small>
                <p v-if="r.details">« {{ r.details }} »</p>
                <button v-if="r.quoted" class="link" @click="openQuote = openQuote === r.id ? null : r.id">{{ openQuote === r.id ? 'Masquer' : 'Voir' }} les messages joints</button>
                <pre v-if="openQuote === r.id" class="quoted">{{ r.quoted }}</pre>
                <div class="ractions">
                  <button v-if="reportPosts[r.device_id]" class="btn small danger" @click="deleteReportedPost(r)">🗑️ Supprimer le post</button>
                  <button class="btn small danger" @click="banFromReport(r)">🚫 Bannir {{ reportNames[r.target_user] }}</button>
                  <button class="btn small" @click="closeReport(r)">✓ Classer</button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <section>
          <h2>Utilisateurs</h2>
          <div class="filters">
            <input v-model="query" type="search" placeholder="🔍 Chercher un pseudo…" />
            <select v-model="group">
              <option value="all">Tous les âges</option>
              <option value="minor">Moins de 18 ans</option>
              <option value="adult">18 ans et plus</option>
              <option value="none">Âge non renseigné</option>
            </select>
          </div>
          <p v-if="loading" class="muted">Chargement…</p>
          <ul v-else class="list card">
            <li v-for="u in filtered" :key="u.id">
              <Avatar :name="u.pseudo" :size="36" />
              <div class="grow">
                <strong>{{ u.pseudo }}</strong>
                <span v-if="u.is_admin" class="tag">Admin</span>
                <span class="tag" :class="u.age_group || 'none'">{{ u.age_group === 'minor' ? `Moins de 18 ans · ${u.age} ans` : u.age_group === 'adult' ? `Adulte · ${u.age} ans` : 'Âge non renseigné' }}</span>
                <small class="muted">Inscrit le {{ date(u.created_at) }} · {{ u.devices }} appareil{{ u.devices > 1 ? 's' : '' }} · {{ u.in_brocante }} en brocante</small>
              </div>
              <button v-if="!u.is_admin" class="btn small danger" @click="openBan(u)">Bannir</button>
            </li>
          </ul>
        </section>

        <section v-if="bans.length">
          <h2>Bannissements récents</h2>
          <ul class="list card">
            <li v-for="b in bans" :key="b.id" class="ban-row">
              <div class="grow">
                <strong>{{ b.pseudo ?? 'compte supprimé' }}</strong>
                <small class="muted">{{ date(b.banned_at) }}</small>
                <p>« {{ b.message }} »</p>
              </div>
            </li>
          </ul>
        </section>
      </template>
    </main>

    <!-- Fenêtre de bannissement -->
    <div v-if="target" class="overlay" @click.self="target = null">
      <form class="sheet card" @submit.prevent="doBan">
        <h3>Bannir {{ target.pseudo }}</h3>
        <p class="warn">
          ⚠️ Son compte, sa collection ({{ target.devices }} appareil{{ target.devices > 1 ? 's' : '' }}), ses photos, ses posts en brocante,
          ses likes, ses amis et ses messages seront <strong>définitivement supprimés</strong>.
          Il pourra recréer un compte, même avec la même adresse mail.
        </p>
        <label>Message affiché sur son écran de bannissement
          <textarea v-model="message" rows="4" maxlength="1000" placeholder="Explique la raison du bannissement…" />
        </label>
        <div class="templates">
          <button v-for="t in TEMPLATES" :key="t" type="button" @click="message = t">{{ t }}</button>
        </div>
        <p v-if="notice" class="error">{{ notice }}</p>
        <button class="btn danger-fill" :disabled="busy">
          {{ busy ? 'Bannissement…' : confirm ? `Confirmer : bannir ${target.pseudo} et tout supprimer` : `Bannir ${target.pseudo}` }}
        </button>
        <button type="button" class="btn ghost" :disabled="busy" @click="target = null">Annuler</button>
      </form>
    </div>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; flex: 1; }
.count { background: var(--danger); color: #fff; font-size: 0.75rem; padding: 1px 8px; border-radius: 99px; margin-left: 6px; }
.list.reports li { align-items: flex-start; }
.rthumb { width: 56px; height: 56px; border-radius: 12px; object-fit: cover; flex-shrink: 0; }
.rthumb.ph { display: flex; align-items: center; justify-content: center; background: var(--bg); font-size: 1.6rem; }
.ractions { display: flex; flex-wrap: wrap; gap: 6px; margin-top: 8px; }
.link { background: none; border: 0; padding: 0; margin-top: 4px; color: var(--accent-2); font: inherit; font-size: 0.82rem; cursor: pointer; align-self: flex-start; }
.quoted { white-space: pre-wrap; font: inherit; font-size: 0.8rem; background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 10px; margin: 6px 0 0; }
.content { max-width: 720px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 18px; }
.stats { display: grid; grid-template-columns: repeat(3, 1fr); gap: 10px; }
.stats .card { display: flex; flex-direction: column; padding: 14px; }
.stats strong { font-size: 1.6rem; }
h2 { font-size: 1rem; margin: 0 0 10px; }
input { width: 100%; }
.list { list-style: none; margin: 10px 0 0; padding: 6px 14px; }
.list li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.list li:last-child { border-bottom: 0; }
.grow { flex: 1; min-width: 0; display: flex; flex-direction: column; }
.grow small { font-size: 0.78rem; }
.grow p { margin: 4px 0 0; font-size: 0.88rem; }
.tag { align-self: flex-start; font-size: 0.7rem; font-weight: 700; color: var(--accent); background: var(--accent-soft); padding: 1px 8px; border-radius: 99px; margin: 2px 0; }
.notice { border-color: var(--accent); }
.filters { display: grid; grid-template-columns: 1fr auto; gap: 8px; }
.tag.minor { color: var(--accent-2); background: rgba(10, 132, 255, 0.12); }
.tag.adult { color: var(--purple); background: rgba(175, 82, 222, 0.12); }
.tag.none { color: var(--muted); background: var(--line-soft); }
.btn.danger { border-color: rgba(255, 59, 48, 0.5); color: var(--danger); background: transparent; }
.btn.danger-fill { background: var(--danger); border-color: var(--danger); color: #fff; }
.overlay { position: fixed; inset: 0; z-index: 30; background: var(--scrim); backdrop-filter: blur(5px); display: flex; align-items: center; justify-content: center; padding: 16px; }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 12px; max-height: 92dvh; overflow-y: auto; }
.sheet h3 { margin: 0; }
.warn { margin: 0; font-size: 0.88rem; line-height: 1.45; background: rgba(255, 59, 48, 0.08); border: 1px solid rgba(255, 59, 48, 0.35); border-radius: 10px; padding: 10px 12px; }
.templates { display: flex; flex-wrap: wrap; gap: 6px; }
.templates button { background: var(--bg); border: 1px solid var(--line); border-radius: 99px; color: var(--muted); font: inherit; font-size: 0.78rem; padding: 6px 10px; cursor: pointer; text-align: left; }
</style>
