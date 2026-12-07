<script setup>
// Pause de respiration décidée par le modérateur après un SOS : l'app est mise de côté quelques minutes.
import { ref, computed, onMounted, onUnmounted } from 'vue'
import { auth } from '../lib/auth'

const now = ref(Date.now())
let timer
onMounted(() => { timer = setInterval(() => { now.value = Date.now(); if (left.value <= 0) auth.pausedUntil = null }, 1000) })
onUnmounted(() => clearInterval(timer))
const left = computed(() => Math.max(0, new Date(auth.pausedUntil).getTime() - now.value))
const mm = computed(() => String(Math.floor(left.value / 60000)).padStart(2, '0'))
const ss = computed(() => String(Math.floor((left.value % 60000) / 1000)).padStart(2, '0'))
</script>

<template>
  <main class="wrap">
    <section class="card box">
      <span class="big">🌿</span>
      <h1>On fait une pause ensemble</h1>
      <p>Ce qui s'est passé n'est pas de ta faute, et tu as eu raison de prévenir. TechCollect se met en pause pour te laisser respirer et prendre l'air.</p>
      <div class="timer" aria-live="polite"><b>{{ mm }}:{{ ss }}</b><span class="muted">avant de revenir</span></div>

      <ul class="ideas">
        <li>💬 <b>Parles-en à une personne de confiance</b> : un parent, un proche, un prof, l'infirmière scolaire.</li>
        <li>🌤️ <b>Fais une activité qui te fait du bien</b> : sortir marcher, écouter ta musique préférée, dessiner, jouer avec ton animal, appeler un ami.</li>
        <li>🫁 <b>Respire lentement</b> : inspire 4 secondes, bloque 4 secondes, souffle 6 secondes. Recommence quelques fois.</li>
      </ul>

      <div class="help">
        <strong>Besoin d'aide ?</strong>
        <a class="call" href="tel:119"><b>119</b><span>Allô Enfance en Danger · gratuit, jour et nuit</span></a>
        <a class="call" href="tel:3018"><b>3018</b><span>Harcèlement et violences sur internet · gratuit et anonyme</span></a>
        <a class="call urgent" href="tel:17"><b>17</b><span>Police secours · en cas d'extrême urgence</span></a>
      </div>
    </section>
  </main>
</template>

<style scoped>
.wrap { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: calc(env(safe-area-inset-top) + 16px) 16px calc(env(safe-area-inset-bottom) + 16px); }
.box { max-width: 480px; width: 100%; display: flex; flex-direction: column; gap: 14px; }
.big { font-size: 3.2rem; text-align: center; }
h1 { margin: 0; text-align: center; font-size: 1.5rem; }
p { margin: 0; line-height: 1.45; text-align: center; }
.timer { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 10px; border-radius: 18px; background: var(--bg); border: 1px solid var(--line); }
.timer b { font-size: 2.4rem; font-variant-numeric: tabular-nums; letter-spacing: 0.02em; color: var(--accent); }
.ideas { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 10px; font-size: 0.94rem; line-height: 1.4; }
.help { display: flex; flex-direction: column; gap: 8px; }
.call { display: flex; align-items: center; gap: 12px; padding: 10px 14px; border-radius: 16px; text-decoration: none; color: var(--text); background: rgba(10, 132, 255, 0.1); border: 1px solid rgba(10, 132, 255, 0.3); }
.call b { font-size: 1.4rem; color: var(--accent-2); min-width: 52px; }
.call span { font-size: 0.85rem; line-height: 1.3; }
.call.urgent { background: rgba(255, 59, 48, 0.1); border-color: rgba(255, 59, 48, 0.35); }
.call.urgent b { color: var(--danger); }
</style>
