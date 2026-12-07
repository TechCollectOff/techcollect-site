<script setup>
import MorphTransition from '../components/MorphTransition.vue'
const logo = import.meta.env.BASE_URL + 'favicon.svg'
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import { auth } from '../lib/auth'
import RefreshButton from '../components/RefreshButton.vue'
import { openReportsCount } from '../lib/reports'
import { openSosCount } from '../lib/sos'
import DeviceDetail from '../components/DeviceDetail.vue'
import { CATEGORIES as CATEGORY, VISIBILITY, isTech } from '../data/catalog'
import { loadAllDevices, photoUrl, updateDevice } from '../lib/devices'
import { evaluate, collectionScore, rarityLabel } from '../lib/valuation'

const router = useRouter()
const devices = ref([])
const thumbs = ref({})
const loading = ref(true)
const loadError = ref('')
const selected = ref(null)

const owned = computed(() => devices.value.filter((d) => d.status === 'owned' && isTech(d)))
const unlocked = computed(() => owned.value.length >= 3)
const totalValue = computed(() => owned.value.reduce((s, d) => s + Number(d.estimated_price || 0), 0))
const score = computed(() => collectionScore(owned.value))

const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

// WrappedUp : mis en avant pendant la première semaine du mois
const today = new Date()
const showWrappedBanner = today.getDate() <= 7
const lastMonthLabel = new Date(today.getFullYear(), today.getMonth() - 1, 1).toLocaleDateString('fr-FR', { month: 'long' })

async function load() {
  loading.value = true
  try {
    devices.value = await loadAllDevices()
  } catch {
    loadError.value = 'Impossible de charger la collection. Vérifie ta connexion.'
  }
  loading.value = false
  for (const d of devices.value) if (d.photo_path) photoUrl(d.photo_path).then((u) => (thumbs.value[d.id] = u))
  syncValuations()
}

// Met à jour en arrière-plan les estimations quand le barème a évolué
async function syncValuations() {
  for (const d of devices.value) {
    if (!isTech(d)) continue
    const v = evaluate(d)
    if (v.rarity !== d.rarity_score || v.price !== Number(d.estimated_price)) {
      d.rarity_score = v.rarity
      d.estimated_price = v.price
      updateDevice(d.id, { rarity_score: v.rarity, estimated_price: v.price }).catch(() => {})
    }
  }
}

const openReports = ref(0)
onMounted(load)
watch(() => auth.isAdmin, async (a) => {
  if (!a) return
  try { openReports.value = (await openReportsCount()) + (await openSosCount()) } catch { /* rien */ }
}, { immediate: true })
</script>

<template>
  <div class="home">
    <header class="topbar">
      <div class="title">
        <img :src="logo" alt="" />
        <span>TechCollect</span>
      </div>
      <div class="user">
        <span class="muted pseudo">{{ auth.pseudo }}</span>
        <button v-if="auth.isAdmin" class="btn ghost small admin" title="Administration" @click="router.push('/admin')">🛡️<em v-if="openReports">{{ openReports }}</em></button>
        <RefreshButton />
      </div>
    </header>

    <main class="content">
      <!-- WrappedUp -->
      <button v-if="showWrappedBanner" class="wrapped-banner" @click="router.push('/wrapped')">
        <span class="gift">🎁</span>
        <span><strong>Ton WrappedUp de {{ lastMonthLabel }} est prêt !</strong><br /><small>Tes nouveautés et tes connexions du mois</small></span>
      </button>

      <!-- Bilan de la collection -->
      <section class="card summary">
        <div class="stat">
          <span class="value">{{ owned.length }}</span>
          <span class="muted">appareil{{ owned.length > 1 ? 's' : '' }}</span>
        </div>
        <template v-if="unlocked">
          <div class="stat">
            <span class="value accent">{{ score ?? '–' }}<small>/100</small></span>
            <span class="muted">rareté de la collection<template v-if="score"> · {{ rarityLabel(score) }}</template></span>
          </div>
          <div class="stat">
            <span class="value">{{ euro(totalValue) }}</span>
            <span class="muted">valeur de revente</span>
          </div>
        </template>
        <p v-else class="muted locked">
          🔒 Ajoute encore {{ 3 - owned.length }} appareil{{ 3 - owned.length > 1 ? 's' : '' }}
          pour débloquer le score et la valeur de ta collection.
        </p>
        <button class="link wrapped-link" @click="router.push('/wrapped')">✨ Voir mon WrappedUp</button>
        <button class="link wrapped-link privacy" @click="router.push('/confidentialite')">🔒 Confidentialité</button>
      </section>

      <!-- Actions -->
      <section class="actions">
        <button class="btn primary" @click="router.push('/ajouter')">＋ Ajouter un appareil</button>
        <button class="btn" @click="router.push('/gerer')">🗂️ Gérer les appareils</button>
        <button class="btn" @click="router.push('/changements')">🛠️ Déclarer des changements</button>
      </section>

      <!-- Collection -->
      <section>
        <h2 class="section-title">Ma collection</h2>
        <p v-if="loading" class="muted">Chargement…</p>
        <p v-else-if="loadError" class="error">{{ loadError }}</p>
        <div v-else-if="!owned.length" class="card empty">
          <p>Ta collection est vide pour l'instant.</p>
          <p class="muted">Commence par ajouter ton premier appareil.</p>
          <button class="btn primary" style="margin-top:14px" @click="router.push('/ajouter')">＋ Ajouter un appareil</button>
        </div>
        <div v-else class="grid">
          <button v-for="d in owned" :key="d.id" class="card device" @click="selected = d">
            <img v-if="thumbs[d.id]" :src="thumbs[d.id]" class="thumb" alt="" />
            <span v-else class="icon">{{ CATEGORY[d.category]?.icon }}</span>
            <strong>{{ d.brand }} {{ d.model }}</strong>
            <span class="muted">{{ VISIBILITY[d.visibility]?.icon }} {{ CATEGORY[d.category]?.label }} · {{ euro(d.estimated_price) }}</span>
            <span v-if="d.rarity_score != null" class="badge">{{ d.rarity_score }}/100</span>
          </button>
        </div>
      </section>
    </main>

    <MorphTransition>
      <DeviceDetail v-if="selected" :device="selected" @close="selected = null">
        <div class="detail-actions">
          <button class="btn small" @click="router.push({ path: '/changements', query: { device: selected.id } })">🛠️ Déclarer un changement</button>
          <button class="btn small" @click="router.push('/gerer')">🗂️ Gérer</button>
        </div>
      </DeviceDetail>
    </MorphTransition>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5;
  display: flex; justify-content: space-between; align-items: center;
  padding: calc(env(safe-area-inset-top) + 12px) 20px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter);
  border-bottom: 1px solid var(--line);
}
.title { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 1.1rem; }
.title img { width: 28px; height: 28px; }
.user { display: flex; align-items: center; gap: 8px; min-width: 0; }
.pseudo { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }
.admin { position: relative; }
.admin em { position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px; background: var(--danger); color: #fff; font-size: 0.66rem; font-style: normal; font-weight: 700; line-height: 18px; }
.content { max-width: 1000px; margin: 0 auto; padding: 20px 20px 110px; display: flex; flex-direction: column; gap: 20px; }

.wrapped-banner {
  display: flex; align-items: center; gap: 14px; text-align: left; cursor: pointer; font: inherit; color: var(--on-accent);
  background: linear-gradient(135deg, #34c759, #0a84ff); border: 0; border-radius: 16px; padding: 16px 18px;
}
.gift { font-size: 2rem; }

.summary { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; position: relative; }
.stat { display: flex; flex-direction: column; }
.stat .value { font-size: 1.8rem; font-weight: 700; letter-spacing: -0.02em; }
.stat small { font-size: 0.9rem; color: var(--muted); }
.locked { flex: 1; min-width: 200px; margin: 0; }
.link { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 0; }
.wrapped-link { width: auto; text-align: left; font-size: 0.9rem; }
.wrapped-link.privacy { color: var(--muted); }

.actions { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; }

.section-title { font-size: 1.1rem; margin: 0 0 12px; }
.empty { text-align: center; padding: 40px 20px; }
.empty p { margin: 4px 0; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
.device {
  display: flex; flex-direction: column; gap: 6px; align-items: flex-start;
  text-align: left; cursor: pointer; color: inherit; font: inherit; position: relative;
}
.device:hover { border-color: var(--accent); }
.device .icon { font-size: 2rem; }
.device .muted { font-size: 0.82rem; }
.badge {
  position: absolute; top: 12px; right: 12px;
  background: var(--chip); color: var(--accent);
  font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 99px;
}
.thumb { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; }
.detail-actions { display: grid; grid-template-columns: 1fr 1fr; gap: 8px; margin-bottom: 18px; }
</style>
