<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { supabase } from '../lib/supabase'
import { auth } from '../lib/auth'
import { loadAllDevices } from '../lib/devices'
import { CATEGORIES, isTech } from '../data/catalog'
import { rarityLabel } from '../lib/valuation'

const router = useRouter()
const route = useRoute()

const devices = ref([])
const opens = ref([])
const loading = ref(true)

// Mois affiché (par défaut : le mois précédent pendant la 1re semaine, sinon le mois en cours)
function defaultMonth() {
  const d = new Date()
  if (d.getDate() <= 7) d.setMonth(d.getMonth() - 1)
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
const month = ref(route.query.m || defaultMonth())

const label = computed(() => {
  const [y, m] = month.value.split('-').map(Number)
  return new Date(y, m - 1, 1).toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' })
})
const inMonth = (iso) => iso && iso.slice(0, 7) === month.value

onMounted(async () => {
  const [d, o] = await Promise.all([
    loadAllDevices().catch(() => []),
    supabase.from('app_opens').select('day').then((r) => r.data ?? []),
  ])
  devices.value = d.filter(isTech)
  opens.value = o.map((x) => x.day)
  loading.value = false
})

const added = computed(() => devices.value.filter((d) => inMonth(d.created_at)))
const sold = computed(() => devices.value.filter((d) => d.status === 'sold' && inMonth(d.specs?.soldAt)))
const monthOpens = computed(() => opens.value.filter((day) => inMonth(day)).length)
const totalOpens = computed(() => opens.value.length)
const addedValue = computed(() => added.value.reduce((t, d) => t + Number(d.estimated_price || 0), 0))
const rarest = computed(() => [...added.value].sort((a, b) => (b.rarity_score ?? 0) - (a.rarity_score ?? 0))[0])
const topCategory = computed(() => {
  const count = {}
  for (const d of added.value) count[d.category] = (count[d.category] ?? 0) + 1
  const best = Object.entries(count).sort((a, b) => b[1] - a[1])[0]
  return best ? CATEGORIES[best[0]] : null
})
const collectionSize = computed(() => devices.value.filter((d) => d.status === 'owned' && d.created_at.slice(0, 7) <= month.value).length)

// Navigation entre les mois
const firstMonth = computed(() => {
  const dates = [...devices.value.map((d) => d.created_at), ...opens.value].filter(Boolean).sort()
  return (dates[0] || new Date().toISOString()).slice(0, 7)
})
const currentMonth = new Date().toISOString().slice(0, 7)
function shift(n) {
  const [y, m] = month.value.split('-').map(Number)
  const d = new Date(y, m - 1 + n, 1)
  month.value = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`
}
watch(month, (m) => router.replace({ query: { m } }))

const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
const verdict = computed(() => {
  const n = added.value.length
  if (n === 0) return 'Un mois calme. Ta collection a pris des vacances 😴'
  if (n === 1) return 'Une nouvelle pièce rejoint la vitrine.'
  if (n <= 3) return 'Un beau mois de chasse !'
  return 'Mois de folie : tu as dévalisé les brocantes 🔥'
})
</script>

<template>
  <div class="wrapped">
    <header class="top">
      <button class="btn ghost small" @click="router.push('/')">✕</button>
      <div class="nav">
        <button class="btn ghost small" :disabled="month <= firstMonth" @click="shift(-1)">‹</button>
        <span>{{ label }}</span>
        <button class="btn ghost small" :disabled="month >= currentMonth" @click="shift(1)">›</button>
      </div>
      <span />
    </header>

    <main v-if="!loading" class="slides">
      <section class="slide intro">
        <p class="kicker">TechCollect</p>
        <h1>WrappedUp</h1>
        <p class="month">{{ label }}</p>
        <p class="hello">Salut {{ auth.pseudo }} 👋</p>
        <p v-if="month === currentMonth" class="muted">Mois en cours : les chiffres bougent encore.</p>
      </section>

      <section class="slide big-number">
        <span class="label">Nouveaux appareils</span>
        <strong>{{ added.length }}</strong>
        <p>{{ verdict }}</p>
        <ul v-if="added.length" class="mini">
          <li v-for="d in added.slice(0, 6)" :key="d.id">{{ CATEGORIES[d.category]?.icon }} {{ d.brand }} {{ d.model }}</li>
          <li v-if="added.length > 6" class="muted">et {{ added.length - 6 }} autre{{ added.length - 6 > 1 ? 's' : '' }}…</li>
        </ul>
      </section>

      <section class="slide big-number alt">
        <span class="label">Connexions ce mois-ci</span>
        <strong>{{ monthOpens }}</strong>
        <p>jour{{ monthOpens > 1 ? 's' : '' }} où tu as ouvert TechCollect</p>
        <p class="muted">{{ totalOpens }} connexion{{ totalOpens > 1 ? 's' : '' }} depuis la création de ton compte</p>
      </section>

      <section v-if="rarest" class="slide highlight">
        <span class="label">Ta trouvaille du mois</span>
        <span class="emoji">{{ CATEGORIES[rarest.category]?.icon }}</span>
        <h2>{{ rarest.brand }} {{ rarest.model }}</h2>
        <p><strong>{{ rarest.rarity_score }}/100</strong> · {{ rarityLabel(rarest.rarity_score ?? 0) }}</p>
      </section>

      <section v-if="added.length" class="slide grid">
        <div><span class="label">Valeur ajoutée</span><strong>{{ euro(addedValue) }}</strong></div>
        <div v-if="topCategory"><span class="label">Catégorie du mois</span><strong>{{ topCategory.icon }} {{ topCategory.label }}</strong></div>
        <div><span class="label">Taille de la collection</span><strong>{{ collectionSize }}</strong></div>
        <div v-if="sold.length"><span class="label">Appareils vendus</span><strong>{{ sold.length }}</strong></div>
      </section>

      <section class="slide outro">
        <p>Rendez-vous le mois prochain 📦</p>
        <button class="btn primary" @click="router.push('/ajouter')">＋ Ajouter un appareil</button>
      </section>
    </main>
    <p v-else class="muted loading">Préparation de ton WrappedUp…</p>
  </div>
</template>

<style scoped>
.wrapped { min-height: 100dvh; }
.top {
  position: sticky; top: 0; z-index: 5; display: grid; grid-template-columns: 48px 1fr 48px; align-items: center;
  padding: calc(env(safe-area-inset-top) + 10px) 12px 10px; background: var(--bar-bg); backdrop-filter: var(--glass-filter);
}
.nav { display: flex; align-items: center; justify-content: center; gap: 8px; text-transform: capitalize; font-weight: 600; }
.slides { max-width: 560px; margin: 0 auto; padding: 16px; display: flex; flex-direction: column; gap: 16px; }
.slide {
  border-radius: 24px; padding: 32px 24px; min-height: 240px; display: flex; flex-direction: column;
  justify-content: center; gap: 10px; background: var(--panel); border: 1px solid var(--line); box-shadow: var(--glass-shadow);
  backdrop-filter: var(--glass-filter);
  animation: rise 0.5s ease both;
}
.slide:nth-child(2) { animation-delay: 0.08s; } .slide:nth-child(3) { animation-delay: 0.16s; }
.slide:nth-child(4) { animation-delay: 0.24s; } .slide:nth-child(5) { animation-delay: 0.32s; }
@keyframes rise { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }
.intro { background: linear-gradient(135deg, #34c759, #0a84ff); color: #fff; text-align: center; min-height: 300px; }
.intro .muted { color: rgba(255, 255, 255, 0.85); }
.kicker { margin: 0; font-weight: 700; letter-spacing: 0.15em; text-transform: uppercase; font-size: 0.8rem; }
.intro h1 { margin: 0; font-size: 3rem; letter-spacing: -0.03em; }
.month { margin: 0; font-size: 1.3rem; font-weight: 700; text-transform: capitalize; }
.hello { margin: 8px 0 0; }
.label { color: var(--muted); font-size: 0.85rem; text-transform: uppercase; letter-spacing: 0.08em; font-weight: 600; }
.big-number strong { font-size: 5rem; line-height: 1; color: var(--accent); letter-spacing: -0.04em; }
.big-number p { margin: 0; font-size: 1.05rem; }
.alt { background: linear-gradient(160deg, rgba(175, 82, 222, 0.22), var(--panel)); }
.alt strong { color: var(--purple); }
.mini { list-style: none; margin: 8px 0 0; padding: 0; display: flex; flex-direction: column; gap: 4px; font-size: 0.95rem; }
.highlight { text-align: center; align-items: center; background: linear-gradient(160deg, rgba(255, 159, 10, 0.25), var(--panel)); }
.highlight .emoji { font-size: 3.5rem; }
.highlight h2 { margin: 0; font-size: 1.6rem; }
.highlight p { margin: 0; color: var(--warn-text); }
.grid { display: grid; grid-template-columns: 1fr 1fr; gap: 18px; min-height: 0; }
.grid div { display: flex; flex-direction: column; gap: 6px; }
.grid strong { font-size: 1.4rem; }
.outro { text-align: center; align-items: center; min-height: 160px; }
.outro p { font-size: 1.1rem; margin: 0 0 8px; }
.loading { text-align: center; padding: 40px; }
</style>
