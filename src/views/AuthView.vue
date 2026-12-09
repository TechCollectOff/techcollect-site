<script setup>
const logo = import.meta.env.BASE_URL + 'favicon.svg'
import { ref, computed } from 'vue'
import { useRoute } from 'vue-router'
import { signIn, signUp, auth } from '../lib/auth'
import { settings } from '../lib/settings'

const route = useRoute()
const mode = ref(route.query.inscription || auth.wantSignup ? 'signup' : 'login') // 'login' | 'signup'
auth.wantSignup = false
const email = ref('')
const pseudo = ref('')
const age = ref(null)
const password = ref('')
const confirm = ref('')
const error = ref('')
const termsOk = ref(false)
const loading = ref(false)

const isSignup = computed(() => mode.value === 'signup')

function switchMode() {
  mode.value = isSignup.value ? 'login' : 'signup'
  error.value = ''
  confirm.value = ''
}

async function submit() {
  error.value = ''
  if (isSignup.value && password.value !== confirm.value) {
    error.value = 'Les deux mots de passe ne correspondent pas.'
    return
  }
  loading.value = true
  try {
    if (isSignup.value) {
      if (!termsOk.value) throw new Error('Accepte les conditions pour créer ton compte.')
      // Les conditions seront enregistrées dès que le compte existe (voir TermsSheet)
      try { sessionStorage.setItem('tc-terms-ok', String(settings.terms_version)) } catch { /* rien */ }
      await signUp(email.value, pseudo.value, password.value, age.value)
    }
    else await signIn(email.value, password.value)
    // la redirection vers l'accueil est gérée par App.vue
  } catch (e) {
    error.value = e.message
  } finally {
    loading.value = false
  }
}
</script>

<template>
  <main class="auth">
    <div class="brand">
      <img :src="logo" alt="" class="logo" />
      <h1>TechCollect</h1>
      <p class="muted">Ta collection tech, cotée et archivée.</p>
    </div>

    <form class="card form" @submit.prevent="submit">
      <h2>{{ isSignup ? 'Créer un compte' : 'Connexion' }}</h2>

      <div v-if="isSignup" class="help">
        <strong>Comment ça marche ?</strong>
        <p><b>Mail</b> : ton adresse sert uniquement à te connecter. Elle reste privée : aucun autre utilisateur ne peut la voir, et tu ne recevras aucun mail.</p>
        <p><b>Pseudo</b> : c'est ton nom dans TechCollect, celui qui s'affiche dans l'app. De 3 à 20 caractères : lettres, chiffres, point, tiret ou underscore, sans espace. Exemple : <code>retro_dash</code>.</p>
        <p><b>Âge</b> : il sert uniquement à te placer dans le bon espace (moins de 18 ans ou adultes). Il ne s'affiche pas sur ton profil.</p>
        <p><b>Mot de passe</b> : 8 caractères minimum, avec des lettres et des chiffres. Il est chiffré, personne ne peut le lire, pas même l'administrateur.</p>
      </div>

      <label>
        Mail
        <input v-model="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" placeholder="toi@exemple.fr" required />
      </label>

      <label v-if="isSignup">
        Pseudo
        <input v-model="pseudo" autocomplete="nickname" autocapitalize="off" spellcheck="false" placeholder="ex : retro_dash" maxlength="20" required />
      </label>

      <label v-if="isSignup">
        Âge
        <input v-model.number="age" type="number" inputmode="numeric" min="0" max="120" placeholder="ex : 16" required />
        <small class="muted">Tous les âges sont acceptés et ton compte ne sera jamais banni à cause de ton âge : les moins de 18 ans et les adultes ont simplement des espaces séparés, pour protéger les mineurs.</small>
      </label>

      <label>
        Mot de passe
        <input v-model="password" type="password" :autocomplete="isSignup ? 'new-password' : 'current-password'" :minlength="isSignup ? 8 : 6" required />
      </label>

      <label v-if="isSignup">
        Confirmer le mot de passe
        <input v-model="confirm" type="password" autocomplete="new-password" minlength="8" required />
      </label>

      <label v-if="isSignup" class="terms">
        <input v-model="termsOk" type="checkbox" required />
        <span>J'ai lu et j'accepte les <RouterLink to="/conditions">conditions générales</RouterLink> et les <RouterLink :to="{ path: '/conditions', query: { onglet: 'utilisation' } }">conditions d'utilisation</RouterLink>.</span>
      </label>

      <p v-if="error" class="error">{{ error }}</p>

      <button class="btn primary" :disabled="loading || (isSignup && !termsOk)">
        {{ loading ? 'Patiente…' : isSignup ? 'Créer mon compte' : 'Se connecter' }}
      </button>

      <p class="safety" data-zone="login-safety">
        🔒 TechCollect ne te demandera <b>jamais</b> tes identifiants sur un site externe, par mail ou par message.
        Connecte-toi uniquement sur <b>techcollectoff.github.io</b>.
      </p>

      <button type="button" class="link" @click="switchMode">
        {{ isSignup ? "J'ai déjà un compte" : "Pas encore de compte ? Créer un compte" }}
      </button>
    </form>
    <RouterLink to="/confidentialite" class="privacy-link">🔒 Confidentialité : le strict nécessaire, rien n'est revendu</RouterLink>
    <RouterLink to="/conditions" class="privacy-link">📜 Conditions générales et d'utilisation</RouterLink>
  </main>
</template>

<style scoped>
.auth {
  min-height: 100dvh;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 28px;
  padding: 24px;
}
.brand { text-align: center; }
.logo { width: 64px; height: 64px; }
.brand h1 { margin: 12px 0 4px; font-size: 2rem; letter-spacing: -0.02em; }
.form { width: 100%; max-width: 400px; display: flex; flex-direction: column; gap: 14px; }
.form h2 { margin: 0 0 4px; font-size: 1.2rem; }
.help {
  background: var(--accent-soft); border: 1px solid rgba(52, 199, 89, 0.25);
  border-radius: 12px; padding: 12px 14px; font-size: 0.86rem; line-height: 1.45;
}
.help strong { color: var(--accent); }
.help p { margin: 6px 0 0; }
.help code { background: var(--bg); padding: 1px 6px; border-radius: 5px; }
.safety { margin: 0; font-size: 0.82rem; line-height: 1.45; color: var(--text); background: rgba(10, 132, 255, 0.08); border: 1px solid rgba(10, 132, 255, 0.22); border-radius: 14px; padding: 10px 12px; }
.privacy-link { color: var(--muted); font-size: 0.85rem; text-decoration: none; }
.link { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 4px; }
.terms { flex-direction: row; align-items: flex-start; gap: 10px; color: var(--text); font-size: 14px; }
.terms input { width: 20px; height: 20px; margin-top: 1px; accent-color: var(--accent); flex-shrink: 0; }
</style>
