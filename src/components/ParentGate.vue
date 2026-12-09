<script setup>
// 13 et 14 ans : un parent doit donner son accord avant de publier ou de mettre des j'aime
import { ref } from 'vue'
import { auth, loadMe } from '../lib/auth'
import { askParent } from '../lib/bs'

const email = ref(''), error = ref(''), busy = ref(false), sent = ref(false)
async function send() {
  error.value = ''; busy.value = true
  try { await askParent(email.value.trim()); sent.value = true; await loadMe() } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <section class="panel gate">
    <h2 class="m">Accord parental</h2>
    <p>Avant 15 ans, un parent doit donner son accord pour que tu puisses publier et mettre des j'aime. En attendant, tu peux lire les posts.</p>
    <p v-if="auth.me?.parent_status === 'pending' || sent" class="ok">Demande envoyée. Ton parent a reçu un mail avec un lien (valable 7 jours). Pense à vérifier ses spams.</p>
    <p v-else-if="auth.me?.parent_status === 'refused'" class="error">Ton parent a refusé. Tu peux en reparler avec lui et refaire une demande.</p>
    <label>Mail de ton parent<input v-model="email" type="email" inputmode="email" autocapitalize="off" spellcheck="false" /></label>
    <p v-if="error" class="error">{{ error }}</p>
    <button class="btn" :disabled="busy || !email" @click="send">{{ auth.me?.parent_status === 'pending' || sent ? 'Renvoyer la demande' : 'Demander son accord' }}</button>
  </section>
</template>

<style scoped>
.gate p { margin: 0; line-height: 1.5; }
</style>
