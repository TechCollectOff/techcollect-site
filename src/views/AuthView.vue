<script setup>
const logo = import.meta.env.BASE_URL + 'favicon.svg'
import { ref, computed } from 'vue'
import { signIn, signUp } from '../lib/auth'

const mode = ref('login') // 'login' | 'signup'
const pseudo = ref('')
const password = ref('')
const confirm = ref('')
const error = ref('')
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
    if (isSignup.value) await signUp(pseudo.value, password.value)
    else await signIn(pseudo.value, password.value)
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

      <label>
        Pseudo
        <input v-model="pseudo" autocomplete="username" autocapitalize="off" spellcheck="false" required />
      </label>

      <label>
        Mot de passe
        <input v-model="password" type="password" :autocomplete="isSignup ? 'new-password' : 'current-password'" minlength="6" required />
      </label>

      <label v-if="isSignup">
        Confirmer le mot de passe
        <input v-model="confirm" type="password" autocomplete="new-password" minlength="6" required />
      </label>

      <p v-if="error" class="error">{{ error }}</p>

      <button class="btn primary" :disabled="loading">
        {{ loading ? 'Patiente…' : isSignup ? 'Créer mon compte' : 'Se connecter' }}
      </button>

      <button type="button" class="link" @click="switchMode">
        {{ isSignup ? "J'ai déjà un compte" : "Pas encore de compte ? Créer un compte" }}
      </button>
    </form>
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
.form { width: 100%; max-width: 380px; display: flex; flex-direction: column; gap: 14px; }
.form h2 { margin: 0 0 4px; font-size: 1.2rem; }
.link { background: none; border: 0; color: var(--accent); cursor: pointer; font: inherit; padding: 4px; }
</style>
