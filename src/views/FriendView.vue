<script setup>
import MorphTransition from '../components/MorphTransition.vue'
import { ref, computed, onMounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import DeviceDetail from '../components/DeviceDetail.vue'
import ReportSheet from '../components/ReportSheet.vue'
import RefreshButton from '../components/RefreshButton.vue'
import { isMinor } from '../lib/auth'
import { CATEGORIES, VISIBILITY, isTech } from '../data/catalog'
import { photoUrl } from '../lib/devices'
import { collectionScore, rarityLabel } from '../lib/valuation'
import { devicesOf, pseudosFor, loadRelations, social, friendStatus } from '../lib/social'

const route = useRoute()
const router = useRouter()
const id = route.params.id
const pseudo = ref('')
const devices = ref([])
const thumbs = ref({})
const loading = ref(true)
const selected = ref(null)
const reporting = ref(false)
const minor = computed(() => isMinor())

onMounted(async () => {
  if (!social.loaded) await loadRelations()
  pseudo.value = (await pseudosFor([id]))[id]
  devices.value = (await devicesOf(id)).filter(isTech)
  for (const d of devices.value) if (d.photo_path) photoUrl(d.photo_path).then((u) => (thumbs.value[d.id] = u))
  loading.value = false
})

const isFriend = computed(() => friendStatus(id) === 'friend')
const total = computed(() => devices.value.reduce((t, d) => t + Number(d.estimated_price || 0), 0))
const score = computed(() => collectionScore(devices.value))
const euro = (n) => Number(n || 0).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="router.back()">←</button>
      <Avatar :name="pseudo" :size="34" />
      <span class="title">{{ pseudo }}</span>
      <button v-if="isFriend" class="btn small" @click="router.push(`/messages/${id}`)">💬 Message</button>
      <button v-if="minor" class="btn ghost small" title="Signaler" aria-label="Signaler ce compte" @click="reporting = true">🚩</button>
      <RefreshButton />
    </header>

    <main class="content">
      <p v-if="loading" class="muted">Chargement…</p>
      <template v-else>
        <section class="card summary">
          <div><strong>{{ devices.length }}</strong><span class="muted">appareil{{ devices.length > 1 ? 's' : '' }} visible{{ devices.length > 1 ? 's' : '' }}</span></div>
          <div v-if="devices.length >= 3"><strong class="accent">{{ score }}/100</strong><span class="muted">{{ rarityLabel(score ?? 0) }}</span></div>
          <div v-if="devices.length >= 3"><strong>{{ euro(total) }}</strong><span class="muted">valeur</span></div>
        </section>
        <p v-if="!isFriend" class="muted note">Vous n'êtes pas amis : tu ne vois que ses appareils exposés en brocante.</p>
        <div v-if="!devices.length" class="card muted empty">Aucun appareil visible pour l'instant.</div>
        <div v-else class="grid">
          <button v-for="d in devices" :key="d.id" class="card device" @click="selected = d">
            <img v-if="thumbs[d.id]" :src="thumbs[d.id]" class="thumb" alt="" />
            <span v-else class="icon">{{ CATEGORIES[d.category]?.icon }}</span>
            <strong>{{ d.brand }} {{ d.model }}</strong>
            <span class="muted">{{ VISIBILITY[d.visibility]?.icon }} {{ CATEGORIES[d.category]?.label }}</span>
            <span v-if="d.rarity_score != null" class="badge">{{ d.rarity_score }}/100</span>
          </button>
        </div>
      </template>
    </main>
    <MorphTransition>
      <DeviceDetail v-if="selected" :device="selected" @close="selected = null" />
    </MorphTransition>
    <MorphTransition>
      <ReportSheet v-if="reporting" :target-user="id" :target-name="pseudo" @close="reporting = false" />
    </MorphTransition>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; flex: 1; }
.content { max-width: 1000px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 14px; }
.summary { display: flex; gap: 24px; flex-wrap: wrap; }
.summary div { display: flex; flex-direction: column; }
.summary strong { font-size: 1.5rem; }
.note { margin: 0; font-size: 0.88rem; }
.empty { text-align: center; }
.grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(160px, 1fr)); gap: 12px; }
.device { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; text-align: left; cursor: pointer; color: inherit; font: inherit; position: relative; }
.device:hover { border-color: var(--accent); }
.device .icon { font-size: 2rem; }
.device .muted { font-size: 0.82rem; }
.thumb { width: 100%; aspect-ratio: 4 / 3; object-fit: cover; border-radius: 10px; }
.badge { position: absolute; top: 12px; right: 12px; background: var(--chip); color: var(--accent); font-size: 0.75rem; font-weight: 700; padding: 2px 8px; border-radius: 99px; }
</style>
