<script setup>
// Messages d'aide du modérateur : uniquement des textes prédéfinis, écrits ici.
import { computed, ref } from 'vue'
import { notices, markNoticeRead, answerNotice } from '../lib/sos'

const n = computed(() => notices.list[0])
const busy = ref(false)
const thanks = ref('')

async function reply(answer) {
  busy.value = true
  try { await answerNotice(n.value, answer) } finally { busy.value = false }
  thanks.value = answer === 'oui'
    ? "C'est noté. La modération va s'en occuper. Parles-en aussi dès que possible à un adulte de confiance."
    : "C'est noté, c'est ton choix. Tu peux changer d'avis à tout moment en appuyant de nouveau sur SOS."
}
async function close() {
  if (thanks.value) { thanks.value = ''; return }
  busy.value = true
  try { await markNoticeRead(n.value) } finally { busy.value = false }
}
</script>

<template>
  <div v-if="n || thanks" class="overlay">
    <div class="sheet card" role="dialog" aria-modal="true">
      <p class="from">🛡️ Message de la modération TechCollect</p>
      <template v-if="thanks">
        <p>{{ thanks }}</p>
        <button class="btn primary" @click="close">D'accord</button>
      </template>
      <template v-else-if="n.template === 'soutien'">
        <h3>On a bien reçu ton SOS 💚</h3>
        <p>Nous avons lu la conversation. Tu as eu raison de nous prévenir, et ce qui s'est passé n'est pas de ta faute. Cette personne ne peut plus t'écrire.</p>
        <p><b>Si tu le souhaites, les autorités peuvent être prévenues</b> (la police ou les services qui protègent les enfants). Veux-tu qu'on les prévienne ?</p>
        <div class="row">
          <button class="btn primary" :disabled="busy" @click="reply('oui')">Oui, prévenez-les</button>
          <button class="btn" :disabled="busy" @click="reply('non')">Non, pas pour l'instant</button>
        </div>
        <p class="muted small">Parles-en aussi à un adulte de confiance. En cas de danger : <a href="tel:17">17</a> · <a href="tel:119">119</a> · <a href="tel:3018">3018</a></p>
      </template>
      <template v-else>
        <h3>Bon retour 🌿</h3>
        <p>La pause est terminée. Si quelque chose te fait encore peur ou te rend triste, parles-en à une personne de confiance, ou appelle le <a href="tel:119">119</a> (gratuit, jour et nuit).</p>
        <button class="btn primary" :disabled="busy" @click="close">Continuer</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 60; background: var(--scrim); backdrop-filter: blur(6px); display: flex; align-items: center; justify-content: center; padding: 16px; }
.sheet { background: var(--sheet-bg); max-width: 440px; width: 100%; display: flex; flex-direction: column; gap: 12px; }
.from { margin: 0; font-size: 0.8rem; font-weight: 700; color: var(--accent-2); text-transform: uppercase; letter-spacing: 0.04em; }
h3 { margin: 0; }
p { margin: 0; line-height: 1.45; }
.row { display: flex; flex-direction: column; gap: 8px; }
.small { font-size: 0.84rem; }
a { color: var(--accent-2); font-weight: 700; }
</style>
