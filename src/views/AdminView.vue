<script setup>
import MorphTransition from '../components/MorphTransition.vue'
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
import GlassToggle from '../components/GlassToggle.vue'
import { settings, setSetting, loadSettings } from '../lib/settings'
import { adminAgeOverview, adminSetVerified } from '../lib/age'
import { listSos, logSos, noticesForSos, sendSupport, pauseAccount, banClient, listBannedClients, unbanClient } from '../lib/sos'
import { deleteVideo } from '../lib/shelf'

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
const banDevice = ref(true)
const notice = ref('')

// ---------- SOS des moins de 18 ans ----------
const sos = ref([])
const sosNotices = ref([])
const sosError = ref('')
const sosOpen = ref(null)       // alerte dépliée
const sosBan = ref(null)        // alerte dont on prépare le ban IP
const sosBanMsg = ref('')
const sosBanConfirm = ref(false)
const sosBusy = ref(false)
const banned = ref([])

// ---------- Vérification de l'âge ----------
const ages = ref({})
const ageError = ref('')
const ageConfirmOn = ref(false)
async function loadAges() { ages.value = await adminAgeOverview().catch(() => ({})) }
async function toggleSetting(key, value) {
  ageError.value = ''
  // Activer l'obligation coupe l'accès social de tous les comptes non vérifiés : confirmation d'abord
  if (key === 'age_check_enabled' && value && !ageConfirmOn.value) { ageConfirmOn.value = true; return }
  ageConfirmOn.value = false
  try { await setSetting(key, value) } catch (e) { ageError.value = e.message; await loadSettings() }
}
async function setNumber(key, e) {
  const n = Math.max(1, Math.min(5, Number(e.target.value) || 1))
  try { await setSetting(key, n) } catch (err) { ageError.value = err.message }
}
async function verifyUser(u, on) {
  try { await adminSetVerified(u.id, on); await loadAges() } catch (e) { ageError.value = e.message }
}
const verifiedCount = computed(() => Object.values(ages.value).filter((a) => a.verified_at).length)
const methodLabel = { parent: 'parent', parrainage: 'parrainage', admin: 'admin' }
const store = ref(null)   // jauge de stockage et de téléchargement
async function loadStorage() {
  const { data } = await supabase.rpc('admin_storage')
  store.value = data?.[0] ?? null
}
const mo = (n) => Math.round(Number(n || 0) / 1048576)
const pct = (a, b) => Math.min(100, Math.round((Number(a) / Math.max(1, Number(b))) * 100))

async function loadSos() {
  sosError.value = ''
  try {
    sos.value = await listSos('open')
    sosNotices.value = await noticesForSos(sos.value.map((a) => a.id))
    banned.value = await listBannedClients()
  } catch (e) { sosError.value = e.message }
}
const answerFor = (a) => sosNotices.value.find((n) => n.sos_id === a.id && n.template === 'soutien')
async function sosAct(a, fn, label) {
  sosBusy.value = true
  sosError.value = ''
  try { await fn(); await logSos(a, label) } catch (e) { sosError.value = e.message } finally { sosBusy.value = false }
}
const support = (a) => sosAct(a, async () => { await sendSupport(a.reporter, a.id); sosNotices.value = await noticesForSos(sos.value.map((x) => x.id)) }, `message de soutien envoyé à ${a.reporter_pseudo}`)
const pause = (a) => sosAct(a, () => pauseAccount(a.reporter, 30), `pause de 30 minutes pour ${a.reporter_pseudo}`)
async function banFromSos(a) {
  if (!sosBanMsg.value.trim()) { sosError.value = 'Écris le message qui s\'affichera sur son écran.'; return }
  if (!sosBanConfirm.value) { sosBanConfirm.value = true; return }
  let summary = ''
  await sosAct(a, async () => { summary = await banClient(a.target_user, sosBanMsg.value.trim()) }, `${a.target_pseudo} banni`)
  if (summary) { await logSos(a, summary).catch(() => {}); notice.value = `${a.target_pseudo} : ${summary}.` }
  a.target_user = null
  sosBan.value = null
  sosBanConfirm.value = false
  banned.value = await listBannedClients()
}
async function closeSos(a) {
  try { await logSos(a, 'alerte classée', 'done'); sos.value = sos.value.filter((x) => x.id !== a.id) } catch (e) { sosError.value = e.message }
}
function downloadTranscript(a) {
  const body = `${a.transcript}\n\n--- Décisions de la modération ---\n${(a.actions ?? []).join('\n') || '(aucune)'}\n`
  const url = URL.createObjectURL(new Blob([body], { type: 'text/plain;charset=utf-8' }))
  const link = document.createElement('a')
  link.href = url
  link.download = `SOS ${a.reporter_pseudo ?? 'enfant'} ${new Date(a.created_at).toISOString().slice(0, 10)}.txt`
  link.click()
  URL.revokeObjectURL(url)
}
async function unban(b) {
  try { await unbanClient(b.id); banned.value = banned.value.filter((x) => x.id !== b.id) } catch (e) { sosError.value = e.message }
}
const time = (iso) => new Date(iso).toLocaleString('fr-FR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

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
    loadReportVideos(list)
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
const reportVideos = ref({})
async function loadReportVideos(list) {
  const ids = [...new Set(list.map((r) => r.video_id).filter(Boolean))]
  if (!ids.length) return
  const { data } = await supabase.from('shelf_videos').select('*').in('id', ids)
  reportVideos.value = Object.fromEntries((data ?? []).map((v) => [v.id, v]))
}
async function deleteReportedVideo(r) {
  const v = reportVideos.value[r.video_id]
  if (!v) return
  try {
    const same = reports.value.filter((x) => x.video_id === r.video_id).map((x) => x.id)
    await closeReports(same)
    await deleteVideo(v)
    reports.value = reports.value.filter((x) => x.video_id !== r.video_id)
    notice.value = 'Vidéo supprimée et signalements classés.'
  } catch (e) { reportsError.value = e.message }
}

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
onMounted(() => { load(); loadReports(); loadSos(); loadStorage(); loadAges() })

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
    if (banDevice.value) {
      const summary = await banClient(target.value.id, message.value.trim())
      notice.value = `${target.value.pseudo} a été banni. ${summary}.`
      banned.value = await listBannedClients()
    } else {
      await banUser(target.value.id, message.value.trim())
      notice.value = `${target.value.pseudo} a été banni. Son compte et toutes ses données ont été supprimés.`
    }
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

        <section v-if="store" class="card gauge">
          <h2>💾 Offre gratuite Supabase</h2>
          <div class="g"><span>Stockage : {{ mo(store.photos) }} Mo de photos + {{ mo(store.videos) }} Mo de vidéos / {{ mo(store.budget) }} Mo</span>
            <div class="bar"><i class="ph" :style="{ width: pct(store.photos, store.budget) + '%' }" /><i class="vi" :style="{ width: pct(store.videos, store.budget) + '%' }" /></div></div>
          <div class="g"><span>Vidéos téléchargées ce mois : {{ mo(store.egress_month) }} Mo / {{ mo(store.egress_cap) }} Mo</span>
            <div class="bar"><i class="vi" :style="{ width: pct(store.egress_month, store.egress_cap) + '%' }" /></div></div>
          <small class="muted">{{ store.active_videos }} vidéo{{ store.active_videos > 1 ? 's' : '' }} en ligne · chacune disparaît après 24 h ; si la place manque, les moins vues partent en premier.</small>
        </section>

        <section>
          <h2>🆘 SOS des moins de 18 ans <span v-if="sos.length" class="count">{{ sos.length }}</span></h2>
          <div class="card guide">
            <strong>En cas de danger grave pour un enfant</strong> (menaces, demande de photos intimes, chantage, rendez-vous) :
            ne supprime pas la conversation, <b>télécharge-la</b>, puis signale-la sur <a href="https://www.internet-signalement.gouv.fr" target="_blank" rel="noopener">PHAROS</a>
            et appelle le <a href="tel:17">17</a> en cas de danger immédiat ou le <a href="tel:119">119</a>.
          </div>
          <p v-if="sosError" class="error">{{ sosError }}</p>
          <p v-if="!sos.length" class="card muted">Aucun SOS en attente.</p>
          <article v-for="a in sos" :key="a.id" class="card sos">
            <header class="sos-head">
              <span class="pulse" />
              <div class="grow">
                <strong>{{ a.reporter_pseudo ?? 'compte supprimé' }} a appuyé sur SOS</strong>
                <small class="muted">contre <b>{{ a.target_pseudo ?? '?' }}</b> · {{ time(a.created_at) }} · contact coupé automatiquement</small>
              </div>
            </header>
            <button class="link" @click="sosOpen = sosOpen === a.id ? null : a.id">{{ sosOpen === a.id ? 'Masquer' : 'Lire' }} la conversation</button>
            <pre v-if="sosOpen === a.id" class="quoted transcript">{{ a.transcript }}</pre>
            <p v-if="answerFor(a)" class="answer" :class="answerFor(a).answer">
              💬 Message de soutien envoyé ·
              <template v-if="answerFor(a).answer === 'oui'"><b>l'enfant souhaite que les autorités soient prévenues</b></template>
              <template v-else-if="answerFor(a).answer === 'non'">l'enfant ne souhaite pas, pour l'instant, que les autorités soient prévenues</template>
              <template v-else>en attente de sa réponse</template>
            </p>
            <div class="ractions">
              <button class="btn small danger" :disabled="sosBusy || !a.target_user" @click="sosBan = sosBan === a.id ? null : a.id; sosBanMsg = ''; sosBanConfirm = false">⛔ Ban IP + appareil de {{ a.target_pseudo }}</button>
              <button class="btn small" :disabled="sosBusy || !a.reporter || !!answerFor(a)" @click="support(a)">💬 Message de soutien</button>
              <button class="btn small" :disabled="sosBusy || !a.reporter" @click="pause(a)">⏸️ Pause 30 min</button>
              <button class="btn small" @click="downloadTranscript(a)">⬇️ Télécharger</button>
              <button class="btn small" @click="closeSos(a)">✓ Classer</button>
            </div>
            <div v-if="sosBan === a.id" class="banbox">
              <p class="warn">⚠️ Le compte de {{ a.target_pseudo }} et ses données seront supprimés. Sa connexion (IP) et son appareil seront bloqués <b>définitivement</b> : toute personne utilisant la même connexion (même box, même collège) sera aussi bloquée, jusqu'à ce que tu la débloques ci-dessous.</p>
              <textarea v-model="sosBanMsg" rows="2" maxlength="1000" placeholder="Message affiché sur son écran…" />
              <button class="btn small danger-fill" :disabled="sosBusy" @click="banFromSos(a)">{{ sosBanConfirm ? `Confirmer : bannir ${a.target_pseudo} (IP + appareil)` : 'Bannir' }}</button>
            </div>
            <ul v-if="a.actions?.length" class="log"><li v-for="l in a.actions" :key="l">{{ l }}</li></ul>
          </article>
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
                  {{ reportNames[r.reporter] }} a signalé {{ r.video_id ? 'la vidéo' : r.device_id || r.device_label ? 'le post' : 'le compte' }}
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
                  <button v-if="reportVideos[r.video_id]" class="btn small danger" @click="deleteReportedVideo(r)">🗑️ Supprimer la vidéo</button>
                  <button class="btn small danger" @click="banFromReport(r)">🚫 Bannir {{ reportNames[r.target_user] }}</button>
                  <button class="btn small" @click="closeReport(r)">✓ Classer</button>
                </div>
              </div>
            </li>
          </ul>
        </section>

        <section class="card agebox">
          <h2>🎂 Vérification de l'âge</h2>
          <div class="srow">
            <div class="grow"><strong>Obligatoire pour l'Étagère, la Brocante et le Cercle</strong>
              <small class="muted">{{ verifiedCount }} compte{{ verifiedCount > 1 ? 's' : '' }} vérifié{{ verifiedCount > 1 ? 's' : '' }} sur {{ users.length }}</small></div>
            <GlassToggle :model-value="settings.age_check_enabled" label="Vérification obligatoire" @update:model-value="toggleSetting('age_check_enabled', $event)" />
          </div>
          <div v-if="ageConfirmOn" class="warnbox">
            <p>⚠️ Tous les comptes non vérifiés ({{ users.length - verifiedCount }}) perdront tout de suite l'accès à l'Étagère, à la Brocante et au Cercle, jusqu'à leur vérification.</p>
            <button class="btn small danger-fill" @click="toggleSetting('age_check_enabled', true)">Activer quand même</button>
            <button class="btn small" @click="ageConfirmOn = false">Annuler</button>
          </div>
          <div class="srow">
            <div class="grow"><strong>Accord d'un parent par mail</strong><small class="muted">Moins de 18 ans. Nécessite l'Edge Function « parent-consent » et une clé Brevo.</small></div>
            <GlassToggle :model-value="settings.age_method_parent" label="Accord parental" @update:model-value="toggleSetting('age_method_parent', $event)" />
          </div>
          <div class="srow">
            <div class="grow"><strong>Parrainage par des amis vérifiés</strong><small class="muted">Même espace d'âge, amis, compte de 7 jours ou plus, 5 parrainages par mois maximum.</small></div>
            <GlassToggle :model-value="settings.age_method_vouch" label="Parrainage" @update:model-value="toggleSetting('age_method_vouch', $event)" />
          </div>
          <div class="srow">
            <div class="grow"><strong>Parrainage chez les moins de 18 ans</strong><small class="muted">Moins sûr que l'accord d'un parent.</small></div>
            <GlassToggle :model-value="settings.vouch_for_minors" label="Parrainage chez les mineurs" @update:model-value="toggleSetting('vouch_for_minors', $event)" />
          </div>
          <div class="srow nums">
            <label>Parrains nécessaires (adultes) <input type="number" min="1" max="5" :value="settings.vouches_adult" @change="setNumber('vouches_adult', $event)" /></label>
            <label>Parrains nécessaires (moins de 18 ans) <input type="number" min="1" max="5" :value="settings.vouches_minor" @change="setNumber('vouches_minor', $event)" /></label>
          </div>
          <p v-if="ageError" class="error">{{ ageError }}</p>
          <small class="muted">Tu peux aussi vérifier un compte à la main dans la liste ci-dessous (pour démarrer, ou en cas de problème).</small>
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
                <span class="tag" :class="ages[u.id]?.verified_at ? 'ok' : 'none'">{{ ages[u.id]?.verified_at ? `Âge vérifié (${methodLabel[ages[u.id].method] ?? ''})` : ages[u.id]?.parent_status === 'pending' ? 'Parent contacté' : ages[u.id]?.parent_status === 'refused' ? 'Parent a refusé' : 'Âge non vérifié' }}</span>
                <small class="muted">Inscrit le {{ date(u.created_at) }} · {{ u.devices }} appareil{{ u.devices > 1 ? 's' : '' }} · {{ u.in_brocante }} en brocante<template v-if="ages[u.id]?.vouches"> · {{ ages[u.id].vouches }} parrain{{ ages[u.id].vouches > 1 ? 's' : '' }}</template></small>
              </div>
              <div class="uact">
                <button v-if="!u.is_admin" class="btn small" @click="verifyUser(u, !ages[u.id]?.verified_at)">{{ ages[u.id]?.verified_at ? 'Retirer la vérif.' : '✅ Vérifier' }}</button>
                <button v-if="!u.is_admin" class="btn small danger" @click="openBan(u)">Bannir</button>
              </div>
            </li>
          </ul>
        </section>

        <section v-if="banned.length">
          <h2>⛔ Connexions et appareils bloqués</h2>
          <ul class="list card">
            <li v-for="b in banned" :key="b.id">
              <div class="grow">
                <strong>{{ b.pseudo ?? 'compte supprimé' }}</strong>
                <small class="muted">{{ date(b.created_at) }} · IP {{ b.ip_masked ?? 'inconnue' }}{{ b.has_device ? ' · appareil' : '' }}</small>
                <p v-if="b.reason">« {{ b.reason }} »</p>
              </div>
              <button class="btn small" @click="unban(b)">Débloquer</button>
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
    <MorphTransition>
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
          <label class="check"><input v-model="banDevice" type="checkbox" /> <span>Bloquer aussi sa connexion (IP) et son appareil, définitivement <small class="muted">(jamais les tiens ; débloquable plus bas)</small></span></label>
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
    </MorphTransition>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: var(--nav-h); z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: 12px 16px 12px;
  background: var(--bar-bg); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; flex: 1; }
.gauge { display: flex; flex-direction: column; gap: 10px; }
.gauge h2 { margin: 0; }
.g { display: flex; flex-direction: column; gap: 4px; font-size: 0.84rem; }
.gauge .bar { display: flex; height: 10px; border-radius: 99px; background: var(--bg); overflow: hidden; border: 1px solid var(--line); }
.gauge .bar i { display: block; height: 100%; }
.gauge .ph { background: var(--accent); }
.gauge .vi { background: var(--accent-2); }
.check { flex-direction: row; align-items: flex-start; gap: 10px; color: var(--text); font-size: 0.88rem; }
.check input { width: 20px; height: 20px; margin-top: 1px; accent-color: var(--danger); }
.agebox { display: flex; flex-direction: column; gap: 12px; }
.agebox h2 { margin: 0; }
.srow { display: flex; align-items: center; gap: 12px; }
.srow .grow { display: flex; flex-direction: column; gap: 2px; font-size: 15px; }
.srow small { font-size: 13px; }
.nums { flex-wrap: wrap; }
.nums label { flex: 1; min-width: 200px; }
.warnbox { background: rgba(227, 0, 0, 0.06); border: 1px solid rgba(227, 0, 0, 0.3); border-radius: 12px; padding: 12px; display: flex; flex-wrap: wrap; gap: 8px; align-items: center; font-size: 14px; }
.warnbox p { margin: 0; width: 100%; }
.uact { display: flex; flex-direction: column; gap: 6px; align-items: flex-end; }
.tag.ok { color: var(--ok); }
.guide { font-size: 0.86rem; line-height: 1.45; border-color: rgba(255, 59, 48, 0.4); margin-bottom: 10px; }
.guide a { color: var(--accent-2); font-weight: 700; }
.sos { display: flex; flex-direction: column; gap: 8px; margin-bottom: 10px; border-color: rgba(255, 59, 48, 0.45); }
.sos-head { display: flex; align-items: center; gap: 10px; }
.pulse { width: 12px; height: 12px; border-radius: 50%; background: var(--danger); box-shadow: 0 0 0 0 rgba(255, 59, 48, 0.6); animation: pulse 1.6s infinite; flex-shrink: 0; }
@keyframes pulse { 70% { box-shadow: 0 0 0 10px rgba(255, 59, 48, 0); } 100% { box-shadow: 0 0 0 0 rgba(255, 59, 48, 0); } }
.transcript { max-height: 320px; overflow-y: auto; }
.answer { margin: 0; font-size: 0.85rem; padding: 8px 10px; border-radius: 10px; background: var(--bg); }
.answer.oui { background: rgba(255, 59, 48, 0.12); color: var(--danger); }
.banbox { display: flex; flex-direction: column; gap: 8px; }
.banbox textarea { width: 100%; }
.log { margin: 0; padding-left: 18px; font-size: 0.78rem; color: var(--muted); }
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
.overlay { position: fixed; inset: 0; z-index: 30; background: var(--scrim); display: flex; align-items: center; justify-content: center; padding: 16px; }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 12px; max-height: 92dvh; overflow-y: auto; }
.sheet h3 { margin: 0; }
.warn { margin: 0; font-size: 0.88rem; line-height: 1.45; background: rgba(255, 59, 48, 0.08); border: 1px solid rgba(255, 59, 48, 0.35); border-radius: 10px; padding: 10px 12px; }
.templates { display: flex; flex-wrap: wrap; gap: 6px; }
.templates button { background: var(--bg); border: 1px solid var(--line); border-radius: 99px; color: var(--muted); font: inherit; font-size: 0.78rem; padding: 6px 10px; cursor: pointer; text-align: left; }
</style>
