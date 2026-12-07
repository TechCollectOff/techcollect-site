<script setup>
import MorphTransition from '../components/MorphTransition.vue'
import { ref, computed, onMounted, onUnmounted, nextTick, watch } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import ReportSheet from '../components/ReportSheet.vue'
import SosSheet from '../components/SosSheet.vue'
import { auth, isMinor } from '../lib/auth'
import { pseudosFor, loadRelations, social, friendStatus } from '../lib/social'
import { inbox, loadConversation, sendMessage, setActiveChat, syncInbox, clearConversation } from '../lib/messages'

const route = useRoute()
const router = useRouter()
const id = route.params.id
const me = auth.session?.user?.id
const pseudo = ref('')
const text = ref('')
const error = ref('')
const sending = ref(false)
const list = ref(null)
const confirmClear = ref(false)
const reporting = ref(false)
const sos = ref(false)
const minor = computed(() => isMinor())
const received = computed(() => messages.value.filter((m) => m.from !== me))

const messages = computed(() => { inbox.version; return loadConversation(id) })
const isFriend = computed(() => friendStatus(id) === 'friend')

async function scrollDown() {
  await nextTick()
  if (list.value) list.value.scrollTop = list.value.scrollHeight
}
watch(() => messages.value.length, scrollDown)

onMounted(async () => {
  setActiveChat(id)
  if (!social.loaded) await loadRelations()
  pseudo.value = (await pseudosFor([id]))[id]
  await syncInbox()
  scrollDown()
})
onUnmounted(() => setActiveChat(null))

async function send() {
  if (!text.value.trim()) return
  error.value = ''
  sending.value = true
  try {
    await sendMessage(id, text.value)
    text.value = ''
  } catch (e) { error.value = e.message } finally { sending.value = false }
}

function clear() {
  if (!confirmClear.value) { confirmClear.value = true; return }
  clearConversation(id)
  confirmClear.value = false
}

const time = (iso) => new Date(iso).toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' })
const day = (iso) => new Date(iso).toLocaleDateString('fr-FR', { weekday: 'long', day: 'numeric', month: 'long' })
const showDay = (i) => i === 0 || messages.value[i - 1].at.slice(0, 10) !== messages.value[i].at.slice(0, 10)
</script>

<template>
  <div class="chat">
    <header class="topbar">
      <button class="btn ghost small" @click="router.back()">←</button>
      <button class="who" @click="router.push(`/ami/${id}`)">
        <Avatar :name="pseudo" :size="34" />
        <strong>{{ pseudo }}</strong>
      </button>
      <button v-if="minor" class="sos-btn" title="SOS au modérateur" aria-label="SOS au modérateur" @click="sos = true">SOS</button>
      <button v-if="minor" class="btn ghost small" title="Signaler" aria-label="Signaler cette personne" @click="reporting = true">🚩</button>
      <button class="btn ghost small" @click="clear">{{ confirmClear ? 'Confirmer' : '🗑️' }}</button>
    </header>

    <div class="warning">
      🔒 <strong>Attention :</strong> les conversations sont conservées localement par sécurité, uniquement sur cet appareil.
      Les messages sont chiffrés de bout en bout et le serveur efface chaque message dès sa livraison. Si tu changes de téléphone ou vides les données du navigateur, l'historique sera perdu.
    </div>
    <div class="tip" data-zone="chat-tip">⚠️ Ne partage jamais tes identifiants ni d'informations personnelles (adresse, téléphone…). TechCollect ne te les demandera jamais.</div>

    <main ref="list" class="messages">
      <p v-if="!messages.length" class="muted empty">Aucun message. Dis bonjour à {{ pseudo }} 👋</p>
      <template v-for="(m, i) in messages" :key="m.id">
        <p v-if="showDay(i)" class="day">{{ day(m.at) }}</p>
        <div class="bubble" :class="m.from === me ? 'mine' : 'theirs'">
          <span>{{ m.body }}</span>
          <small>{{ time(m.at) }}</small>
        </div>
      </template>
    </main>

    <MorphTransition>
      <SosSheet v-if="sos" :target-user="id" :target-name="pseudo" :messages="messages" @close="sos = false" />
    </MorphTransition>
    <MorphTransition>
      <ReportSheet v-if="reporting" :target-user="id" :target-name="pseudo" :received="received" @close="reporting = false" />
    </MorphTransition>

    <form class="composer" @submit.prevent="send">
      <p v-if="error" class="error">{{ error }}</p>
      <p v-else-if="social.loaded && !isFriend" class="error">Vous n'êtes plus amis : impossible d'envoyer un message.</p>
      <div class="row">
        <input v-model="text" placeholder="Ton message…" maxlength="2000" :disabled="social.loaded && !isFriend" enterkeyhint="send" />
        <button class="btn primary" :disabled="sending || !text.trim()">➤</button>
      </div>
    </form>
  </div>
</template>

<style scoped>
.chat { height: 100dvh; display: flex; flex-direction: column; }
.topbar {
  display: flex; align-items: center; gap: 10px; padding: calc(env(safe-area-inset-top) + 10px) 12px 10px;
  background: var(--bar-bg); border-bottom: 1px solid var(--line); backdrop-filter: var(--glass-filter);
}
.sos-btn {
  flex-shrink: 0; border: 0; border-radius: 99px; padding: 8px 14px; cursor: pointer; font: inherit; font-weight: 800; letter-spacing: 0.06em;
  color: #fff; background: linear-gradient(180deg, #ff5a4f, #d92c22); box-shadow: 0 4px 14px rgba(255, 59, 48, 0.4);
}
.sos-btn:active { transform: scale(0.95); }
.who { flex: 1; display: flex; align-items: center; gap: 10px; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; }
.warning {
  margin: 10px 12px 0; padding: 10px 12px; border-radius: 12px; font-size: 0.8rem; line-height: 1.4;
  background: rgba(255, 200, 97, 0.1); border: 1px solid rgba(255, 200, 97, 0.35); color: var(--warn-text);
}
.tip { margin: 6px 12px 0; padding: 8px 12px; border-radius: 12px; font-size: 0.78rem; line-height: 1.4; background: rgba(255, 59, 48, 0.07); border: 1px solid rgba(255, 59, 48, 0.25); }
.messages { flex: 1; overflow-y: auto; padding: 12px; display: flex; flex-direction: column; gap: 6px; }
.empty { text-align: center; margin-top: 40px; }
.day { align-self: center; font-size: 0.75rem; color: var(--muted); margin: 10px 0 4px; }
.day::first-letter { text-transform: uppercase; }
.bubble { max-width: 78%; padding: 9px 13px; border-radius: 18px; display: flex; flex-direction: column; gap: 2px; word-break: break-word; }
.bubble small { font-size: 0.68rem; opacity: 0.7; align-self: flex-end; }
.mine { align-self: flex-end; background: var(--accent); color: var(--on-accent); border-bottom-right-radius: 6px; }
.theirs { align-self: flex-start; background: var(--chip); border: 1px solid var(--line); border-bottom-left-radius: 6px; box-shadow: 0 2px 8px rgba(31, 38, 64, 0.08); }
.composer { padding: 8px 12px calc(env(safe-area-inset-bottom) + 10px); border-top: 1px solid var(--line); background: var(--bar-bg); backdrop-filter: var(--glass-filter); }
.composer .error { margin: 0 0 6px; font-size: 0.82rem; }
.row { display: flex; gap: 8px; }
.row input { flex: 1; border-radius: 99px; }
.row .btn { border-radius: 50%; width: 48px; height: 48px; padding: 0; }
</style>
