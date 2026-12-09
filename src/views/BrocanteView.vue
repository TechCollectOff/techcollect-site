<script setup>
import MorphTransition from '../components/MorphTransition.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import DeviceDetail from '../components/DeviceDetail.vue'
import ReportSheet from '../components/ReportSheet.vue'
import RefreshButton from '../components/RefreshButton.vue'
import { CATEGORIES, CONDITIONS, OTHER_TYPES, conditionLabel } from '../data/catalog'
import { photoUrl, updateDevice, deleteDevice, replacePhoto } from '../lib/devices'
import { rarityLabel } from '../lib/valuation'
import { auth, isMinor } from '../lib/auth'
import { deletePost } from '../lib/admin'
import { brocanteFeed, pseudosFor, likesFor, setLike, friendStatus, sendRequest, loadRelations, social } from '../lib/social'

const router = useRouter()
const posts = ref([])
const names = ref({})
const likes = ref({})
const photos = ref({})
const loading = ref(true)
const more = ref(true)
const error = ref('')
const pop = ref(null)
const selected = ref(null)
const busy = ref({})
const me = auth.session?.user?.id
const reporting = ref(null) // post en cours de signalement (espace moins de 18 ans)
const minor = computed(() => isMinor())

async function load(append = false) {
  try {
    const before = append && posts.value.length ? posts.value[posts.value.length - 1].created_at : null
    const batch = await brocanteFeed(before)
    more.value = batch.length === 20
    posts.value = append ? [...posts.value, ...batch] : batch
    Object.assign(names.value, await pseudosFor(batch.map((d) => d.user_id)))
    Object.assign(likes.value, await likesFor(batch.map((d) => d.id)))
    for (const d of batch) if (d.photo_path) photoUrl(d.photo_path).then((u) => (photos.value[d.id] = u))
  } catch {
    error.value = "La Brocante n'a pas pu être chargée. As-tu lancé le script sql/003_social.sql ?"
  }
  loading.value = false
}

onMounted(async () => {
  if (!social.loaded) loadRelations()
  load()
})

async function toggleLike(d, force) {
  const l = likes.value[d.id] ?? { count: 0, mine: false }
  const on = force ?? !l.mine
  if (on === l.mine) return
  likes.value[d.id] = { count: l.count + (on ? 1 : -1), mine: on }
  setLike(d.id, on).catch(() => (likes.value[d.id] = l))
}

let lastTap = {}
function onPhotoTap(d) {
  const now = Date.now()
  if (now - (lastTap[d.id] ?? 0) < 350) {
    toggleLike(d, true)
    pop.value = d.id
    setTimeout(() => (pop.value = null), 700)
  }
  lastTap[d.id] = now
}

// ---------- Modération (admin) ----------
const modMenu = ref(null)
const confirmDelete = ref(null)
async function adminDelete(d) {
  if (confirmDelete.value !== d.id) { confirmDelete.value = d.id; return }
  try {
    await deletePost(d)
    posts.value = posts.value.filter((p) => p.id !== d.id)
  } catch (e) { error.value = e.message }
  confirmDelete.value = null
  modMenu.value = null
}

// ---------- Gestion de ses propres posts ----------
const ownMenu = ref(null)
const editing = ref(null)      // copie modifiable d'un objet « Autre chose »
const editBusy = ref(false)
const editError = ref('')
const confirmRemove = ref(null)

function replacePost(updated) {
  posts.value = posts.value.map((p) => (p.id === updated.id ? updated : p))
}
function startEdit(d) {
  ownMenu.value = null
  editError.value = ''
  editing.value = { id: d.id, device: d, name: d.model, type: d.brand, description: d.specs?.description ?? '', askingPrice: d.specs?.askingPrice ?? null, condition: d.condition }
}
async function saveEdit() {
  const e = editing.value
  if (!e.name?.trim()) { editError.value = 'Le nom est obligatoire.'; return }
  editBusy.value = true
  try {
    const specs = { ...e.device.specs, description: e.description?.trim() || undefined, askingPrice: e.askingPrice === '' || e.askingPrice == null ? undefined : Number(e.askingPrice) }
    replacePost(await updateDevice(e.id, { model: e.name.trim(), brand: e.type?.trim() || 'Objet', condition: e.condition, specs }))
    editing.value = null
  } catch (err) { editError.value = err.message } finally { editBusy.value = false }
}
async function changePhoto(ev) {
  const file = ev.target.files?.[0]
  if (!file) return
  editBusy.value = true
  try {
    const updated = await replacePhoto(editing.value.device, file)
    photos.value[updated.id] = await photoUrl(updated.photo_path)
    editing.value.device = updated
    replacePost(updated)
  } catch (err) { editError.value = err.message } finally { editBusy.value = false }
}
async function removeOwn(d) {
  if (confirmRemove.value !== d.id) { confirmRemove.value = d.id; return }
  try {
    if (d.category === 'other') await deleteDevice(d)
    else await updateDevice(d.id, { visibility: 'garage' }) // un appareil tech retourne dans le garage
    posts.value = posts.value.filter((p) => p.id !== d.id)
  } catch (err) { error.value = err.message }
  confirmRemove.value = null
  ownMenu.value = null
}

async function addFriend(userId) {
  busy.value[userId] = true
  try { await sendRequest(userId) } finally { busy.value[userId] = false }
}

const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const ago = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000
  if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  if (s < 86400 * 30) return `il y a ${Math.round(s / 86400)} j`
  return new Date(iso).toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' })
}
</script>

<template>
  <div class="page">
    <header class="topbar">
      <span class="title">🛍️ Brocante</span>
      <span class="muted small grow">{{ minor ? 'Espace moins de 18 ans' : 'Les trouvailles de la communauté' }}</span>
      <RefreshButton />
    </header>

    <main class="feed">
      <p class="scam">🚫 <b>Aucune vente sur TechCollect.</b> Si quelqu'un te propose d'acheter, de vendre ou de payer, méfie-toi : c'est souvent une arnaque.</p>
      <p v-if="loading" class="muted center">Chargement…</p>
      <p v-else-if="error" class="error center">{{ error }}</p>
      <div v-else-if="!posts.length" class="card center">
        <p>La Brocante est vide pour l'instant.</p>
        <p class="muted">Mets un de tes appareils « En brocante » depuis « Gérer les appareils » pour l'exposer ici.</p>
      </div>

      <article v-for="d in posts" :key="d.id" class="post">
        <header>
          <button class="who" @click="d.user_id === me ? router.push('/') : friendStatus(d.user_id) === 'friend' && router.push(`/ami/${d.user_id}`)">
            <Avatar :name="names[d.user_id]" :size="38" />
            <span><strong>{{ names[d.user_id] }}</strong><small class="muted">{{ ago(d.created_at) }}</small></span>
          </button>
          <template v-if="d.user_id !== me">
            <button v-if="friendStatus(d.user_id) === 'none'" class="btn small primary" :disabled="busy[d.user_id]" @click="addFriend(d.user_id)">＋ Ajouter en ami</button>
            <span v-else-if="friendStatus(d.user_id) === 'outgoing'" class="muted small">Demande envoyée</span>
            <button v-else-if="friendStatus(d.user_id) === 'incoming'" class="btn small" @click="router.push('/cercle')">Répondre</button>
            <span v-else class="friend small">✓ Ami</span>
          </template>
          <button v-if="minor && d.user_id !== me" class="btn ghost small mod flag" title="Signaler" aria-label="Signaler ce post" @click="reporting = d">🚩</button>
          <button v-if="d.user_id === me" class="btn ghost small mod" @click="ownMenu = ownMenu === d.id ? null : d.id">⋯</button>
          <button v-if="auth.isAdmin" class="btn ghost small mod" @click="modMenu = modMenu === d.id ? null : d.id">🛡️</button>
        </header>
        <Transition name="tc-pop">
        <div v-if="ownMenu === d.id" class="modbar">
          <template v-if="d.category === 'other'">
            <button class="btn small" @click="startEdit(d)">✏️ Modifier</button>
            <button class="btn small danger" @click="removeOwn(d)">{{ confirmRemove === d.id ? 'Confirmer : supprimer l\'objet' : '🗑️ Retirer et supprimer' }}</button>
          </template>
          <template v-else>
            <button class="btn small" @click="router.push('/gerer')">🗂️ Gérer dans ma collection</button>
            <button class="btn small danger" @click="removeOwn(d)">{{ confirmRemove === d.id ? 'Confirmer' : '🏠 Remettre au garage' }}</button>
          </template>
        </div>
        </Transition>
        <Transition name="tc-pop">
        <div v-if="modMenu === d.id" class="modbar">
          <button class="btn small danger" @click="adminDelete(d)">{{ confirmDelete === d.id ? 'Confirmer la suppression' : '🗑️ Supprimer le post' }}</button>
          <button v-if="d.user_id !== me" class="btn small danger" @click="router.push({ path: '/admin', query: { user: d.user_id } })">🚫 Bannir {{ names[d.user_id] }}</button>
        </div>
        </Transition>

        <div class="media" @click="onPhotoTap(d)">
          <img v-if="photos[d.id]" :src="photos[d.id]" alt="" draggable="false" />
          <div v-else class="noimg"><span>{{ CATEGORIES[d.category]?.icon }}</span></div>
          <span v-if="d.category !== 'other'" class="rar">{{ d.rarity_score ?? '–' }}/100</span>
          <span v-else class="rar other">✨ {{ d.brand }}</span>
          <span v-if="pop === d.id" class="heart-pop">❤️</span>
        </div>

        <div class="bar">
          <button class="like" :class="{ on: likes[d.id]?.mine }" @click="toggleLike(d)">{{ likes[d.id]?.mine ? '❤️' : '🤍' }}</button>
          <span class="count">{{ likes[d.id]?.count ?? 0 }} j'aime</span>
          <button class="link" @click="selected = d">Voir la fiche</button>
        </div>

        <div class="caption">
          <template v-if="d.category === 'other'">
            <strong>{{ d.model }}</strong>
            <p class="muted">✨ {{ d.brand }} · {{ conditionLabel(d.condition) }}<template v-if="d.specs?.askingPrice != null"> · <b class="price">{{ euro(d.specs.askingPrice) }}</b></template></p>
            <p v-if="d.specs?.description" class="notes">{{ d.specs.description }}</p>
          </template>
          <template v-else>
            <strong>{{ d.brand }} {{ d.model }}</strong>
            <p class="muted">{{ CATEGORIES[d.category]?.label }} · {{ conditionLabel(d.condition) }} · {{ rarityLabel(d.rarity_score ?? 0) }} · {{ euro(d.estimated_price) }}</p>
            <p v-if="d.specs?.notes" class="notes">{{ d.specs.notes }}</p>
          </template>
        </div>
      </article>

      <button v-if="!loading && more && posts.length" class="btn" @click="load(true)">Voir plus</button>
    </main>

    <MorphTransition>
      <DeviceDetail v-if="selected" :device="selected" @close="selected = null" />
    </MorphTransition>
    <MorphTransition>
      <ReportSheet v-if="reporting" :target-user="reporting.user_id" :target-name="names[reporting.user_id]" :device="reporting"
                   @sent="posts = posts.filter((p) => p.id !== reporting.id)" @close="reporting = null" />
    </MorphTransition>

    <MorphTransition>
      <div v-if="editing" class="overlay" @click.self="editing = null">
        <form class="card sheet" @submit.prevent="saveEdit">
          <h3>✏️ Modifier l'objet</h3>
          <label class="photo-btn btn">📷 Changer la photo<input type="file" accept="image/*" hidden :disabled="editBusy" @change="changePhoto" /></label>
          <label>Nom<input v-model="editing.name" maxlength="120" required /></label>
          <label>Type
            <input v-model="editing.type" list="edit-types" maxlength="80" />
            <datalist id="edit-types"><option v-for="o in OTHER_TYPES" :key="o" :value="o" /></datalist>
          </label>
          <label>État<select v-model="editing.condition"><option v-for="c in CONDITIONS" :key="c.value" :value="c.value">{{ c.label }}</option></select></label>
          <label>Description<textarea v-model="editing.description" rows="3" maxlength="1000" /></label>
          <label>Prix demandé (€)<input v-model.number="editing.askingPrice" type="number" min="0" step="1" inputmode="numeric" /></label>
          <p v-if="editError" class="error">{{ editError }}</p>
          <button class="btn primary" :disabled="editBusy">{{ editBusy ? 'Enregistrement…' : 'Enregistrer' }}</button>
          <button type="button" class="btn ghost" @click="editing = null">Annuler</button>
        </form>
      </div>
    </MorphTransition>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: var(--nav-h); z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: 14px 20px 12px;
  background: var(--bar-bg); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; font-size: 1.25rem; }
.small { font-size: 0.82rem; }
.grow { flex: 1; }
.flag { margin-left: auto; }
.feed { max-width: 520px; margin: 0 auto; padding: 12px 0 48px; display: flex; flex-direction: column; gap: 18px; }
.center { text-align: center; margin: 20px 16px; }
.post { background: var(--panel); border-top: 1px solid var(--line); border-bottom: 1px solid var(--line); }
@media (min-width: 540px) { .post { border: 1px solid var(--line); border-radius: 16px; overflow: hidden; } }
.post header { display: flex; align-items: center; justify-content: space-between; gap: 10px; padding: 10px 14px; }
.who { display: flex; align-items: center; gap: 10px; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; text-align: left; }
.who span { display: flex; flex-direction: column; }
.who small { font-size: 0.75rem; }
.friend { color: var(--accent); font-weight: 600; }
.mod { padding: 6px 11px; }
.rar.other { color: var(--purple); }
.price { color: var(--accent); }
.overlay { position: fixed; inset: 0; z-index: 30; background: var(--scrim); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
@media (min-width: 700px) { .overlay { align-items: center; } }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 12px; max-height: 90dvh; overflow-y: auto; }
.sheet h3 { margin: 0; }
.photo-btn { flex-direction: row; justify-content: center; color: var(--text); }
.modbar { display: flex; gap: 8px; padding: 0 14px 10px; flex-wrap: wrap; }
.btn.danger { border-color: rgba(255, 59, 48, 0.5); color: var(--danger); background: transparent; }
.media { position: relative; aspect-ratio: 1; background: var(--bg); user-select: none; -webkit-user-select: none; cursor: pointer; }
.media img { width: 100%; height: 100%; object-fit: cover; display: block; }
.noimg { width: 100%; height: 100%; display: flex; align-items: center; justify-content: center; background: radial-gradient(circle at 25% 20%, rgba(52, 199, 89, 0.35), transparent 60%), radial-gradient(circle at 80% 85%, rgba(10, 132, 255, 0.3), transparent 60%), var(--bg); }
.noimg span { font-size: 7rem; }
.rar { position: absolute; top: 12px; right: 12px; background: var(--chip); color: var(--accent); font-weight: 800; font-size: 0.85rem; padding: 4px 10px; border-radius: 99px; }
.heart-pop { position: absolute; left: 50%; top: 50%; font-size: 6rem; transform: translate(-50%, -50%); animation: pop 0.7s ease forwards; pointer-events: none; }
@keyframes pop { 0% { transform: translate(-50%, -50%) scale(0.2); opacity: 0; } 30% { transform: translate(-50%, -50%) scale(1.15); opacity: 1; } 100% { transform: translate(-50%, -50%) scale(1); opacity: 0; } }
.bar { display: flex; align-items: center; gap: 10px; padding: 8px 14px 0; }
.like { background: none; border: 0; font-size: 1.6rem; cursor: pointer; padding: 0; transition: transform 0.15s; }
.like:active { transform: scale(1.3); }
.count { font-weight: 700; font-size: 0.92rem; flex: 1; }
.link { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; font-size: 0.9rem; }
.caption { padding: 6px 14px 14px; }
.caption p { margin: 4px 0 0; font-size: 0.88rem; }
.notes { color: var(--text); }
.scam { margin: 0 16px; padding: 10px 14px; border-radius: 12px; background: var(--panel); font-size: 14px; line-height: 1.4; }
</style>
