<script setup>
// Message d'adieu, affiché à chaque ouverture de TechCollect jusqu'à la fermeture
import { useRouter } from 'vue-router'
import Countdown from './Countdown.vue'
import { CLOSE_AT } from '../lib/transition'
import { auth } from '../lib/auth'

const emit = defineEmits(['close'])
const router = useRouter()
function open(path) { emit('close'); router.push(path) }
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="sheet card" role="dialog" aria-modal="true" aria-labelledby="bye-title">
      <p class="eyebrow">TechCollect ferme ce soir</p>
      <h2 id="bye-title">Merci, {{ auth.pseudo || 'à toi' }}.</h2>
      <p>
        TechCollect est né dimanche, et en quelques jours tu as été là pour l'essayer, ajouter tes appareils,
        signaler les bugs et nous dire ce qui manquait. Un immense merci aux testeurs et à tous ceux qui sont passés par ici.
      </p>
      <p>À minuit, TechCollect laisse sa place à <b>Backspace</b>, à la même adresse.</p>
      <Countdown :to="CLOSE_AT" />
      <ul>
        <li>👤 <b>Ton compte est conservé.</b> Il te servira à te connecter à Backspace.</li>
        <li>🗑️ À minuit, tous les posts de la <b>Brocante</b> et toutes les vidéos de l'<b>Étagère</b> seront supprimés.</li>
        <li>📦 Tu peux télécharger tes données jusqu'au <b>1er janvier 2027 à 00:00</b>. Pour garder tes posts de la Brocante, fais-le avant minuit.</li>
        <li>📱 Si TechCollect est sur ton écran d'accueil, il faudra réinstaller l'app pour avoir celle de Backspace.</li>
      </ul>
      <div class="actions">
        <button class="btn primary" @click="open('/backspace')">Découvrir le Projet Backspace</button>
        <button class="btn ghost" @click="emit('close')">Continuer sur TechCollect</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 55; background: var(--scrim); display: flex; align-items: center; justify-content: center; padding: 16px; animation: fade 0.25s ease; }
.sheet { background: var(--sheet-bg); max-width: 520px; width: 100%; display: flex; flex-direction: column; gap: 14px; max-height: 92dvh; overflow-y: auto; animation: rise 0.4s cubic-bezier(0.2, 0.9, 0.2, 1); }
.eyebrow { margin: 0; color: var(--danger); font-size: 14px; font-weight: 600; text-transform: uppercase; letter-spacing: 0.04em; }
h2 { margin: 0; font-size: 30px; }
p { margin: 0; line-height: 1.4; }
ul { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 8px; font-size: 15px; line-height: 1.35; }
.actions { display: flex; flex-direction: column; gap: 10px; }
@keyframes fade { from { opacity: 0; } }
@keyframes rise { from { opacity: 0; transform: translateY(20px) scale(0.98); } }
</style>
