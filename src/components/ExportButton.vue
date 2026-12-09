<script setup>
// Bouton « Télécharger mes données » avec progression
import { ref } from 'vue'
import { exportMyData } from '../lib/exportData'

defineProps({ label: { type: String, default: 'Télécharger mes données' }, variant: { type: String, default: 'primary' } })
const step = ref('')
const progress = ref(0)
const busy = ref(false)
const error = ref('')
const done = ref(false)

async function run() {
  busy.value = true
  error.value = ''
  done.value = false
  try {
    await exportMyData((t, p) => { step.value = t; progress.value = p })
    done.value = true
  } catch (e) {
    error.value = e.message || "Le téléchargement n'a pas abouti. Réessaie."
  }
  busy.value = false
}
</script>

<template>
  <div class="export">
    <button class="btn" :class="variant" :disabled="busy" @click="run">{{ busy ? 'Préparation…' : label }}</button>
    <div v-if="busy || done" class="bar" role="progressbar" :aria-valuenow="Math.round(progress * 100)" aria-valuemin="0" aria-valuemax="100">
      <span :style="{ transform: `scaleX(${progress})` }" />
    </div>
    <p v-if="busy || done" class="step">{{ step }}</p>
    <p v-if="done" class="step">Le fichier ZIP est dans tes téléchargements. Sur iPhone : app Fichiers, dossier Téléchargements.</p>
    <p v-if="error" class="error">{{ error }}</p>
  </div>
</template>

<style scoped>
.export { display: flex; flex-direction: column; align-items: center; gap: 8px; width: 100%; }
.bar { width: 100%; max-width: 320px; height: 6px; border-radius: 99px; background: var(--chip); overflow: hidden; }
.bar span { display: block; height: 100%; background: var(--ok); transform-origin: left; transition: transform 0.3s ease; }
.step { margin: 0; font-size: 14px; color: var(--muted); text-align: center; }
</style>
