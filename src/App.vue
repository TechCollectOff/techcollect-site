<script setup>
import { ref, computed, watch, onMounted } from 'vue'
import { useRoute } from 'vue-router'
import { auth, leaveBanScreen, joinBackspace, setAge, signOut, TERMS_VERSION } from './lib/auth'
import { adminBadge } from './lib/bs'
import AuthView from './views/AuthView.vue'

const route = useRoute()
const isPublic = computed(() => !!route.meta.public)
const me = computed(() => auth.me)
const needsJoin = computed(() => me.value && !me.value.too_young && me.value.age != null && (!me.value.member || (me.value.terms_version ?? 0) < TERMS_VERSION))
const needsAge = computed(() => me.value && me.value.age == null && !me.value.is_admin)

const termsOk = ref(false)
const busy = ref(false)
const error = ref('')
const age = ref(null)
async function join() {
  error.value = ''; busy.value = true
  try { await joinBackspace() } catch (e) { error.value = e.message } finally { busy.value = false }
}
async function saveAge() {
  error.value = ''; busy.value = true
  try { await setAge(age.value) } catch (e) { error.value = e.message } finally { busy.value = false }
}

const badge = ref(0)
async function refreshBadge() { if (me.value?.is_admin) badge.value = await adminBadge().catch(() => 0) }
watch(() => me.value?.is_admin, refreshBadge)
onMounted(() => { refreshBadge(); setInterval(refreshBadge, 60000) })
</script>

<template>
  <!-- Connexion ou appareil bannis -->
  <main v-if="auth.forbidden" class="gate">
    <h1 class="glitch" data-text="ACCÈS INTERDIT">ACCÈS INTERDIT</h1>
    <p>Cet appareil ou cette connexion a été bloqué par la modération de Backspace.</p>
  </main>

  <!-- Compte banni -->
  <main v-else-if="auth.ban" class="gate">
    <h1 class="glitch" data-text="COMPTE BANNI">COMPTE BANNI</h1>
    <p>Ton compte a été supprimé par la modération. Message du modérateur :</p>
    <blockquote class="panel">{{ auth.ban.message }}</blockquote>
    <button class="btn ghost" @click="leaveBanScreen">J'ai compris</button>
  </main>

  <!-- Pages publiques : accord parental, conditions -->
  <RouterView v-else-if="isPublic" />

  <!-- Pas connecté -->
  <AuthView v-else-if="!auth.session" />

  <main v-else-if="!me" class="gate"><p class="muted">Chargement…</p></main>

  <!-- Moins de 13 ans -->
  <main v-else-if="me.too_young && me.age != null" class="gate">
    <h1>⌫ BACKSPACE</h1>
    <p>Backspace est réservé aux <b>13 ans et plus</b>. Ton compte est conservé, mais tu ne peux pas utiliser Backspace pour l'instant.</p>
    <button class="btn ghost" @click="signOut">Se déconnecter</button>
  </main>

  <!-- Ancien compte TechCollect sans âge -->
  <main v-else-if="needsAge" class="gate">
    <h1>⌫ BACKSPACE</h1>
    <p>Ton âge sert uniquement à te placer dans le bon espace (moins de 18 ans ou adultes). Il n'est jamais affiché, et tu ne pourras plus le modifier.</p>
    <label>Âge<input v-model.number="age" type="number" inputmode="numeric" min="1" max="120" /></label>
    <p v-if="error" class="error">{{ error }}</p>
    <button class="btn" :disabled="busy || !age" @click="saveAge">Valider</button>
  </main>

  <!-- Rejoindre Backspace (comptes TechCollect) ou nouvelles conditions -->
  <main v-else-if="needsJoin" class="gate">
    <h1 class="glitch" data-text="BACKSPACE">BACKSPACE</h1>
    <p class="g">Bienvenue{{ me.member ? '' : ', ' + me.pseudo }}.</p>
    <template v-if="!me.member">
      <p>Ton compte TechCollect te connecte à Backspace : même mail, même mot de passe. Avant de commencer :</p>
      <ul class="rules">
        <li>Tes posts sont <b>anonymes</b> : un identifiant chiffré, différent à chaque post. Ton pseudo n'est visible que par toi.</li>
        <li>Chaque post <b>disparaît au bout de 24 heures</b>.</li>
        <li>Anonyme ne veut pas dire tout permis : les contenus illégaux, le harcèlement et les infos personnelles sont interdits, et la modération peut retrouver l'auteur d'un post si la loi l'exige.</li>
      </ul>
    </template>
    <p v-else>Les conditions de Backspace ont changé. Lis-les et accepte-les pour continuer.</p>
    <label class="check"><input v-model="termsOk" type="checkbox" /><span>J'ai lu et j'accepte les <RouterLink to="/conditions">conditions de Backspace</RouterLink>.</span></label>
    <p v-if="error" class="error">{{ error }}</p>
    <button class="btn" :disabled="busy || !termsOk" @click="join">{{ me.member ? 'Accepter' : 'Entrer dans Backspace' }}</button>
    <button class="link" @click="signOut">Se déconnecter</button>
  </main>

  <!-- L'app -->
  <div v-else class="shell">
    <header class="top">
      <RouterLink to="/" class="brand"><span class="g">⌫</span> <span class="glitch" data-text="BACKSPACE">BACKSPACE</span></RouterLink>
      <RouterLink v-if="me.is_admin" to="/admin" class="adm" aria-label="Modération">⚑<i v-if="badge">{{ badge }}</i></RouterLink>
    </header>
    <div class="view"><RouterView /></div>
    <nav class="tabs">
      <RouterLink to="/" :class="{ on: route.name === 'posts' }">POSTS</RouterLink>
      <RouterLink to="/moi" :class="{ on: route.name === 'moi' }">MOI</RouterLink>
    </nav>
  </div>
</template>

<style scoped>
.gate { min-height: 100dvh; max-width: 520px; margin: 0 auto; padding: calc(40px + var(--top)) 20px 40px; display: flex; flex-direction: column; gap: 16px; justify-content: center; }
.gate h1 { font-size: clamp(2rem, 10vw, 3rem); }
.gate p { margin: 0; line-height: 1.55; }
.rules { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 8px; line-height: 1.5; }
blockquote { margin: 0; white-space: pre-wrap; }
.shell { min-height: 100dvh; display: flex; flex-direction: column; }
.top { position: sticky; top: 0; z-index: 20; background: #000; border-bottom: 1px solid var(--line);
  padding: calc(10px + var(--top)) 16px 10px; display: flex; align-items: center; justify-content: space-between; }
.brand .g { font-size: 20px; vertical-align: -2px; }
.brand { color: var(--text); text-decoration: none; font-weight: 700; letter-spacing: 0.14em; font-size: 15px; }
.adm { position: relative; color: var(--warn); text-decoration: none; font-size: 20px; padding: 4px 8px; }
.adm i { position: absolute; top: -4px; right: -6px; background: var(--danger); color: #000; font: 700 11px/18px var(--mono); min-width: 18px; text-align: center; padding: 0 4px; font-style: normal; }
.view { flex: 1; width: 100%; max-width: 640px; margin: 0 auto; padding: 16px 14px calc(90px + var(--bottom)); }
.tabs { position: fixed; left: 0; right: 0; bottom: 0; z-index: 20; background: #000; border-top: 1px solid var(--line); display: flex; padding-bottom: var(--bottom); }
.tabs a { flex: 1; text-align: center; padding: 18px 0; color: var(--muted); text-decoration: none; letter-spacing: 0.14em; font-size: 14px; }
.tabs a.on { color: var(--g); }
</style>
