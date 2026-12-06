<script setup>
import { ref, reactive, computed, onMounted } from 'vue'
import { useRouter, useRoute } from 'vue-router'
import { CATEGORIES, CONDITIONS, ANDROID_VERSIONS, COMPUTER_OS, isTech } from '../data/catalog'
import { IPHONES, IOS_MAJORS, IOS_VERSIONS, iosLabel } from '../data/apple'
import { loadAllDevices, photoUrl, updateDevice, addEvent } from '../lib/devices'
import { evaluate } from '../lib/valuation'

const router = useRouter()
const route = useRoute()

const devices = ref([])
const thumbs = ref({})
const device = ref(null)
const type = ref(null)
const busy = ref(false)
const error = ref('')
const done = ref(null)

const f = reactive({}) // champs du formulaire

const TYPES = {
  damage:   { icon: '💥', label: 'Dégâts', hint: 'Chute, écran cassé, élément qui ne marche plus' },
  repair:   { icon: '🔧', label: 'Réparation', hint: 'Pièce changée, élément remis en état' },
  battery:  { icon: '🔋', label: 'Batterie', hint: 'Baisse de capacité, batterie remplacée' },
  software: { icon: '⬆️', label: 'Mise à jour logicielle', hint: 'Nouvelle version du système ou du firmware' },
  sale:     { icon: '💸', label: 'Revente', hint: "L'appareil quitte ta collection" },
  other:    { icon: '📝', label: 'Autre', hint: 'Une note libre dans l\'historique' },
}

onMounted(async () => {
  devices.value = (await loadAllDevices().catch(() => [])).filter((d) => d.status === 'owned' && isTech(d))
  for (const d of devices.value) if (d.photo_path) photoUrl(d.photo_path).then((u) => (thumbs.value[d.id] = u))
  const pre = devices.value.find((d) => d.id === route.query.device)
  if (pre) device.value = pre
})

const hasBattery = computed(() => device.value && device.value.category !== 'console' || device.value?.specs?.batteryState)
const iphone = computed(() => IPHONES.find((p) => p.name === device.value?.model))
const iosMajors = computed(() => {
  const p = iphone.value
  if (!p) return IOS_MAJORS
  return IOS_MAJORS.filter((m) => m >= p.iosMin && (p.iosMax == null || m <= p.iosMax))
})
const working = computed(() => Object.entries(device.value?.specs?.working ?? {}))

function chooseType(t) {
  type.value = t
  error.value = ''
  for (const k of Object.keys(f)) delete f[k]
  const s = device.value.specs ?? {}
  f.description = ''
  f.condition = device.value.condition
  f.parts = {}
  if (t === 'battery') Object.assign(f, { batteryHealth: s.batteryHealth ?? null, batteryState: s.batteryState, holdsCharge: s.holdsCharge ?? 'Oui' })
  if (t === 'repair') f.batteryReplaced = false
  if (t === 'software') Object.assign(f, { iosMajor: null, iosVersion: '', androidVersion: s.androidVersion, skin: s.skin ?? '', firmware: s.firmware ?? '', os: s.os, osVersion: s.osVersion ?? '' })
  if (t === 'sale') Object.assign(f, { salePrice: device.value.estimated_price ?? null })
}

// ---------- Application du changement à la fiche ----------
function buildUpdated() {
  const d = device.value
  const specs = JSON.parse(JSON.stringify(d.specs ?? {}))
  let condition = d.condition
  let status = d.status
  let description = f.description?.trim() || ''
  const summary = []

  if (type.value === 'damage') {
    const hit = Object.entries(f.parts).filter(([, v]) => v).map(([p]) => p)
    if (!hit.length && f.condition === d.condition && !description) throw new Error('Indique ce qui a été endommagé.')
    hit.forEach((p) => (specs.working[p] = false))
    if (hit.length) summary.push(`HS : ${hit.join(', ')}`)
    condition = f.condition
  }
  if (type.value === 'repair') {
    const fixed = Object.entries(f.parts).filter(([, v]) => v).map(([p]) => p)
    if (!fixed.length && !f.batteryReplaced && f.condition === d.condition && !description) throw new Error('Indique ce qui a été réparé.')
    fixed.forEach((p) => (specs.working[p] = true))
    if (fixed.length) summary.push(`Réparé : ${fixed.join(', ')}`)
    if (f.batteryReplaced) {
      if (d.category === 'iphone') specs.batteryHealth = 100
      else specs.batteryState = 'Remplacée'
      if ('holdsCharge' in specs) specs.holdsCharge = 'Oui'
      summary.push('Batterie remplacée')
    }
    condition = f.condition
  }
  if (type.value === 'battery') {
    if (d.category === 'iphone') {
      const h = Number(f.batteryHealth)
      if (!h || h < 1 || h > 100) throw new Error('Battery Health : entre 1 et 100 %.')
      summary.push(`Battery Health ${specs.batteryHealth != null ? specs.batteryHealth + ' %' : 'inconnue'} → ${h} %`)
      specs.batteryHealth = h
    } else {
      specs.batteryState = f.batteryState
      summary.push(`Batterie : ${f.batteryState ?? 'inconnue'}`)
    }
    if (f.holdsCharge) specs.holdsCharge = f.holdsCharge
  }
  if (type.value === 'software') {
    if (d.category === 'iphone') {
      if (!f.iosMajor || !f.iosVersion) throw new Error('Indique la nouvelle version d\'iOS.')
      const v = `${iosLabel(f.iosMajor)} (${f.iosVersion})`
      summary.push(`${specs.iosVersion ?? '?'} → ${v}`)
      specs.iosVersion = v
    } else if (d.category === 'android') {
      summary.push(`Android ${specs.androidVersion ?? '?'} → ${f.androidVersion}`)
      specs.androidVersion = f.androidVersion
      if (f.skin) specs.skin = f.skin
    } else if (d.category === 'computer') {
      summary.push(`${f.os} ${f.osVersion}`.trim())
      specs.os = f.os; specs.osVersion = f.osVersion || undefined
    } else {
      if (!f.firmware) throw new Error('Indique la nouvelle version.')
      summary.push(`${specs.firmware ?? '?'} → ${f.firmware}`)
      specs.firmware = f.firmware
    }
  }
  if (type.value === 'sale') {
    status = 'sold'
    if (f.salePrice) { specs.salePrice = Number(f.salePrice); summary.push(`Vendu ${f.salePrice} €`) }
    specs.soldAt = new Date().toISOString()
  }
  if (type.value === 'other' && !description) throw new Error('Écris une note.')
  if (condition !== d.condition) summary.push(`État : ${CONDITIONS.find((c) => c.value === condition)?.label}`)

  const updated = { ...d, specs, condition, status }
  return { updated, description: [summary.join(' · '), description].filter(Boolean).join('. ') }
}

const preview = computed(() => {
  if (!device.value || !type.value) return null
  try { return evaluate(buildUpdated().updated) } catch { return null }
})

async function apply() {
  error.value = ''
  busy.value = true
  try {
    const d = device.value
    const { updated, description } = buildUpdated()
    const before = { rarity: d.rarity_score, price: d.estimated_price }
    const v = evaluate(updated)
    const saved = await updateDevice(d.id, {
      specs: updated.specs, condition: updated.condition, status: updated.status,
      rarity_score: v.rarity, estimated_price: v.price,
    })
    await addEvent(d.id, type.value, description, {
      before, after: { rarity: v.rarity, price: v.price }, salePrice: updated.specs.salePrice,
    })
    done.value = { device: saved, before, after: v }
  } catch (e) { error.value = e.message } finally { busy.value = false }
}

function restart() {
  done.value = null; type.value = null; device.value = null
  router.replace('/changements')
  onMountedReload()
}
async function onMountedReload() {
  devices.value = (await loadAllDevices().catch(() => [])).filter((d) => d.status === 'owned' && isTech(d))
}

function back() {
  error.value = ''
  if (done.value) return router.push('/')
  if (type.value) type.value = null
  else if (device.value) device.value = null
  else router.push('/')
}
const euro = (n) => n == null ? '–' : Number(n).toLocaleString('fr-FR', { style: 'currency', currency: 'EUR', maximumFractionDigits: 0 })
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="back">←</button>
      <span class="title">Déclarer un changement</span>
    </header>

    <main class="content">
      <!-- 1. Choix de l'appareil -->
      <template v-if="!device">
        <p class="muted">Sur quel appareil ?</p>
        <p v-if="!devices.length" class="card muted">Aucun appareil en collection.</p>
        <button v-for="d in devices" :key="d.id" class="card row" @click="device = d">
          <img v-if="thumbs[d.id]" :src="thumbs[d.id]" alt="" />
          <span v-else class="icon">{{ CATEGORIES[d.category]?.icon }}</span>
          <div class="info"><strong>{{ d.brand }} {{ d.model }}</strong><span class="muted">{{ CATEGORIES[d.category]?.label }}</span></div>
        </button>
      </template>

      <!-- 2. Type de changement -->
      <template v-else-if="!type && !done">
        <div class="card current">
          <span class="muted">Appareil</span>
          <strong>{{ device.brand }} {{ device.model }}</strong>
        </div>
        <p class="muted">Que s'est-il passé ?</p>
        <div class="types">
          <button v-for="(t, k) in TYPES" v-show="k !== 'battery' || hasBattery" :key="k" class="card type" @click="chooseType(k)">
            <span class="icon">{{ t.icon }}</span><strong>{{ t.label }}</strong><span class="muted">{{ t.hint }}</span>
          </button>
        </div>
      </template>

      <!-- 3. Détails -->
      <form v-else-if="!done" class="card form" @submit.prevent="apply">
        <h2>{{ TYPES[type].icon }} {{ TYPES[type].label }}</h2>
        <p class="muted sub">{{ device.brand }} {{ device.model }}</p>

        <!-- Dégâts -->
        <template v-if="type === 'damage'">
          <fieldset>
            <legend>Qu'est-ce qui ne marche plus ?</legend>
            <div class="chips">
              <button v-for="[part, ok] in working" :key="part" type="button" :disabled="!ok"
                :class="{ ko: f.parts[part], off: !ok }" @click="f.parts[part] = !f.parts[part]">
                {{ !ok ? '✕ ' + part + ' (déjà HS)' : (f.parts[part] ? '✕ ' : '') + part }}
              </button>
            </div>
          </fieldset>
        </template>

        <!-- Réparation -->
        <template v-if="type === 'repair'">
          <fieldset>
            <legend>Qu'est-ce qui a été réparé ?</legend>
            <div class="chips">
              <button v-for="[part, ok] in working.filter(([, o]) => !o)" :key="part" type="button"
                :class="{ ok: f.parts[part] }" @click="f.parts[part] = !f.parts[part]">
                {{ f.parts[part] ? '✓ ' : '✕ ' }}{{ part }}
              </button>
              <span v-if="!working.some(([, o]) => !o)" class="muted">Aucun élément n'est déclaré HS.</span>
            </div>
          </fieldset>
          <label v-if="device.category !== 'console'" class="check"><input v-model="f.batteryReplaced" type="checkbox" /> Batterie remplacée</label>
        </template>

        <!-- État (dégâts et réparation) -->
        <label v-if="type === 'damage' || type === 'repair'">État général après
          <select v-model="f.condition"><option v-for="c in CONDITIONS" :key="c.value" :value="c.value">{{ c.label }}</option></select>
        </label>

        <!-- Batterie -->
        <template v-if="type === 'battery'">
          <label v-if="device.category === 'iphone'">Nouvelle Battery Health (%)
            <input v-model.number="f.batteryHealth" type="number" min="1" max="100" required />
            <small class="muted">Avant : {{ device.specs?.batteryHealth != null ? device.specs.batteryHealth + ' %' : 'inconnue' }}</small>
          </label>
          <label v-else>État de la batterie
            <select v-model="f.batteryState"><option :value="undefined">Inconnu</option><option>Bon</option><option>Moyen</option><option>Faible</option><option>HS</option><option>Remplacée</option></select>
          </label>
          <label v-if="device.category !== 'iphone'">Tient la charge ?
            <select v-model="f.holdsCharge"><option>Oui</option><option>Moyennement</option><option>Non</option></select>
          </label>
        </template>

        <!-- Logiciel -->
        <template v-if="type === 'software'">
          <p class="muted small">Version actuelle : {{ device.specs?.iosVersion || device.specs?.androidVersion || [device.specs?.os, device.specs?.osVersion].filter(Boolean).join(' ') || device.specs?.firmware || 'non renseignée' }}</p>
          <div v-if="device.category === 'iphone'" class="row2">
            <label>Système
              <select v-model="f.iosMajor" required><option :value="null" disabled>Choisir</option><option v-for="m in iosMajors" :key="m" :value="m">{{ iosLabel(m) }}</option></select>
            </label>
            <label>Version exacte
              <input v-model="f.iosVersion" list="ios-v" :disabled="!f.iosMajor" required />
              <datalist id="ios-v"><option v-for="v in IOS_VERSIONS[f.iosMajor] ?? []" :key="v" :value="v" /></datalist>
            </label>
          </div>
          <template v-else-if="device.category === 'android'">
            <label>Version d'Android<select v-model="f.androidVersion"><option v-for="v in ANDROID_VERSIONS" :key="v">{{ v }}</option></select></label>
            <label>Logiciel de la marque et version<input v-model="f.skin" placeholder="ex : One UI 6.1" /></label>
          </template>
          <div v-else-if="device.category === 'computer'" class="row2">
            <label>Système<select v-model="f.os"><option v-for="o in COMPUTER_OS" :key="o">{{ o }}</option></select></label>
            <label>Version<input v-model="f.osVersion" /></label>
          </div>
          <label v-else>Nouvelle version<input v-model="f.firmware" required /></label>
        </template>

        <!-- Revente -->
        <template v-if="type === 'sale'">
          <label>Prix de vente (€)
            <input v-model.number="f.salePrice" type="number" min="0" step="1" inputmode="numeric" />
            <small class="muted">Estimation TechCollect : {{ euro(device.estimated_price) }}</small>
          </label>
          <p class="muted small">L'appareil passera dans « Vendus » et ne comptera plus dans la valeur de ta collection. Tu pourras le remettre en collection depuis « Gérer les appareils ».</p>
        </template>

        <label>{{ type === 'other' ? 'Note' : 'Détails (facultatif)' }}
          <textarea v-model="f.description" rows="3" :placeholder="type === 'damage' ? 'ex : chute sur le carrelage, coin enfoncé' : ''" />
        </label>

        <div v-if="preview && type !== 'sale' && type !== 'other'" class="impact">
          <span class="muted">Après ce changement</span>
          <div>
            <span>Rareté {{ device.rarity_score ?? '–' }} → <strong>{{ preview.rarity }}</strong></span>
            <span>Valeur {{ euro(device.estimated_price) }} → <strong>{{ euro(preview.price) }}</strong></span>
          </div>
        </div>

        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn primary" :disabled="busy">{{ busy ? 'Enregistrement…' : 'Enregistrer le changement' }}</button>
      </form>

      <!-- 4. Terminé -->
      <section v-if="done" class="card form centered">
        <span class="big">{{ TYPES[type].icon }}</span>
        <h2>Changement enregistré</h2>
        <p class="muted">{{ done.device.brand }} {{ done.device.model }}</p>
        <div v-if="type !== 'sale' && type !== 'other'" class="impact">
          <div>
            <span>Rareté {{ done.before.rarity ?? '–' }} → <strong>{{ done.after.rarity }}</strong></span>
            <span>Valeur {{ euro(done.before.price) }} → <strong>{{ euro(done.after.price) }}</strong></span>
          </div>
        </div>
        <p v-else-if="type === 'sale'" class="muted">L'appareil est maintenant dans tes ventes.</p>
        <button class="btn primary" @click="router.push('/')">Retour à l'accueil</button>
        <button class="btn" @click="restart">Déclarer un autre changement</button>
      </section>
    </main>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; gap: 12px;
  padding: calc(env(safe-area-inset-top) + 12px) 16px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 700; }
.content { max-width: 640px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 10px; }
.content > p { margin: 4px 0; }
.row { width: 100%; display: flex; align-items: center; gap: 12px; padding: 10px 14px; cursor: pointer; color: inherit; font: inherit; text-align: left; }
.row:hover, .type:hover { border-color: var(--accent); }
.row img { width: 48px; height: 48px; border-radius: 10px; object-fit: cover; }
.row .icon { width: 48px; text-align: center; font-size: 1.7rem; }
.info { display: flex; flex-direction: column; }
.info span { font-size: 0.82rem; }
.current { display: flex; flex-direction: column; gap: 2px; padding: 12px 16px; }
.types { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 10px; }
.type { display: flex; flex-direction: column; gap: 4px; align-items: flex-start; text-align: left; cursor: pointer; color: inherit; font: inherit; }
.type .icon { font-size: 1.8rem; }
.type .muted { font-size: 0.8rem; }
.form { display: flex; flex-direction: column; gap: 14px; }
.form h2 { margin: 0; font-size: 1.2rem; }
.sub { margin: -10px 0 0; }
.small { font-size: 0.85rem; margin: 0; }
.row2 { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
fieldset { border: 0; padding: 0; margin: 0; }
legend { color: var(--muted); font-size: 0.9rem; margin-bottom: 8px; padding: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips button {
  background: var(--bg); border: 1px solid var(--line); border-radius: 99px; color: var(--text);
  font: inherit; font-size: 0.88rem; padding: 8px 14px; cursor: pointer;
}
.chips button.ko { border-color: rgba(255, 59, 48, 0.6); color: var(--danger); background: rgba(255, 59, 48, 0.08); }
.chips button.ok { border-color: rgba(52, 199, 89, 0.6); color: var(--accent); background: var(--accent-soft); }
.chips button.off { opacity: 0.45; cursor: default; }
.check { flex-direction: row; align-items: center; gap: 8px; color: var(--text); }
.check input { width: 18px; height: 18px; }
.impact { background: var(--accent-soft); border-radius: 12px; padding: 12px 14px; display: flex; flex-direction: column; gap: 6px; }
.impact div { display: flex; flex-direction: column; gap: 4px; }
.centered { text-align: center; align-items: center; }
.centered .btn { width: 100%; }
.big { font-size: 3rem; }
</style>
