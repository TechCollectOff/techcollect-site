<script setup>
// SOS au modérateur (espace moins de 18 ans) : la conversation entière est transmise
// et le contact avec l'autre personne est coupé immédiatement.
import { ref } from 'vue'
import { sendSos } from '../lib/sos'
import { auth } from '../lib/auth'
import { loadRelations } from '../lib/social'

const props = defineProps({
  targetUser: { type: String, required: true },
  targetName: { type: String, default: '' },
  messages: { type: Array, default: () => [] },
})
const emit = defineEmits(['close', 'sent'])
const busy = ref(false)
const error = ref('')
const sent = ref(false)

function transcript() {
  const me = auth.session?.user?.id
  const head = `Conversation entre ${auth.pseudo} (a envoyé le SOS) et ${props.targetName}\nTransmise le ${new Date().toLocaleString('fr-FR')}\n\n`
  const lines = props.messages.map((m) => `[${new Date(m.at).toLocaleString('fr-FR')}] ${m.from === me ? auth.pseudo : props.targetName} : ${m.body}`)
  return head + (lines.length ? lines.join('\n') : '(aucun message enregistré sur cet appareil)')
}

async function send() {
  busy.value = true
  error.value = ''
  try {
    await sendSos(props.targetUser, transcript())
    sent.value = true
    loadRelations().catch(() => {})
    emit('sent')
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="overlay" @click.self="!busy && emit('close')">
    <div class="sheet card" role="dialog" aria-modal="true">
      <template v-if="!sent">
        <span class="big">🆘</span>
        <h3>SOS au modérateur</h3>
        <ul class="what">
          <li>📨 Toute ta conversation avec <b>{{ targetName }}</b> est envoyée au modérateur, qui va la lire.</li>
          <li>🚫 <b>{{ targetName }}</b> ne pourra plus t'écrire, tout de suite.</li>
          <li>🤫 Il ne reçoit aucune notification de ton SOS.</li>
        </ul>
        <p class="warn">⚠️ Le modérateur n'est pas connecté tout le temps. <b>Si tu es en danger maintenant, appelle le 17.</b></p>
        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn sos" :disabled="busy" @click="send">{{ busy ? 'Envoi…' : 'Envoyer le SOS' }}</button>
        <button class="btn ghost" :disabled="busy" @click="emit('close')">Annuler</button>
      </template>
      <template v-else>
        <span class="big">💚</span>
        <h3>SOS envoyé. Tu as bien fait.</h3>
        <p>Le modérateur va lire la conversation et te répondre ici. {{ targetName }} ne peut plus t'écrire.</p>
        <p>Parles-en aussi à un adulte de confiance : un parent, un prof, l'infirmière scolaire.</p>
        <button class="btn primary" @click="emit('close')">Fermer</button>
      </template>
      <div class="calls">
        <a href="tel:17"><b>17</b>Police · urgence</a>
        <a href="tel:119"><b>119</b>Enfance en danger</a>
        <a href="tel:3018"><b>3018</b>Harcèlement en ligne</a>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 45; background: var(--scrim); backdrop-filter: blur(6px); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
@media (min-width: 700px) { .overlay { align-items: center; } }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 460px; display: flex; flex-direction: column; gap: 12px; text-align: center; max-height: 92dvh; overflow-y: auto; }
.big { font-size: 3rem; }
h3 { margin: 0; }
p { margin: 0; line-height: 1.45; }
.what { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 8px; text-align: left; font-size: 0.93rem; line-height: 1.4; }
.warn { text-align: left; font-size: 0.88rem; background: rgba(255, 59, 48, 0.08); border: 1px solid rgba(255, 59, 48, 0.35); border-radius: 12px; padding: 10px 12px; }
.btn.sos { background: linear-gradient(180deg, #ff5a4f, #d92c22); color: #fff; border-color: transparent; font-size: 1.05rem; box-shadow: 0 8px 22px rgba(255, 59, 48, 0.35); }
.calls { display: grid; grid-template-columns: repeat(3, 1fr); gap: 6px; }
.calls a { display: flex; flex-direction: column; align-items: center; gap: 2px; padding: 8px 4px; border-radius: 14px; background: var(--bg); border: 1px solid var(--line); color: var(--muted); text-decoration: none; font-size: 0.72rem; }
.calls b { font-size: 1.2rem; color: var(--accent-2); }
.calls a:first-child b { color: var(--danger); }
</style>
