<script setup>
import { ref, computed } from 'vue'
import { signIn, signUp } from '../lib/auth'

const mode = ref('login')
const email = ref(''), pseudo = ref(''), age = ref(null), password = ref(''), confirm = ref('')
const termsOk = ref(false), error = ref(''), loading = ref(false)
const isSignup = computed(() => mode.value === 'signup')

async function submit() {
  error.value = ''
  if (isSignup.value && password.value !== confirm.value) { error.value = 'Les deux mots de passe ne correspondent pas.'; return }
  loading.value = true
  try {
    if (isSignup.value) {
      if (!termsOk.value) throw new Error('Accepte les conditions pour créer ton compte.')
      await signUp(email.value, pseudo.value, password.value, age.value)
    } else await signIn(email.value, password.value)
  } catch (e) { error.value = e.message } finally { loading.value = false }
}
function toggle() { mode.value = isSignup.value ? 'login' : 'signup'; error.value = '' }
</script>

<template>
  <main class="auth">
    <section class="hero">
      <p class="prompt">&gt; connexion.exe</p>
      <h1 class="glitch" data-text="BACKSPACE">BACKSPACE</h1>
      <p class="tag">Le réseau social qui efface ton identité.</p>
    </section>

    <form class="panel" @submit.prevent="submit">
      <h2>{{ isSignup ? 'Créer un compte' : 'Connexion' }}</h2>
      <p v-if="!isSignup" class="muted small">Tu avais un compte TechCollect ? Il marche ici : même mail, même mot de passe.</p>
      <div v-else class="help small">
        <p><b class="g">Mail</b> : sert uniquement à te connecter. Personne ne le voit.</p>
        <p><b class="g">Pseudo</b> : visible par toi seul, jamais sur tes posts.</p>
        <p><b class="g">Âge</b> : 13 ans minimum. Il te place dans le bon espace (moins de 18 ans ou adultes) et n'est jamais affiché. Avant 15 ans, un parent devra donner son accord pour publier.</p>
      </div>

      <label>Mail<input v-model="email" type="email" autocomplete="email" inputmode="email" autocapitalize="off" spellcheck="false" required /></label>
      <label v-if="isSignup">Pseudo<input v-model="pseudo" type="text" autocomplete="nickname" autocapitalize="off" spellcheck="false" maxlength="20" placeholder="3 à 20 caractères" required /></label>
      <label v-if="isSignup">Âge<input v-model.number="age" type="number" inputmode="numeric" min="13" max="120" required /></label>
      <label>Mot de passe<input v-model="password" type="password" :autocomplete="isSignup ? 'new-password' : 'current-password'" required /></label>
      <label v-if="isSignup">Confirmer le mot de passe<input v-model="confirm" type="password" autocomplete="new-password" required /></label>
      <label v-if="isSignup" class="check"><input v-model="termsOk" type="checkbox" /><span>J'ai lu et j'accepte les <RouterLink to="/conditions">conditions de Backspace</RouterLink>.</span></label>

      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn" :disabled="loading || (isSignup && !termsOk)">{{ loading ? 'Patiente…' : isSignup ? 'Créer mon compte' : 'Se connecter' }}</button>
      <p class="muted small">🔒 Backspace ne te demandera jamais tes identifiants par mail ou par message. Connecte-toi uniquement sur <b>techcollectoff.github.io</b>.</p>
      <button type="button" class="link" @click="toggle">{{ isSignup ? "J'ai déjà un compte" : 'Pas encore de compte ? Créer un compte' }}</button>
    </form>

    <nav class="legal small">
      <RouterLink to="/conditions">Conditions</RouterLink> · <RouterLink to="/confidentialite">Confidentialité</RouterLink> · <RouterLink to="/mentions">Mentions légales</RouterLink>
    </nav>
  </main>
</template>

<style scoped>
.auth { min-height: 100dvh; max-width: 480px; margin: 0 auto; padding: calc(36px + var(--top)) 18px calc(30px + var(--bottom)); display: flex; flex-direction: column; gap: 22px; justify-content: center; }
.prompt { margin: 0; color: var(--muted); font-size: 13px; }
h1 { font-size: clamp(2.6rem, 13vw, 4rem); line-height: 1; }
.tag { margin: 8px 0 0; color: var(--g); }
.help p { margin: 0 0 6px; line-height: 1.45; }
.legal { text-align: center; color: var(--muted); }
.legal a { color: var(--muted); }
</style>
