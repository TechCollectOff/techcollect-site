<script setup>
import MorphTransition from '../components/MorphTransition.vue'
import { ref, computed, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import DeviceDetail from '../components/DeviceDetail.vue'
import VisibilityPicker from '../components/VisibilityPicker.vue'
import { CATEGORIES, isTech } from '../data/catalog'
import { loadAllDevices, photoUrl, updateDevice, deleteDevice, replacePhoto } from '../lib/devices'
import { evaluate } from '../lib/valuation'

const router = useRouter()
const devices = ref([])
const thumbs = ref({})
const loading = ref(true)
const query = ref('')
const cat = ref('all')
const status = ref('owned')
const sort = ref('recent')
const selected = ref(null)

// Édition
const notes = ref('')
const confirmDelete = ref(false)
const busy = ref(false)
const message = ref('')

async function load() {
  loading.value = true
  devices.value = (await loadAllDevices().catch(() => [])).filter(isTech)
  for (const d of devices.value) if (d.photo_path) photoUrl(d.photo_path).then((u) => (thumbs.value[d.id] = u))
  loading.value = false
}
onMounted(load)

const list = computed(() => {
  const q = query.value.trim().toLowerCase()
  let out = devices.value.filter((d) =>
    (cat.value === 'all' || d.category === cat.value) &&
    (status.value === 'all' || d.status === status.value) &&
    (!q || `${d.brand ?? ''} ${d.model}`.toLowerCase().includes(q)))
  const by = {
    recent: (a, b) => b.created_at.localeCompare(a.created_at),
    rarity: (a, b) => (b.rarity_score ?? 0) - (a.rarity_score ?? 0),
    value: (a, b) => (b.estimated_price ?? 0) - (a.estimated_price ?? 0),
    name: (a, b) => `${a.brand} ${a.model}`.localeCompare(`${b.brand} ${b.model}`),
  }
  return [...out].sort(by[sort.value])
})

const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

function open(d) {
  selected.value = d
  notes.value = d.specs?.notes ?? ''
  confirmDelete.value = false
  message.value = ''
}

function replaceInList(updated) {
  devices.value = devices.value.map((d) => (d.id === updated.id ? updated : d))
  selected.value = updated
}

async function setVisibility(v) {
  busy.value = true
  try {
    replaceInList(await updateDevice(selected.value.id, { visibility: v }))
    message.value = 'Visibilité mise à jour.'
  } catch (e) { message.value = e.message } finally { busy.value = false }
}

async function saveNotes() {
  busy.value = true
  try {
    const specs = { ...selected.value.specs, notes: notes.value || undefined }
    replaceInList(await updateDevice(selected.value.id, { specs }))
    message.value = 'Notes enregistrées.'
  } catch (e) { message.value = e.message } finally { busy.value = false }
}

async function onPhoto(e) {
  const file = e.target.files?.[0]
  if (!file) return
  busy.value = true
  try {
    const updated = await replacePhoto(selected.value, file)
    thumbs.value[updated.id] = await photoUrl(updated.photo_path)
    replaceInList(updated)
    message.value = 'Photo mise à jour.'
  } catch (err) { message.value = err.message } finally { busy.value = false }
}

async function toggleSold() {
  busy.value = true
  try {
    const d = selected.value
    replaceInList(await updateDevice(d.id, { status: d.status === 'sold' ? 'owned' : 'sold' }))
  } catch (e) { message.value = e.message } finally { busy.value = false }
}

async function recompute() {
  busy.value = true
  try {
    const v = evaluate(selected.value)
    replaceInList(await updateDevice(selected.value.id, { rarity_score: v.rarity, estimated_price: v.price }))
    message.value = 'Estimation recalculée.'
  } catch (e) { message.value = e.message } finally { busy.value = false }
}

async function remove() {
  if (!confirmDelete.value) { confirmDelete.value = true; return }
  busy.value = true
  try {
    await deleteDevice(selected.value)
    devices.value = devices.value.filter((d) => d.id !== selected.value.id)
    selected.value = null
  } catch (e) { message.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="router.push('/')">←</button>
      <span class="title">Gérer les appareils</span>
    </header>

    <main class="content">
      <input v-model="query" type="search" placeholder="🔍 Rechercher un appareil…" />

      <div class="chips scroll">
        <button :class="{ on: cat === 'all' }" @click="cat = 'all'">Tous</button>
        <button v-for="(c, k) in CATEGORIES" v-show="k !== 'other'" :key="k" :class="{ on: cat === k }" @click="cat = k">{{ c.icon }} {{ c.label }}</button>
      </div>

      <div class="filters">
        <select v-model="status">
          <option value="owned">En collection</option>
          <option value="sold">Vendus</option>
          <option value="all">Tous</option>
        </select>
        <select v-model="sort">
          <option value="recent">Plus récents</option>
          <option value="rarity">Plus rares</option>
          <option value="value">Plus chers</option>
          <option value="name">Nom A → Z</option>
        </select>
      </div>

      <p v-if="loading" class="muted">Chargement…</p>
      <p v-else-if="!list.length" class="card muted empty">Aucun appareil ne correspond.</p>

      <ul v-else class="rows">
        <li v-for="d in list" :key="d.id">
          <button class="card row" :class="{ sold: d.status === 'sold' }" @click="open(d)">
            <img v-if="thumbs[d.id]" :src="thumbs[d.id]" alt="" />
            <span v-else class="icon">{{ CATEGORIES[d.category]?.icon }}</span>
            <div class="info">
              <strong>{{ d.brand }} {{ d.model }}</strong>
              <span class="muted">{{ CATEGORIES[d.category]?.label }}{{ d.status === 'sold' ? ' · vendu' : '' }}</span>
            </div>
            <div class="nums">
              <span class="accent">{{ d.rarity_score ?? '–' }}/100</span>
              <span class="muted">{{ euro(d.estimated_price) }}</span>
            </div>
          </button>
        </li>
      </ul>
    </main>

    <MorphTransition>
      <DeviceDetail v-if="selected" :device="selected" @close="selected = null">
        <div class="manage">
          <span class="muted vis-label">Qui peut le voir ?</span>
          <VisibilityPicker :model-value="selected.visibility" @update:model-value="setVisibility" />
          <label class="btn photo-btn">
            📷 Changer la photo
            <input type="file" accept="image/*" hidden :disabled="busy" @change="onPhoto" />
          </label>
          <button class="btn" :disabled="busy" @click="router.push({ path: '/changements', query: { device: selected.id } })">🛠️ Déclarer un changement</button>
          <label class="notes">Notes
            <textarea v-model="notes" rows="2" />
          </label>
          <button class="btn small" :disabled="busy" @click="saveNotes">Enregistrer les notes</button>
          <div class="line">
            <button class="btn small" :disabled="busy" @click="toggleSold">{{ selected.status === 'sold' ? '↩️ Remettre en collection' : '💸 Marquer comme vendu' }}</button>
            <button class="btn small" :disabled="busy" @click="recompute">🔄 Recalculer l'estimation</button>
          </div>
          <button class="btn danger" :disabled="busy" @click="remove">
            {{ confirmDelete ? 'Confirmer la suppression définitive' : '🗑️ Supprimer cet appareil' }}
          </button>
          <p v-if="message" class="muted msg">{{ message }}</p>
        </div>
      </DeviceDetail>
    </MorphTransition>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 700; }
.content { max-width: 720px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 12px; }
.chips { display: flex; gap: 8px; }
.chips.scroll { overflow-x: auto; padding-bottom: 4px; scrollbar-width: none; }
.chips button {
  flex-shrink: 0; background: var(--panel); border: 1px solid var(--line); border-radius: 99px; color: var(--text);
  font: inherit; font-size: 0.88rem; padding: 8px 14px; cursor: pointer; white-space: nowrap;
}
.chips button.on { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.filters { display: grid; grid-template-columns: 1fr 1fr; gap: 10px; }
.empty { text-align: center; }
.rows { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; }
.row { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; cursor: pointer; color: inherit; font: inherit; text-align: left; }
.row:hover { border-color: var(--accent); }
.row.sold { opacity: 0.55; }
.row img { width: 52px; height: 52px; border-radius: 10px; object-fit: cover; }
.row .icon { width: 52px; text-align: center; font-size: 1.8rem; }
.info { flex: 1; display: flex; flex-direction: column; min-width: 0; }
.info strong { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.info span { font-size: 0.82rem; }
.nums { display: flex; flex-direction: column; align-items: flex-end; font-size: 0.85rem; font-weight: 600; }

.manage { display: flex; flex-direction: column; gap: 10px; margin-bottom: 20px; padding-bottom: 18px; border-bottom: 1px solid var(--line); }
.photo-btn { flex-direction: row; justify-content: center; color: var(--text); font-size: 1rem; }
.notes { margin-top: 4px; }
.vis-label { font-size: 0.9rem; }
.line { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; }
.btn.danger { border-color: rgba(255, 59, 48, 0.5); color: var(--danger); background: transparent; }
.msg { margin: 0; font-size: 0.88rem; }
</style>
