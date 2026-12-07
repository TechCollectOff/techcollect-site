<script setup>
import { ref, computed } from 'vue'
import { REASONS, sendReport } from '../lib/reports'
import { relationWith, removeRelation } from '../lib/social'

const props = defineProps({
  targetUser: { type: String, required: true },
  targetName: { type: String, default: '' },
  device: { type: Object, default: null },        // post signalé (Brocante)
  video: { type: Object, default: null },         // vidéo signalée (Étagère)
  received: { type: Array, default: () => [] },   // messages reçus de cette personne (discussion)
})
const emit = defineEmits(['close', 'sent'])

const reason = ref('')
const details = ref('')
const attach = ref(false)
const unfriend = ref(false)
const busy = ref(false)
const error = ref('')
const done = ref(false)

const friend = computed(() => relationWith(props.targetUser))
const lastReceived = computed(() => props.received.slice(-10))
const subject = computed(() => (props.device ? `le post « ${props.device.brand ?? ''} ${props.device.model} » de ${props.targetName}` : props.video ? `la vidéo de ${props.targetName}` : props.targetName))

async function submit() {
  if (!reason.value) { error.value = 'Choisis ce qui ne va pas.'; return }
  busy.value = true
  error.value = ''
  try {
    const quoted = attach.value
      ? lastReceived.value.map((m) => `[${new Date(m.at).toLocaleString('fr-FR')}] ${m.body}`).join('\n')
      : ''
    await sendReport({ targetUser: props.targetUser, deviceId: props.device?.id ?? null, videoId: props.video?.id ?? null, reason: reason.value, details: details.value, quoted })
    if (unfriend.value && friend.value) await removeRelation(friend.value).catch(() => {})
    done.value = true
    emit('sent')
  } catch (e) { error.value = e.message } finally { busy.value = false }
}
</script>

<template>
  <div class="overlay" @click.self="emit('close')">
    <div class="sheet card" role="dialog" aria-modal="true">
      <template v-if="!done">
        <header>
          <h3>🚩 Signaler</h3>
          <button class="x" aria-label="Fermer" @click="emit('close')">✕</button>
        </header>
        <p class="muted lead">Tu signales {{ subject }}. Personne ne saura que c'est toi.</p>

        <div class="reasons" role="radiogroup">
          <button v-for="r in REASONS" :key="r.value" type="button" class="reason" :class="{ on: reason === r.value }"
                  role="radio" :aria-checked="reason === r.value" @click="reason = r.value">
            <span class="ic">{{ r.icon }}</span><span>{{ r.label }}</span>
          </button>
        </div>

        <label>Tu veux expliquer ? <small class="muted">(facultatif)</small>
          <textarea v-model="details" rows="3" maxlength="1000" placeholder="Raconte ce qui s'est passé, avec tes mots." />
        </label>

        <label v-if="lastReceived.length" class="check">
          <input v-model="attach" type="checkbox" />
          <span>Joindre ses {{ lastReceived.length }} derniers messages
            <small class="muted">Les messages sont chiffrés : sans ça, le modérateur ne peut pas les lire.</small></span>
        </label>
        <label v-if="friend" class="check">
          <input v-model="unfriend" type="checkbox" />
          <span>Retirer {{ targetName }} de mes amis <small class="muted">Il ne pourra plus t'écrire.</small></span>
        </label>

        <p v-if="error" class="error">{{ error }}</p>
        <button class="btn primary send" :disabled="busy || !reason" @click="submit">{{ busy ? 'Envoi…' : 'Envoyer le signalement' }}</button>
      </template>

      <div v-else class="thanks">
        <span class="big">💚</span>
        <h3>Merci, tu as bien fait.</h3>
        <p>Un modérateur va regarder très vite.<template v-if="device || video"> Ce contenu est déjà caché pour toi.</template></p>
        <div class="help">
          <strong>Si ça t'a fait peur ou t'a fait du mal</strong>
          <p>Parles-en à un adulte de confiance : un parent, un prof, l'infirmière scolaire.</p>
          <p>Tu peux aussi appeler le <a href="tel:3018"><b>3018</b></a>, gratuit et anonyme, pour le harcèlement et les violences sur internet.
            En cas de danger, appelle le <a href="tel:119"><b>119</b></a> (Allô Enfance en Danger), jour et nuit.</p>
        </div>
        <button class="btn" @click="emit('close')">Fermer</button>
      </div>
    </div>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 40; background: var(--scrim); backdrop-filter: blur(5px); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
@media (min-width: 700px) { .overlay { align-items: center; } }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 12px; max-height: 92dvh; overflow-y: auto; }
header { display: flex; align-items: center; justify-content: space-between; }
h3 { margin: 0; }
.x { background: var(--chip); border: 1px solid var(--line); color: var(--text); width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font: inherit; }
.lead { margin: 0; font-size: 0.88rem; }
.reasons { display: flex; flex-direction: column; gap: 6px; }
.reason {
  display: flex; align-items: center; gap: 10px; text-align: left; cursor: pointer; font: inherit; font-size: 0.92rem; color: var(--text);
  background: var(--bg); border: 1px solid var(--line); border-radius: 14px; padding: 10px 12px;
}
.reason.on { border-color: var(--danger); background: rgba(255, 59, 48, 0.1); font-weight: 600; }
.ic { font-size: 1.2rem; width: 26px; text-align: center; }
textarea { width: 100%; resize: vertical; }
.check { flex-direction: row; align-items: flex-start; gap: 10px; color: var(--text); font-size: 0.9rem; }
.check input { width: 20px; height: 20px; margin-top: 2px; accent-color: var(--accent); }
.check span { display: flex; flex-direction: column; gap: 2px; }
.check small { font-size: 0.78rem; }
.send { background: linear-gradient(180deg, #ff5a4f, #e5342a); box-shadow: 0 8px 22px rgba(255, 59, 48, 0.3); }
.thanks { display: flex; flex-direction: column; gap: 10px; text-align: center; align-items: center; }
.thanks p { margin: 0; }
.big { font-size: 3rem; }
.help { text-align: left; background: rgba(10, 132, 255, 0.08); border: 1px solid rgba(10, 132, 255, 0.3); border-radius: 14px; padding: 12px; font-size: 0.88rem; line-height: 1.45; display: flex; flex-direction: column; gap: 6px; }
.help a { color: var(--accent-2); }
.thanks .btn { width: 100%; }
</style>
