<script setup>
import { ref } from 'vue'
import { report, CAUSES } from '../lib/bs'
import { auth } from '../lib/auth'

const props = defineProps({ post: { type: Object, required: true } })
const emit = defineEmits(['close', 'done'])
const cause = ref(''), error = ref(''), busy = ref(false), sent = ref(false)

async function send() {
  error.value = ''; busy.value = true
  try { await report(props.post.id, cause.value); sent.value = true } catch (e) { error.value = e.message } finally { busy.value = false }
}
function close() { if (sent.value) emit('done', props.post); else emit('close') }
</script>

<template>
  <div class="overlay" @click.self="close">
    <div class="sheet" role="dialog" aria-modal="true" aria-label="Signaler un post">
      <template v-if="!sent">
        <h2 class="g">SIGNALER</h2>
        <p class="small muted">Ton signalement est anonyme. Le post disparaît de ton fil tout de suite, et pour tout le monde après 3 signalements, en attendant la modération.</p>
        <div class="causes" role="radiogroup">
          <label v-for="[k, l] in CAUSES" :key="k" class="check"><input v-model="cause" type="radio" :value="k" /><span>{{ l }}</span></label>
        </div>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn" :disabled="busy || !cause" @click="send">Envoyer le signalement</button>
        <button class="link" @click="close">Annuler</button>
      </template>
      <template v-else>
        <h2 class="g">MERCI</h2>
        <p>Le signalement est envoyé à la modération. Le post n'apparaît plus dans ton fil.</p>
        <div v-if="auth.me?.space === 'minor'" class="panel small">
          <p>Si ce post te fait du mal ou te met en danger, parles-en à un adulte de confiance.</p>
          <p><b>3018</b> : harcèlement et violences en ligne (gratuit, anonyme)<br><b>119</b> : enfance en danger (gratuit, 24 h sur 24)<br><b>17</b> : en cas d'urgence</p>
        </div>
        <button class="btn" @click="close">Fermer</button>
      </template>
    </div>
  </div>
</template>

<style scoped>
.causes { display: flex; flex-direction: column; gap: 10px; }
.panel p { margin: 0 0 6px; line-height: 1.5; }
</style>
