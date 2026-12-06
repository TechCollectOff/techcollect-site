<script setup>
import { ref, computed } from 'vue'
import { auth, setAge, signOut } from '../lib/auth'

const age = ref(null)
const error = ref('')
const busy = ref(false)
const minor = computed(() => age.value != null && age.value !== '' && Number(age.value) < 18)

function step(n) {
  const v = Number(age.value ?? 18) + n
  age.value = Math.min(120, Math.max(0, v))
}

async function save() {
  error.value = ''
  busy.value = true
  try { await setAge(age.value) } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <main class="gate">
    <form class="card box" @submit.prevent="save">
      <span class="icon">🎂</span>
      <h1>Quel âge as-tu ?</h1>
      <p class="muted">Bonjour {{ auth.pseudo }} ! Pour continuer, indique ton âge. Tu ne le feras qu'une seule fois.</p>

      <div class="picker">
        <button type="button" class="btn round" @click="step(-1)">−</button>
        <input v-model.number="age" type="number" inputmode="numeric" min="0" max="120" placeholder="—" required />
        <button type="button" class="btn round" @click="step(1)">＋</button>
      </div>
      <span class="unit muted">ans</span>

      <div class="info">
        <p><strong>🛡️ Ton compte ne sera jamais banni à cause de ton âge.</strong></p>
        <p>Tous les âges sont les bienvenus sur TechCollect. C'est uniquement une mesure de sécurité pour protéger les mineurs :</p>
        <ul>
          <li>les <b>moins de 18 ans</b> voient seulement les comptes, les posts et les appareils des moins de 18 ans ;</li>
          <li>les <b>18 ans et plus</b> voient seulement ceux des 18 ans et plus.</li>
        </ul>
        <p v-if="minor" class="mine">Tu seras dans l'espace des moins de 18 ans. Tu passeras automatiquement dans l'autre espace à tes 18 ans.</p>
      </div>

      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn primary" :disabled="busy || age === null || age === ''">{{ busy ? 'Enregistrement…' : 'Valider mon âge' }}</button>
      <button type="button" class="btn ghost small" @click="signOut">Se déconnecter</button>
    </form>
  </main>
</template>

<style scoped>
.gate { min-height: 100dvh; display: flex; align-items: center; justify-content: center; padding: 24px; }
.box { max-width: 440px; width: 100%; display: flex; flex-direction: column; align-items: center; gap: 12px; text-align: center; padding: 28px 22px; }
.icon { font-size: 3rem; }
h1 { margin: 0; font-size: 1.6rem; letter-spacing: -0.02em; }
.box > .muted { margin: 0; font-size: 0.92rem; }
.picker { display: flex; align-items: center; gap: 14px; margin-top: 6px; }
.picker input { width: 120px; text-align: center; font-size: 2.6rem; font-weight: 800; padding: 10px; border-radius: 24px; }
.round { width: 54px; height: 54px; padding: 0; font-size: 1.6rem; }
.unit { margin-top: -6px; }
.info { text-align: left; font-size: 0.88rem; line-height: 1.45; background: rgba(10, 132, 255, 0.08); border: 1px solid rgba(10, 132, 255, 0.2); border-radius: 18px; padding: 12px 14px; }
.info p { margin: 0 0 6px; }
.info ul { margin: 0 0 6px; padding-left: 18px; }
.mine { color: var(--accent-2); font-weight: 600; margin: 4px 0 0 !important; }
.btn.primary { width: 100%; }
</style>
