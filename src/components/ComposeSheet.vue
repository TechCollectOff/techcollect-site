<script setup>
import { ref, computed, onMounted } from 'vue'
import { createPost, HASHTAG } from '../lib/bs'

const emit = defineEmits(['close', 'posted'])
const text = ref(''), error = ref(''), busy = ref(false), area = ref(null)
const left = computed(() => 500 - text.value.length)
const hasTag = computed(() => HASHTAG.test(text.value))
onMounted(() => area.value?.focus())

async function publish() {
  error.value = ''
  if (!text.value.trim()) return
  if (hasTag.value) { error.value = 'Les hashtags ne sont pas autorisés sur Backspace.'; return }
  busy.value = true
  try { await createPost(text.value); emit('posted') } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Nouveau post">
      <div class="row"><button class="link" @click="emit('close')">Annuler</button><b class="g">NOUVEAU POST</b><span /></div>
      <textarea ref="area" v-model="text" rows="7" maxlength="500" placeholder="Écris ce que tu veux dire. Personne ne saura que c'est toi."></textarea>
      <div class="row small"><span :class="{ warn: hasTag }">{{ hasTag ? 'Pas de hashtag sur Backspace' : 'Le texte seul, c\'est le plus anonyme.' }}</span><span :class="{ warn: left < 30 }">{{ left }}</span></div>
      <ul class="tips small muted">
        <li>Ne donne ni ton nom, ni ton école, ni ton adresse, ni ceux des autres.</li>
        <li>Ton post disparaît dans 24 heures. Tu peux le supprimer avant depuis l'onglet Moi.</li>
        <li>5 posts maximum par jour.</li>
      </ul>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn" :disabled="busy || !text.trim() || hasTag" @click="publish">{{ busy ? 'Envoi…' : 'Publier' }}</button>
    </div>
  </div>
</template>

<style scoped>
.row { display: flex; justify-content: space-between; align-items: center; gap: 10px; }
textarea { resize: vertical; min-height: 150px; line-height: 1.5; }
.warn { color: var(--warn); }
.tips { margin: 0; padding-left: 18px; display: flex; flex-direction: column; gap: 4px; }
</style>
