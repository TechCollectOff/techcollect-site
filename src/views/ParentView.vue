<script setup>
// Page ouverte par le parent depuis le mail (sans compte)
import { ref, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { parentInfo, parentAnswer } from '../lib/bs'

const route = useRoute()
const token = String(route.params.token || '')
const info = ref(null), loading = ref(true), error = ref(''), isParent = ref(false), year = ref(null), busy = ref(false), result = ref('')
const now = new Date().getFullYear()

onMounted(async () => {
  try { info.value = await parentInfo(token); if (info.value) year.value = info.value.declared_birth_year } catch (e) { error.value = e.message }
  loading.value = false
})
async function answer(accept) {
  error.value = ''; busy.value = true
  try {
    const r = await parentAnswer(token, accept, accept ? Number(year.value) : null)
    if (r === 'ok') result.value = 'accepted'
    else if (r === 'refusé') result.value = 'refused'
    else error.value = r.charAt(0).toUpperCase() + r.slice(1) + '.'
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <main class="page">
    <h1><span class="g">⌫</span> BACKSPACE</h1>
    <p class="muted">Accord d'un parent</p>

    <p v-if="loading" class="panel muted">Chargement…</p>
    <p v-else-if="!info" class="panel">Ce lien n'est pas valide. Il a peut-être été mal copié.</p>
    <p v-else-if="info.expired || info.status === 'expired'" class="panel">Ce lien a expiré. Votre enfant peut faire une nouvelle demande depuis l'application.</p>
    <p v-else-if="result === 'accepted' || info.status === 'accepted'" class="panel">✅ Merci, votre accord est enregistré : <b>{{ info.pseudo }}</b> peut maintenant publier sur Backspace. Vous pouvez fermer cette page.</p>
    <p v-else-if="result === 'refused' || info.status === 'refused'" class="panel">Votre refus est enregistré : <b>{{ info.pseudo }}</b> pourra seulement lire les posts, sans publier ni réagir.</p>

    <template v-else>
      <section class="panel">
        <h2>Bonjour,</h2>
        <p>Le compte <b>{{ info.pseudo }}</b> demande votre accord pour utiliser Backspace. Avant 15 ans, cet accord est nécessaire pour publier et réagir.</p>
        <p>Backspace est un réseau social anonyme et gratuit : on y publie de courts textes, qui disparaissent au bout de 24 heures.</p>
        <ul>
          <li>Aucune photo de profil, aucun abonné, aucun message privé : personne ne peut contacter votre enfant directement.</li>
          <li>Les moins de 18 ans ont un espace entièrement séparé des adultes.</li>
          <li>Chaque post peut être signalé ; la modération peut supprimer un post et bannir un compte.</li>
          <li>Aucune publicité, aucun traceur, aucune donnée revendue.</li>
        </ul>
        <p class="small"><RouterLink to="/conditions">Conditions</RouterLink> · <RouterLink to="/confidentialite">Confidentialité</RouterLink></p>
      </section>
      <section class="panel">
        <label>Année de naissance de votre enfant<input v-model="year" type="number" inputmode="numeric" :min="now - 18" :max="now - 13" /></label>
        <p class="small muted">Indiquée par votre enfant : {{ info.declared_birth_year }}. Si elle est fausse, corrigez-la : c'est la vôtre qui sera retenue.</p>
        <label class="check"><input v-model="isParent" type="checkbox" /><span>Je suis le parent ou le responsable légal de {{ info.pseudo }}, et j'autorise son utilisation de Backspace.</span></label>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn" :disabled="busy || !isParent || !year" @click="answer(true)">Je donne mon accord</button>
        <button class="btn ghost" :disabled="busy" @click="answer(false)">Je refuse</button>
      </section>
    </template>
  </main>
</template>

<style scoped>
.page { max-width: 560px; margin: 0 auto; padding: calc(30px + var(--top)) 18px 40px; display: flex; flex-direction: column; gap: 14px; }
h1 { font-size: 22px; letter-spacing: 0.14em; }
.page > p { margin: 0; }
.panel p { margin: 0; line-height: 1.55; }
ul { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 6px; line-height: 1.5; }
</style>
