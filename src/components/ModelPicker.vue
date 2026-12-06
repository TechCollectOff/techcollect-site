<script setup>
// Choix marque + modèle dans une liste, avec ajout d'un modèle absent.
// v-model = { brand, model, isCustom }
import { computed } from 'vue'

const props = defineProps({
  modelValue: { type: Object, required: true },
  catalog: { type: Object, required: true },        // { Marque: [modèles] }
  customModels: { type: Array, default: () => [] }, // [{ brand, model }] ajoutés par les utilisateurs
  singleBrand: { type: String, default: null },     // ex : 'Apple' pour iPhone / iPod
  modelLabel: { type: String, default: 'Modèle' },
})
const emit = defineEmits(['update:modelValue'])

const OTHER = '__autre__'
const v = computed(() => props.modelValue)
const set = (patch) => emit('update:modelValue', { ...v.value, ...patch })

// Catalogue fusionné avec les modèles de la communauté
const merged = computed(() => {
  const out = {}
  for (const [b, list] of Object.entries(props.catalog)) out[b] = [...list]
  for (const { brand, model } of props.customModels) {
    if (props.singleBrand && brand !== props.singleBrand) continue
    out[brand] ??= []
    if (!out[brand].includes(model)) out[brand].push(model)
  }
  return out
})

const brands = computed(() => Object.keys(merged.value).sort((a, b) => a.localeCompare(b)))
const brandIsCustom = computed(() => !props.singleBrand && v.value.brand != null && !brands.value.includes(v.value.brand))
const models = computed(() => merged.value[props.singleBrand ?? v.value.brand] ?? [])

function pickBrand(e) {
  const val = e.target.value
  if (val === OTHER) set({ brand: '', model: '', isCustom: true })
  else set({ brand: val, model: '', isCustom: false })
}
function pickModel(e) {
  const val = e.target.value
  if (val === OTHER) set({ model: '', isCustom: true })
  else set({ model: val, isCustom: false, brand: props.singleBrand ?? v.value.brand })
}
function backToList() {
  set({ brand: props.singleBrand ?? null, model: '', isCustom: false })
}
</script>

<template>
  <div class="picker">
    <!-- Marque -->
    <template v-if="!singleBrand">
      <label v-if="!brandIsCustom">
        Marque
        <select :value="v.brand ?? ''" @change="pickBrand" required>
          <option value="" disabled>Choisir une marque</option>
          <option v-for="b in brands" :key="b" :value="b">{{ b }}</option>
          <option :value="OTHER">➕ Autre marque…</option>
        </select>
      </label>
      <label v-else>
        Marque
        <input :value="v.brand" @input="set({ brand: $event.target.value })" placeholder="Nom de la marque" required />
      </label>
    </template>

    <!-- Modèle -->
    <template v-if="singleBrand || v.brand != null">
      <label v-if="!v.isCustom">
        {{ modelLabel }}
        <select :value="v.model" @change="pickModel" required>
          <option value="" disabled>Choisir un modèle</option>
          <option v-for="m in models" :key="m" :value="m">{{ m }}</option>
          <option :value="OTHER">➕ Mon modèle n'est pas dans la liste</option>
        </select>
      </label>
      <label v-else>
        {{ modelLabel }} (saisie libre)
        <input :value="v.model" @input="set({ model: $event.target.value })" placeholder="Nom exact du modèle" required />
        <small class="muted">Il sera ajouté à la liste commune pour les autres collectionneurs.</small>
      </label>
      <button v-if="v.isCustom" type="button" class="link" @click="backToList">← Revenir à la liste</button>
    </template>
  </div>
</template>

<style scoped>
.picker { display: flex; flex-direction: column; gap: 14px; }
.link { align-self: flex-start; background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 0; }
</style>
