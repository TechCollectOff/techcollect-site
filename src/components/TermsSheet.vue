<script setup>
// Acceptation des conditions : à la première ouverture, et à chaque nouvelle version
import { ref, onMounted } from 'vue'
import { useRouter } from 'vue-router'
import { supabase } from '../lib/supabase'
import { auth } from '../lib/auth'
import { settings } from '../lib/settings'

const router = useRouter()
const ok = ref(false)
const busy = ref(false)
const error = ref('')
const isNew = auth.termsVersion === 0

async function accept() {
  busy.value = true
  error.value = ''
  const { error: e } = await supabase.rpc('accept_terms', { p_version: settings.terms_version })
  busy.value = false
  if (e) { error.value = "L'acceptation n'a pas pu être enregistrée. Vérifie ta connexion."; return }
  auth.termsVersion = settings.terms_version
  try { sessionStorage.removeItem('tc-terms-ok') } catch { /* rien */ }
}
// Cases déjà cochées à l'inscription : on enregistre sans redemander
onMounted(() => {
  try { if (Number(sessionStorage.getItem('tc-terms-ok')) === settings.terms_version) accept() } catch { /* rien */ }
})
</script>

<template>
  <div class="overlay">
    <div class="sheet card" role="dialog" aria-modal="true">
      <h2>{{ isNew ? 'Bienvenue sur TechCollect' : 'Nos conditions ont changé' }}</h2>
      <p>Avant de continuer, lis et accepte les conditions de TechCollect. Les points essentiels :</p>
      <ul>
        <li>🔒 Ta vie privée et la sécurité des moins de 18 ans passent en premier.</li>
        <li>🛡️ Les modérateurs peuvent suspendre un compte ou interdire l'accès à certains services.</li>
        <li>🚫 Aucune vente ne se fait sur TechCollect : méfie-toi des arnaqueurs.</li>
        <li>©️ Le design, les sons, les vidéos et le code de TechCollect ne peuvent pas être repris.</li>
      </ul>
      <p class="links">
        <a href="#/conditions" @click.prevent="router.push('/conditions')">Conditions générales</a> ·
        <a href="#/conditions?onglet=utilisation" @click.prevent="router.push({ path: '/conditions', query: { onglet: 'utilisation' } })">Conditions d'utilisation</a>
      </p>
      <label class="check"><input v-model="ok" type="checkbox" /> <span>J'ai lu et j'accepte les conditions générales et les conditions d'utilisation.</span></label>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn primary" :disabled="!ok || busy" @click="accept">{{ busy ? 'Un instant…' : 'Accepter et continuer' }}</button>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 50; background: var(--scrim); display: flex; align-items: center; justify-content: center; padding: 16px; }
.sheet { background: var(--sheet-bg); max-width: 480px; width: 100%; display: flex; flex-direction: column; gap: 12px; max-height: 92dvh; overflow-y: auto; }
h2 { margin: 0; font-size: 26px; }
p { margin: 0; }
ul { margin: 0; padding-left: 4px; list-style: none; display: flex; flex-direction: column; gap: 6px; font-size: 15px; }
.links { font-size: 15px; }
.check { flex-direction: row; align-items: flex-start; gap: 10px; color: var(--text); font-size: 15px; }
.check input { width: 20px; height: 20px; margin-top: 2px; accent-color: var(--accent); flex-shrink: 0; }
</style>
