<script setup>
// Comment (ré)installer l'app web sur l'écran d'accueil, iPhone / iPad et Android
import { ref } from 'vue'

defineProps({ name: { type: String, default: 'Backspace' } })
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
const tab = ref(/android/i.test(ua) ? 'android' : 'ios')
</script>

<template>
  <div class="install">
    <div class="seg" role="tablist">
      <button role="tab" :aria-selected="tab === 'ios'" :class="{ on: tab === 'ios' }" @click="tab = 'ios'">iPhone et iPad</button>
      <button role="tab" :aria-selected="tab === 'android'" :class="{ on: tab === 'android' }" @click="tab = 'android'">Android</button>
    </div>
    <ol v-if="tab === 'ios'">
      <li>Sur l'écran d'accueil, appuie longtemps sur l'icône de TechCollect, puis <b>Supprimer le signet</b>.</li>
      <li>Ouvre ce site dans <b>Safari</b>.</li>
      <li>Appuie sur le bouton <b>Partager</b> (le carré avec une flèche vers le haut).</li>
      <li>Fais défiler et choisis <b>Sur l'écran d'accueil</b>.</li>
      <li>Vérifie que le nom est bien « {{ name }} », puis appuie sur <b>Ajouter</b>.</li>
    </ol>
    <ol v-else>
      <li>Appuie longtemps sur l'icône de TechCollect, puis <b>Désinstaller</b> (ou fais-la glisser vers Supprimer).</li>
      <li>Ouvre ce site dans <b>Chrome</b>.</li>
      <li>Appuie sur le menu <b>⋮</b> en haut à droite.</li>
      <li>Choisis <b>Ajouter à l'écran d'accueil</b> (ou <b>Installer l'application</b>).</li>
      <li>Vérifie que le nom est bien « {{ name }} », puis appuie sur <b>Ajouter</b> ou <b>Installer</b>.</li>
    </ol>
    <p class="note">Tu restes connecté : ton compte ne change pas.</p>
  </div>
</template>

<style scoped>
.install { display: flex; flex-direction: column; gap: 12px; text-align: left; width: 100%; }
.seg { display: flex; gap: 4px; padding: 3px; border-radius: 99px; background: var(--chip); align-self: center; }
.seg button { border: 0; background: transparent; color: var(--text); padding: 7px 16px; border-radius: 99px; font: inherit; font-size: 14px; cursor: pointer; }
.seg button.on { background: var(--panel); font-weight: 600; box-shadow: 0 1px 3px rgba(0, 0, 0, 0.12); }
ol { margin: 0; padding-left: 22px; display: flex; flex-direction: column; gap: 8px; line-height: 1.4; }
.note { margin: 0; font-size: 14px; color: var(--muted); }
</style>
