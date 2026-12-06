<script setup>
import { ref, reactive, computed, watch } from 'vue'
import { useRouter } from 'vue-router'
import ModelPicker from '../components/ModelPicker.vue'
import VisibilityPicker from '../components/VisibilityPicker.vue'
import { IPHONES, IPHONE_STORAGE, IOS_MAJORS, IOS_VERSIONS, iosLabel, IPODS } from '../data/apple'
import {
  CATEGORIES, CONDITIONS, COMPONENTS, ANDROID_BRANDS, ANDROID_SKINS, ANDROID_VERSIONS,
  CONSOLE_BRANDS, CONSOLE_REGIONS, CONSOLE_MODS, MP3_BRANDS, COMPUTER_BRANDS, COMPUTER_OS, OTHER_TYPES,
  RAM_TYPES, STORAGE_TYPES,
} from '../data/catalog'
import { createDevice, uploadPhoto, loadCustomModels, addCustomModel } from '../lib/devices'
import { evaluate, rarityLabel } from '../lib/valuation'

const router = useRouter()

// ---------- Étapes : 0 catégorie · 1 caractéristiques · 2 état et photo · 3 récap · 4 terminé ----------
const step = ref(0)
const category = ref(null)
const error = ref('')
const saving = ref(false)
const saved = ref(null)
const customModels = ref([])
const result = ref(null)
const preview = computed(() => (category.value && category.value !== 'other' ? evaluate(record.value) : null))

const pick = reactive({ brand: null, model: '', isCustom: false })
const s = reactive({}) // caractéristiques propres à la catégorie
const common = reactive({ condition: '', working: {}, notes: '', visibility: 'garage' })
const photo = reactive({ file: null, preview: null })

function resetForm() {
  Object.assign(pick, { brand: null, model: '', isCustom: false })
  for (const k of Object.keys(s)) delete s[k]
  Object.assign(common, { condition: '', working: {}, notes: '', visibility: 'garage' })
  Object.assign(photo, { file: null, preview: null })
  error.value = ''
}

async function chooseCategory(cat) {
  resetForm()
  category.value = cat
  // Valeurs par défaut
  if (cat === 'iphone' || cat === 'ipod') pick.brand = 'Apple'
  if (cat === 'iphone') Object.assign(s, { batteryUnknown: false, batteryHealth: null, iosMajor: null, iosVersion: '' })
  if (['android', 'ipod', 'mp3'].includes(cat)) s.holdsCharge = 'Oui'
  if (cat === 'computer') Object.assign(s, { formFactor: 'Laptop', origin: 'Préassemblé' })
  if (cat === 'console') Object.assign(s, { modification: "D'origine", controllers: 1, box: false, manuals: false })
  if (cat === 'other') common.visibility = 'brocante'
  common.working = Object.fromEntries(COMPONENTS[cat].map((c) => [c, true]))
  step.value = 1
  customModels.value = await loadCustomModels(cat)
}

// ---------- iPhone : versions compatibles avec le modèle ----------
const iphone = computed(() => IPHONES.find((p) => p.name === pick.model))
const iosMajors = computed(() => {
  const p = iphone.value
  if (!p) return IOS_MAJORS
  return IOS_MAJORS.filter((m) => m >= p.iosMin && (p.iosMax == null || m <= p.iosMax))
})
watch(() => pick.model, () => {
  if (category.value !== 'iphone') return
  s.iosMajor = null
  s.iosVersion = ''
  // Adapte la liste « ce qui marche » au modèle : pas de Touch ID avant le 5s, pas de bouton Home à partir de l'iPhone X
  const m = pick.model
  const noBio = ['iPhone (2G)', 'iPhone 3G', 'iPhone 3GS', 'iPhone 4', 'iPhone 4S', 'iPhone 5', 'iPhone 5c'].includes(m)
  const hasHome = noBio || /iPhone [5-8]|SE/.test(m)
  const noJack = !noBio && !/iPhone (5s|6|SE \(1)/.test(m)
  common.working = Object.fromEntries(COMPONENTS.iphone
    .filter((c) => !(c === 'Face ID / Touch ID' && noBio) && !(c === 'Bouton Home' && !hasHome) && !(c === 'Prise jack' && noJack))
    .map((c) => [c, true]))
})

// ---------- iPod ----------
const ipod = computed(() => IPODS.find((p) => p.name === pick.model))
const ipodStorage = computed(() => ipod.value?.storage ?? ['512 Mo', '1 Go', '2 Go', '4 Go', '8 Go', '16 Go', '32 Go', '64 Go', '128 Go', '160 Go', '256 Go'])

// ---------- Catalogues pour le ModelPicker ----------
const catalogs = {
  iphone: { Apple: IPHONES.map((p) => p.name) },
  ipod: { Apple: IPODS.map((p) => p.name) },
  android: ANDROID_BRANDS,
  console: CONSOLE_BRANDS,
}
const skins = computed(() => ANDROID_SKINS[pick.brand] ?? [])

// ---------- Photo ----------
function onPhoto(e) {
  const file = e.target.files?.[0]
  if (!file) return
  if (photo.preview) URL.revokeObjectURL(photo.preview)
  photo.file = file
  photo.preview = URL.createObjectURL(file)
}

// ---------- Validation ----------
function validateStep1() {
  const c = category.value
  if (['iphone', 'ipod', 'android', 'console'].includes(c) && (!pick.brand || !pick.model)) return 'Choisis la marque et le modèle.'
  if (c === 'mp3' && (!s.brand || !s.model)) return 'Indique la marque et le modèle.'
  if (c === 'computer') {
    if (s.origin === 'Préassemblé' && (!s.brand || !s.model)) return 'Indique la marque et le modèle.'
    if (s.origin === 'Monté par moi' && !s.name) return 'Donne un nom à ta machine.'
    if (!s.os) return 'Choisis le système installé.'
    if (!s.cpu) return 'Indique au moins le processeur.'
  }
  if (c === 'iphone') {
    if (!s.iosVersion) return "Indique la version exacte d'iOS."
    if (!String(s.iosVersion).startsWith(String(s.iosMajor) + '.') && String(s.iosVersion) !== String(s.iosMajor))
      return `La version doit commencer par ${s.iosMajor}.`
    if (!s.batteryUnknown && (s.batteryHealth == null || s.batteryHealth < 1 || s.batteryHealth > 100))
      return 'Battery Health : entre 1 et 100 %, ou coche « Inconnue ».'
  }
  if (c === 'android' && !s.androidVersion) return "Choisis la version d'Android."
  if (c === 'other' && !s.name?.trim()) return "Donne un nom à ton objet."
  if (c === 'other' && s.askingPrice != null && s.askingPrice !== '' && (s.askingPrice < 0 || s.askingPrice > 1000000)) return 'Prix invalide.'
  return ''
}

function next() {
  error.value = ''
  if (step.value === 1) {
    const msg = validateStep1()
    if (msg) return (error.value = msg)
  }
  if (step.value === 2 && !common.condition) return (error.value = "Choisis l'état de l'appareil.")
  step.value++
  window.scrollTo({ top: 0 })
}
function back() {
  error.value = ''
  if (step.value === 1) { step.value = 0; category.value = null } else step.value--
}

// ---------- Construction de la fiche ----------
const record = computed(() => {
  const c = category.value
  const specs = {}
  let brand = pick.brand
  let model = pick.model

  if (c === 'iphone') {
    Object.assign(specs, {
      year: iphone.value?.year, storage: s.storage,
      iosVersion: s.iosVersion ? `${iosLabel(s.iosMajor)} (${s.iosVersion})` : undefined,
      batteryHealth: s.batteryUnknown ? null : Number(s.batteryHealth),
    })
  }
  if (c === 'android') {
    Object.assign(specs, {
      storage: s.storage, androidVersion: s.androidVersion,
      skin: [s.skin, s.skinVersion].filter(Boolean).join(' ') || undefined,
      holdsCharge: s.holdsCharge,
    })
  }
  if (c === 'ipod') {
    Object.assign(specs, {
      year: ipod.value?.year, storage: s.storage, firmware: s.firmware,
      batteryState: s.batteryState, holdsCharge: s.holdsCharge,
    })
  }
  if (c === 'mp3') {
    brand = s.brand; model = s.model
    Object.assign(specs, { storage: s.storage, firmware: s.firmware, batteryState: s.batteryState, holdsCharge: s.holdsCharge })
  }
  if (c === 'console') {
    Object.assign(specs, {
      region: s.region, firmware: s.firmware, modification: s.modification,
      controllers: s.controllers, accessories: s.accessories, box: !!s.box, manuals: !!s.manuals,
    })
  }
  if (c === 'computer') {
    const built = s.origin === 'Monté par moi'
    brand = built ? 'Config perso' : s.brand
    model = built ? s.name : s.model
    Object.assign(specs, {
      formFactor: s.formFactor, origin: s.origin, os: s.os, osVersion: s.osVersion,
      cpu: s.cpu, gpu: s.gpu,
      ram: [s.ramSize && `${s.ramSize} Go`, s.ramType].filter(Boolean).join(' ') || undefined,
      storage: [s.storageSize, s.storageType].filter(Boolean).join(' ') || undefined,
      motherboard: built ? s.motherboard : undefined, psu: built ? s.psu : undefined,
      screenSize: s.formFactor === 'Laptop' ? s.screenSize : undefined,
      batteryState: s.formFactor === 'Laptop' ? s.batteryState : undefined,
    })
  }
  if (c === 'other') {
    brand = s.type?.trim() || 'Objet'
    model = s.name.trim()
    Object.assign(specs, { description: s.description?.trim() || undefined, askingPrice: s.askingPrice === '' || s.askingPrice == null ? undefined : Number(s.askingPrice) })
  }
  if (['android', 'mp3', 'computer'].includes(c) && s.year) specs.year = Number(s.year)
  if (pick.isCustom && ['iphone', 'ipod', 'android', 'console'].includes(c)) specs.customModel = true
  if (c !== 'other') specs.working = { ...common.working }
  if (common.notes) specs.notes = common.notes
  for (const k of Object.keys(specs)) if (specs[k] === undefined || specs[k] === '') delete specs[k]
  return { category: c, brand, model, condition: common.condition, visibility: common.visibility, specs }
})

const recapRows = computed(() => {
  const r = record.value
  const rows = [[r.category === 'other' ? 'Objet' : 'Appareil', r.category === 'other' ? `${r.model} (${r.brand})` : `${r.brand ?? ''} ${r.model}`.trim()], ['État', CONDITIONS.find((x) => x.value === r.condition)?.label]]
  const labels = {
    year: 'Année', storage: 'Stockage', iosVersion: 'Version', batteryHealth: 'Battery Health', androidVersion: 'Android',
    skin: 'Surcouche', holdsCharge: 'Tient la charge', firmware: 'Logiciel', batteryState: 'Batterie', region: 'Région',
    modification: 'Modification', controllers: 'Manettes', accessories: 'Accessoires', box: 'Boîte', manuals: 'Notices',
    formFactor: 'Format', origin: 'Origine', os: 'Système', osVersion: 'Version', cpu: 'CPU', gpu: 'GPU', ram: 'RAM',
    motherboard: 'Carte mère', psu: 'Alimentation', screenSize: 'Écran (pouces)',
  }
  for (const [k, label] of Object.entries(labels)) {
    const v = r.specs[k]
    if (v === undefined) continue
    rows.push([label, v === true ? 'Oui' : v === false ? 'Non' : v === null ? 'Inconnue' : k === 'batteryHealth' ? `${v} %` : v])
  }
  if (r.category === 'other') {
    if (r.specs.description) rows.push(['Description', r.specs.description])
    if (r.specs.askingPrice != null) rows.push(['Prix demandé', `${r.specs.askingPrice} €`])
    rows.push(['Visibilité', 'En brocante uniquement'])
    return rows
  }
  const broken = Object.entries(r.specs.working).filter(([, ok]) => !ok).map(([p]) => p)
  rows.push(['Hors service', broken.length ? broken.join(', ') : 'Rien, tout fonctionne'])
  return rows
})

// ---------- Enregistrement ----------
async function save() {
  error.value = ''
  saving.value = true
  try {
    const r = record.value
    const photo_path = photo.file ? await uploadPhoto(photo.file) : null
    if (pick.isCustom && ['iphone', 'ipod', 'android', 'console'].includes(r.category))
      await addCustomModel(r.category, r.brand, r.model)
    const v = r.category === 'other' ? { rarity: null, price: null, factors: [] } : evaluate(r)
    saved.value = await createDevice({ ...r, photo_path, rarity_score: v.rarity, estimated_price: v.price })
    result.value = v
    step.value = 4
  } catch (e) {
    error.value = e.message
  } finally {
    saving.value = false
  }
}

function addAnother() {
  step.value = 0
  category.value = null
  saved.value = null
  result.value = null
  resetForm()
}

const stepNames = ['Type', 'Caractéristiques', 'État et photo', 'Vérification']
</script>

<template>
  <div class="page">
    <header class="topbar">
      <button class="btn ghost small" @click="step === 0 || step === 4 ? router.push('/') : back()">←</button>
      <span class="title">Ajouter un appareil</span>
      <span class="spacer" />
    </header>

    <main class="content">
      <!-- Progression -->
      <ol v-if="step < 4" class="progress">
        <li v-for="(n, i) in stepNames" :key="n" :class="{ done: i < step, current: i === step }">
          <span>{{ i + 1 }}</span><em>{{ n }}</em>
        </li>
      </ol>

      <!-- ÉTAPE 0 : catégorie -->
      <section v-if="step === 0" class="cats">
        <button v-for="(c, key) in CATEGORIES" :key="key" class="card cat" @click="chooseCategory(key)">
          <span class="icon">{{ c.icon }}</span>
          <strong>{{ c.label }}</strong>
          <span class="muted">{{ c.hint }}</span>
        </button>
      </section>

      <!-- ÉTAPE 1 : caractéristiques -->
      <form v-if="step === 1" class="card form" @submit.prevent="next">
        <h2>{{ CATEGORIES[category].icon }} {{ CATEGORIES[category].label }}</h2>

        <!-- iPhone -->
        <template v-if="category === 'iphone'">
          <ModelPicker :model-value="pick" @update:model-value="(v) => Object.assign(pick, v)" :catalog="catalogs.iphone" :custom-models="customModels" single-brand="Apple" />
          <label>Capacité
            <select v-model="s.storage"><option :value="undefined">Non précisée</option><option v-for="o in IPHONE_STORAGE" :key="o">{{ o }}</option></select>
          </label>
          <div class="row">
            <label>Système
              <select v-model="s.iosMajor" required>
                <option :value="null" disabled>Choisir</option>
                <option v-for="m in iosMajors" :key="m" :value="m">{{ iosLabel(m) }}</option>
              </select>
            </label>
            <label>Version exacte
              <input v-model="s.iosVersion" list="ios-versions" :disabled="!s.iosMajor" :placeholder="s.iosMajor ? `${s.iosMajor}.x.x` : '—'" inputmode="decimal" required />
              <datalist id="ios-versions"><option v-for="v in IOS_VERSIONS[s.iosMajor] ?? []" :key="v" :value="v" /></datalist>
            </label>
          </div>
          <label>Battery Health (capacité maximale)
            <div class="inline">
              <input v-model.number="s.batteryHealth" type="number" min="1" max="100" :disabled="s.batteryUnknown" placeholder="ex : 87" />
              <span class="muted">%</span>
              <label class="check"><input v-model="s.batteryUnknown" type="checkbox" /> Inconnue</label>
            </div>
            <small class="muted">Réglages › Batterie › État de la batterie (à partir d'iOS 11.3).</small>
          </label>
        </template>

        <!-- Android -->
        <template v-if="category === 'android'">
          <ModelPicker :model-value="pick" @update:model-value="(v) => Object.assign(pick, v)" :catalog="catalogs.android" :custom-models="customModels" />
          <label>Version d'Android
            <select v-model="s.androidVersion" required>
              <option :value="undefined" disabled>Choisir</option>
              <option v-for="v in ANDROID_VERSIONS" :key="v">{{ v }}</option>
            </select>
          </label>
          <div class="row">
            <label>Logiciel de la marque
              <input v-model="s.skin" list="skins" placeholder="ex : One UI" />
              <datalist id="skins"><option v-for="k in skins" :key="k" :value="k" /></datalist>
            </label>
            <label>Version<input v-model="s.skinVersion" placeholder="ex : 6.1" /></label>
          </div>
          <label>Stockage<input v-model="s.storage" placeholder="ex : 128 Go" /></label>
          <label>Année de sortie <span class="muted">(facultatif, affine l'estimation)</span>
            <input v-model.number="s.year" type="number" min="1970" :max="new Date().getFullYear()" inputmode="numeric" placeholder="ex : 2012" />
          </label>
          <label>Tient la charge ?
            <select v-model="s.holdsCharge"><option>Oui</option><option>Moyennement</option><option>Non</option></select>
          </label>
        </template>

        <!-- iPod -->
        <template v-if="category === 'ipod'">
          <ModelPicker :model-value="pick" @update:model-value="(v) => Object.assign(pick, v)" :catalog="catalogs.ipod" :custom-models="customModels" single-brand="Apple" />
          <label>Capacité de stockage
            <select v-model="s.storage"><option :value="undefined">Non précisée</option><option v-for="o in ipodStorage" :key="o">{{ o }}</option></select>
          </label>
          <label>Version du logiciel
            <input v-model="s.firmware" :placeholder="ipod?.family === 'touch' ? 'ex : iOS 6.1.6' : 'ex : 1.3'" />
            <small class="muted">{{ ipod?.family === 'touch' ? 'Réglages › Général › Informations' : 'Réglages › Informations, sur l\'iPod' }}</small>
          </label>
          <div class="row">
            <label>État de la batterie
              <select v-model="s.batteryState"><option :value="undefined">Inconnu</option><option>Bon</option><option>Moyen</option><option>Faible</option><option>HS</option><option>Remplacée</option></select>
            </label>
            <label>Tient la charge ?
              <select v-model="s.holdsCharge"><option>Oui</option><option>Moyennement</option><option>Non</option></select>
            </label>
          </div>
        </template>

        <!-- Baladeur MP3 -->
        <template v-if="category === 'mp3'">
          <label>Marque
            <input v-model="s.brand" list="mp3-brands" placeholder="ex : Sony (Walkman)" required />
            <datalist id="mp3-brands"><option v-for="b in MP3_BRANDS" :key="b" :value="b" /></datalist>
          </label>
          <label>Modèle<input v-model="s.model" placeholder="ex : NW-A55" required /></label>
          <label>Année de sortie <span class="muted">(facultatif, affine l'estimation)</span>
            <input v-model.number="s.year" type="number" min="1970" :max="new Date().getFullYear()" inputmode="numeric" placeholder="ex : 2012" />
          </label>
          <div class="row">
            <label>Stockage<input v-model="s.storage" placeholder="ex : 16 Go" /></label>
            <label>Logiciel / firmware<input v-model="s.firmware" placeholder="ex : 2.01" /></label>
          </div>
          <div class="row">
            <label>État de la batterie
              <select v-model="s.batteryState"><option :value="undefined">Inconnu</option><option>Bon</option><option>Moyen</option><option>Faible</option><option>HS</option><option>Remplacée</option><option>Piles (AA / AAA)</option></select>
            </label>
            <label>Tient la charge ?
              <select v-model="s.holdsCharge"><option>Oui</option><option>Moyennement</option><option>Non</option></select>
            </label>
          </div>
        </template>

        <!-- Console -->
        <template v-if="category === 'console'">
          <ModelPicker :model-value="pick" @update:model-value="(v) => Object.assign(pick, v)" :catalog="catalogs.console" :custom-models="customModels" />
          <div class="row">
            <label>Région
              <select v-model="s.region"><option :value="undefined">Inconnue</option><option v-for="r in CONSOLE_REGIONS" :key="r">{{ r }}</option></select>
            </label>
            <label>Version du firmware<input v-model="s.firmware" placeholder="ex : 11.00" /></label>
          </div>
          <label>Modification
            <select v-model="s.modification"><option v-for="m in CONSOLE_MODS" :key="m">{{ m }}</option></select>
          </label>
          <div class="row">
            <label>Manettes fournies<input v-model.number="s.controllers" type="number" min="0" max="8" /></label>
            <label>Autres accessoires<input v-model="s.accessories" placeholder="câbles, jeux, chargeur…" /></label>
          </div>
          <div class="inline">
            <label class="check"><input v-model="s.box" type="checkbox" /> Boîte d'origine</label>
            <label class="check"><input v-model="s.manuals" type="checkbox" /> Notices</label>
          </div>
        </template>

        <!-- Ordinateur -->
        <template v-if="category === 'computer'">
          <div class="segmented">
            <button v-for="f in ['Laptop', 'Desktop']" :key="f" type="button" :class="{ on: s.formFactor === f }" @click="s.formFactor = f">{{ f }}</button>
          </div>
          <div class="segmented">
            <button v-for="o in ['Préassemblé', 'Monté par moi']" :key="o" type="button" :class="{ on: s.origin === o }" @click="s.origin = o">{{ o }}</button>
          </div>
          <template v-if="s.origin === 'Préassemblé'">
            <div class="row">
              <label>Marque
                <input v-model="s.brand" list="pc-brands" placeholder="ex : Apple" required />
                <datalist id="pc-brands"><option v-for="b in COMPUTER_BRANDS" :key="b" :value="b" /></datalist>
              </label>
              <label>Modèle<input v-model="s.model" placeholder="ex : MacBook Pro 2015" required /></label>
            </div>
          </template>
          <label v-else>Nom de la machine<input v-model="s.name" placeholder="ex : Mon PC gaming 2021" required /></label>
          <label>Année de sortie ou de montage <span class="muted">(facultatif, affine l'estimation)</span>
            <input v-model.number="s.year" type="number" min="1970" :max="new Date().getFullYear()" inputmode="numeric" placeholder="ex : 2012" />
          </label>
          <div class="row">
            <label>Système
              <select v-model="s.os" required><option :value="undefined" disabled>Choisir</option><option v-for="o in COMPUTER_OS" :key="o">{{ o }}</option></select>
            </label>
            <label>Version<input v-model="s.osVersion" placeholder="ex : 11 23H2, Sonoma 14.5" /></label>
          </div>
          <label>Processeur (CPU)<input v-model="s.cpu" placeholder="ex : Intel Core i7-4770HQ" required /></label>
          <label>Carte graphique (GPU)<input v-model="s.gpu" placeholder="ex : NVIDIA RTX 3070" /></label>
          <div class="row">
            <label>RAM (Go)<input v-model.number="s.ramSize" type="number" min="0" step="any" placeholder="16" /></label>
            <label>Type de RAM
              <select v-model="s.ramType"><option :value="undefined">—</option><option v-for="r in RAM_TYPES" :key="r">{{ r }}</option></select>
            </label>
          </div>
          <div class="row">
            <label>Stockage<input v-model="s.storageSize" placeholder="ex : 512 Go" /></label>
            <label>Type
              <select v-model="s.storageType"><option :value="undefined">—</option><option v-for="t in STORAGE_TYPES" :key="t">{{ t }}</option></select>
            </label>
          </div>
          <div v-if="s.origin === 'Monté par moi'" class="row">
            <label>Carte mère<input v-model="s.motherboard" placeholder="ex : ASUS B550-F" /></label>
            <label>Alimentation<input v-model="s.psu" placeholder="ex : Corsair RM750" /></label>
          </div>
          <div v-if="s.formFactor === 'Laptop'" class="row">
            <label>Taille d'écran (pouces)<input v-model.number="s.screenSize" type="number" min="7" max="21" step="0.1" placeholder="15.4" /></label>
            <label>Batterie
              <select v-model="s.batteryState"><option :value="undefined">Inconnue</option><option>Bonne</option><option>Moyenne</option><option>Faible</option><option>HS</option><option>Remplacée</option></select>
            </label>
          </div>
        </template>

        <!-- Autre chose -->
        <template v-if="category === 'other'">
          <p class="note">✨ Cet objet n'apparaîtra pas dans ta collection et ne comptera pas dans tes scores. Il sera exposé uniquement dans la <b>Brocante</b>, où tu pourras le modifier ou le retirer.</p>
          <label>Nom de l'objet<input v-model="s.name" maxlength="120" placeholder="ex : Vinyle Daft Punk Discovery" required /></label>
          <label>Type d'objet
            <input v-model="s.type" list="other-types" maxlength="80" placeholder="ex : Vinyle" />
            <datalist id="other-types"><option v-for="o in OTHER_TYPES" :key="o" :value="o" /></datalist>
          </label>
          <label>Description <span class="muted">(facultatif)</span><textarea v-model="s.description" rows="3" maxlength="1000" placeholder="Histoire, édition, détails…" />
            <small class="warn-tip" data-zone="desc-tip">⚠️ Elle sera publique : n'y mets jamais d'informations personnelles (adresse, téléphone…).</small></label>
          <label>Prix demandé en € <span class="muted">(facultatif, si tu veux le vendre)</span><input v-model.number="s.askingPrice" type="number" min="0" step="1" inputmode="numeric" placeholder="ex : 40" /></label>
        </template>

        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn primary">Continuer</button>
      </form>

      <!-- ÉTAPE 2 : état, fonctionnement, photo -->
      <form v-if="step === 2" class="card form" @submit.prevent="next">
        <h2>État et photo</h2>

        <fieldset>
          <legend>État général</legend>
          <div class="chips">
            <button v-for="c in CONDITIONS" :key="c.value" type="button" :class="{ on: common.condition === c.value }" @click="common.condition = c.value">{{ c.label }}</button>
          </div>
        </fieldset>

        <fieldset v-if="category !== 'other'">
          <legend>Ce qui marche <span class="muted">(touche un élément pour le passer en HS)</span></legend>
          <div class="chips">
            <button v-for="(ok, part) in common.working" :key="part" type="button" :class="ok ? 'ok' : 'ko'" @click="common.working[part] = !ok">
              {{ ok ? '✓' : '✕' }} {{ part }}
            </button>
          </div>
        </fieldset>

        <label v-if="category !== 'other'">Notes (rayures, pièces changées, histoire de l'appareil…)
          <textarea v-model="common.notes" rows="3" />
          <small class="warn-tip" data-zone="notes-tip">⚠️ N'y mets jamais d'informations personnelles : adresse, téléphone, numéro de série complet…</small>
        </label>

        <fieldset>
          <legend>Photo</legend>
          <label class="photo">
            <img v-if="photo.preview" :src="photo.preview" alt="Aperçu" />
            <span v-else>📷 Prendre ou choisir une photo</span>
            <input type="file" accept="image/*" hidden @change="onPhoto" />
          </label>
          <small class="muted">Facultative, mais elle rend ta collection bien plus belle.</small>
        </fieldset>

        <fieldset v-if="category !== 'other'">
          <legend>Qui peut voir cet appareil ?</legend>
          <VisibilityPicker v-model="common.visibility" />
        </fieldset>

        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn primary">Continuer</button>
      </form>

      <!-- ÉTAPE 3 : récapitulatif -->
      <section v-if="step === 3" class="card form">
        <h2>Vérification</h2>
        <img v-if="photo.preview" :src="photo.preview" class="recap-photo" alt="" />
        <dl class="recap">
          <template v-for="[k, v] in recapRows" :key="k"><dt>{{ k }}</dt><dd>{{ v }}</dd></template>
        </dl>
        <div v-if="preview" class="estimate">
          <div><span class="muted">Rareté estimée</span><strong>{{ preview.rarity }}<small>/100</small></strong></div>
          <div><span class="muted">Valeur estimée</span><strong>{{ preview.price }} €</strong></div>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn primary" :disabled="saving" @click="save">{{ saving ? 'Enregistrement…' : category === 'other' ? 'Publier dans la Brocante' : 'Ajouter à ma collection' }}</button>
        <button class="btn ghost" :disabled="saving" @click="back">Modifier</button>
      </section>

      <!-- ÉTAPE 4 : terminé -->
      <section v-if="step === 4" class="card form done">
        <span class="big">✅</span>
        <h2 v-if="category === 'other'">{{ saved.model }} est en brocante !</h2>
        <h2 v-else>{{ saved.brand }} {{ saved.model }} ajouté !</h2>
        <template v-if="category === 'other'">
          <p>Ton objet est maintenant exposé dans la Brocante.</p>
          <button class="btn primary" @click="router.push('/brocante')">Voir dans la Brocante</button>
          <button class="btn" @click="addAnother">Ajouter autre chose</button>
        </template>
        <template v-else>
        <div class="pending">
          <div><span class="muted">Score de rareté</span><strong class="accent">{{ result.rarity }}<small>/100</small></strong><em>{{ rarityLabel(result.rarity) }}</em></div>
          <div><span class="muted">Valeur estimée</span><strong>{{ result.price.toLocaleString('fr-FR') }} €</strong><em>marché de l'occasion</em></div>
        </div>
        <ul v-if="result.factors.length" class="factors">
          <li v-for="[sign, text] in result.factors" :key="text" :class="sign === '+' ? 'up' : sign === '−' ? 'down' : ''">{{ sign }} {{ text }}</li>
        </ul>
        <small class="muted">Estimation indicative, calculée à partir du modèle, de l'âge, de l'état et des caractéristiques déclarées.</small>
        <button class="btn primary" @click="router.push('/')">Voir ma collection</button>
        <button class="btn" @click="addAnother">Ajouter un autre appareil</button>
        </template>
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
.spacer { flex: 1; }
.content { max-width: 640px; margin: 0 auto; padding: 16px 16px 48px; display: flex; flex-direction: column; gap: 16px; }

.progress { display: flex; gap: 6px; list-style: none; margin: 0; padding: 0; }
.progress li { flex: 1; display: flex; flex-direction: column; gap: 4px; font-size: 0.72rem; color: var(--muted); }
.progress li span { height: 4px; border-radius: 4px; background: var(--line); font-size: 0; }
.progress li.done span, .progress li.current span { background: var(--accent); }
.progress li.current { color: var(--text); }
.progress em { font-style: normal; }

.cats { display: grid; grid-template-columns: repeat(auto-fill, minmax(170px, 1fr)); gap: 12px; }
.cat { display: flex; flex-direction: column; gap: 6px; align-items: flex-start; text-align: left; cursor: pointer; color: inherit; font: inherit; }
.cat:hover { border-color: var(--accent); }
.cat .icon { font-size: 2.2rem; }
.cat .muted { font-size: 0.82rem; }

.form { display: flex; flex-direction: column; gap: 14px; }
.form h2 { margin: 0; font-size: 1.2rem; }
.row { display: grid; grid-template-columns: 1fr 1fr; gap: 12px; }
@media (max-width: 420px) { .row { grid-template-columns: 1fr; } }
.inline { display: flex; align-items: center; gap: 10px; flex-wrap: wrap; }
.inline input[type='number'] { width: 110px; }
.check { flex-direction: row; align-items: center; gap: 8px; color: var(--text); }
.check input { width: 18px; height: 18px; }
small { font-size: 0.78rem; }

fieldset { border: 0; padding: 0; margin: 0; display: flex; flex-direction: column; gap: 10px; }
legend { color: var(--muted); font-size: 0.9rem; margin-bottom: 8px; padding: 0; }
.chips { display: flex; flex-wrap: wrap; gap: 8px; }
.chips button, .segmented button {
  background: var(--bg); border: 1px solid var(--line); border-radius: 99px; color: var(--text);
  font: inherit; font-size: 0.88rem; padding: 8px 14px; cursor: pointer;
}
.chips button.on { background: var(--accent); border-color: var(--accent); color: var(--on-accent); font-weight: 600; }
.chips button.ok { border-color: rgba(52, 199, 89, 0.4); color: var(--accent); }
.chips button.ko { border-color: rgba(255, 59, 48, 0.5); color: var(--danger); background: rgba(255, 59, 48, 0.08); }
.segmented { display: flex; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 4px; }
.segmented button { flex: 1; border: 0; border-radius: 9px; background: transparent; padding: 10px; }
.segmented button.on { background: var(--panel); color: var(--accent); font-weight: 600; }

.photo {
  border: 2px dashed var(--line); border-radius: 14px; min-height: 160px; cursor: pointer;
  display: flex; align-items: center; justify-content: center; overflow: hidden; color: var(--text);
}
.photo img { width: 100%; max-height: 320px; object-fit: cover; }
.recap-photo { width: 100%; max-height: 260px; object-fit: cover; border-radius: 12px; }
.recap { display: grid; grid-template-columns: auto 1fr; gap: 8px 16px; margin: 0; }
.recap dt { color: var(--muted); }
.recap dd { margin: 0; }
.warn-tip { color: var(--danger); font-size: 0.78rem; }
.note { margin: 0; font-size: 0.88rem; line-height: 1.45; background: rgba(175, 82, 222, 0.1); border: 1px solid rgba(175, 82, 222, 0.25); border-radius: 16px; padding: 10px 12px; }

.done { text-align: center; align-items: center; }
.big { font-size: 3rem; }
.pending { display: flex; gap: 12px; width: 100%; }
.pending div { flex: 1; display: flex; flex-direction: column; gap: 4px; background: var(--bg); border: 1px solid var(--line); border-radius: 12px; padding: 14px; }
.pending strong { font-size: 1.6rem; }
.pending small { font-size: 0.85rem; color: var(--muted); }
.pending em { font-style: normal; font-size: 0.8rem; color: var(--muted); }
.factors { list-style: none; margin: 0; padding: 0; width: 100%; text-align: left; display: flex; flex-direction: column; gap: 6px; font-size: 0.9rem; }
.factors li { background: var(--bg); border: 1px solid var(--line); border-radius: 10px; padding: 8px 12px; }
.factors .up { color: var(--accent); }
.factors .down { color: var(--danger); }
.estimate { display: flex; gap: 10px; }
.estimate div { flex: 1; display: flex; flex-direction: column; gap: 2px; background: var(--accent-soft); border-radius: 12px; padding: 10px 14px; }
.estimate strong { font-size: 1.3rem; }
.estimate small { color: var(--muted); }
.done .btn { width: 100%; }
</style>
