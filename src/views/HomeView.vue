<script setup>
const logo = import.meta.env.BASE_URL + 'favicon.svg'
import { ref, computed, onMounted } from 'vue'
import { supabase } from '../lib/supabase'
import { auth, signOut } from '../lib/auth'
import { useRouter } from 'vue-router'
import DeviceDetail from '../components/DeviceDetail.vue'
import { CATEGORIES as CATEGORY } from '../data/catalog'
import { photoUrl } from '../lib/devices'

const router = useRouter()
const thumbs = ref({})

const devices = ref([])
const loading = ref(true)
const loadError = ref('')
const selected = ref(null)


const owned = computed(() => devices.value.filter((d) => d.status === 'owned'))
const unlocked = computed(() => owned.value.length >= 3)
const totalValue = computed(() => owned.value.reduce((s, d) => s + Number(d.estimated_price || 0), 0))
const collectionScore = computed(() => {
  const scored = owned.value.filter((d) => d.rarity_score != null)
  if (!scored.length) return null
  return Math.round(scored.reduce((s, d) => s + d.rarity_score, 0) / scored.length)
})

const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })

async function load() {
  loading.value = true
  const { data, error } = await supabase.from('devices').select('*').order('created_at', { ascending: false })
  if (error) loadError.value = "Impossible de charger la collection. As-tu bien lancé le script SQL dans Supabase ?"
  else {
    devices.value = data
    for (const d of data) if (d.photo_path) photoUrl(d.photo_path).then((u) => (thumbs.value[d.id] = u))
  }
  loading.value = false
}

function soon(what) {
  alert(`« ${what} » arrive à la prochaine étape.`)
}

onMounted(load)
</script>

<template>
  <div class="home">
    <header class="topbar">
      <div class="title">
        <img :src="logo" alt="" />
        <span>TechCollect</span>
      </div>
      <div class="user">
        <span class="muted">{{ auth.pseudo }}</span>
        <button class="btn ghost small" @click="signOut">Déconnexion</button>
      </div>
    </header>

    <main class="content">
      <!-- Bilan de la collection -->
      <section class="card summary">
        <div class="stat">
          <span class="value">{{ owned.length }}</span>
          <span class="muted">appareil{{ owned.length > 1 ? 's' : '' }}</span>
        </div>
        <template v-if="unlocked">
          <div class="stat">
            <span class="value accent">{{ collectionScore ?? '–' }}<small>/100</small></span>
            <span class="muted">rareté de la collection</span>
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
      </section>

      <!-- Actions -->
      <section class="actions">
        <button class="btn primary" @click="router.push('/ajouter')">＋ Ajouter un appareil</button>
        <button class="btn" @click="soon('Gérer les appareils')">Gérer les appareils</button>
        <button class="btn" @click="soon('Déclarer des changements')">Déclarer des changements</button>
      </section>

      <!-- Collection -->
      <section>
        <h2 class="section-title">Ma collection</h2>
        <p v-if="loading" class="muted">Chargement…</p>
        <p v-else-if="loadError" class="error">{{ loadError }}</p>
        <div v-else-if="!devices.length" class="card empty">
          <p>Ta collection est vide pour l'instant.</p>
          <p class="muted">Commence par ajouter ton premier appareil.</p>
          <button class="btn primary" style="margin-top:14px" @click="router.push('/ajouter')">＋ Ajouter un appareil</button>
        </div>
        <div v-else class="grid">
          <button v-for="d in devices" :key="d.id" class="card device" :class="{ sold: d.status === 'sold' }" @click="selected = d">
            <img v-if="thumbs[d.id]" :src="thumbs[d.id]" class="thumb" alt="" />
            <span v-else class="icon">{{ CATEGORY[d.category]?.icon }}</span>
            <strong>{{ d.brand }} {{ d.model }}</strong>
            <span class="muted">{{ CATEGORY[d.category]?.label }}</span>
            <span v-if="d.rarity_score != null" class="badge">{{ d.rarity_score }}/100</span>
          </button>
        </div>
      </section>
    </main>

    <DeviceDetail v-if="selected" :device="selected" @close="selected = null" />
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5;
  display: flex; justify-content: space-between; align-items: center;
  padding: calc(env(safe-area-inset-top) + 12px) 20px 12px;
  background: rgba(13, 15, 20, 0.85); backdrop-filter: blur(12px);
  border-bottom: 1px solid var(--line);
}
.title { display: flex; align-items: center; gap: 10px; font-weight: 700; font-size: 1.1rem; }
.title img { width: 28px; height: 28px; }
.user { display: flex; align-items: center; gap: 12px; }
.content { max-width: 1000px; margin: 0 auto; padding: 20px; display: flex; flex-direction: column; gap: 20px; }

.summary { display: flex; flex-wrap: wrap; gap: 24px; align-items: center; }
.stat { display: flex; flex-direction: column; }
.stat .value { font-size: 1.8rem; font-weight: 700; letter-spacing: -0.02em; }
.stat small { font-size: 0.9rem; color: var(--muted); }
.locked { flex: 1; min-width: 200px; margin: 0; }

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
.badge {
  position: absolute; top: 12px; right: 12px;
  background: var(--accent-soft); color: var(--accent);
  font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 99px;
}

.thumb { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; }
.device.sold { opacity: 0.5; }
</style>
