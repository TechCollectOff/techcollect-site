<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { feed, clock } from '../lib/bs'
import { auth } from '../lib/auth'
import PostCard from '../components/PostCard.vue'
import ComposeSheet from '../components/ComposeSheet.vue'
import ReportSheet from '../components/ReportSheet.vue'
import ParentGate from '../components/ParentGate.vue'

const posts = ref([]), loading = ref(true), error = ref(''), more = ref(false)
const composing = ref(false), reporting = ref(null)

async function load(append = false) {
  error.value = ''
  try {
    const before = append && posts.value.length ? posts.value[posts.value.length - 1].created_at : null
    const rows = await feed(before)
    posts.value = append ? [...posts.value, ...rows] : rows
    more.value = rows.length === 50
  } catch (e) { error.value = e.message } finally { loading.value = false }
}
let timer
onMounted(() => { load(); timer = setInterval(() => load(), 60000) })
onUnmounted(() => clearInterval(timer))

// Les posts expirés disparaissent d'eux-mêmes
const visible = computed(() => posts.value.filter((p) => new Date(p.expires_at).getTime() > clock.now))
function posted() { composing.value = false; load() }
function reported(p) { reporting.value = null; posts.value = posts.value.filter((x) => x.id !== p.id) }

// Bannière « Ajoute Backspace à ton écran d'accueil » (iPhone et iPad, dans Safari)
const ios = /iphone|ipad|ipod/i.test(navigator.userAgent) && !window.navigator.standalone
const showInstall = ref(ios && (() => { try { return localStorage.getItem('bs-install-hint') !== '0' } catch { return true } })())
function hideInstall() { showInstall.value = false; try { localStorage.setItem('bs-install-hint', '0') } catch { /* rien */ } }
</script>

<template>
  <div class="feed">
    <div v-if="showInstall" class="install small">
      <span>📲 Ajoute Backspace à ton écran d'accueil : <b>Partager</b>, puis <b>Sur l'écran d'accueil</b>.</span>
      <button class="link" aria-label="Fermer" @click="hideInstall">✕</button>
    </div>

    <ParentGate v-if="auth.me?.needs_parent" />

    <button v-if="auth.me?.can_write" class="compose" @click="composing = true">
      <span class="g">&gt;</span> Écris quelque chose<span class="cursor">▌</span>
    </button>

    <div class="bar small"><span class="muted">Derniers posts · 24 h</span><button class="link" @click="load()">↻ Actualiser</button></div>

    <p v-if="loading" class="muted center">Chargement…</p>
    <p v-else-if="error" class="error">{{ error }}</p>
    <div v-else-if="!visible.length" class="empty panel">
      <p class="g">// rien pour l'instant</p>
      <p class="muted">Aucun post dans les dernières 24 heures. Lance-toi : personne ne saura que c'est toi.</p>
    </div>
    <TransitionGroup v-else name="list" tag="div" class="list">
      <PostCard v-for="p in visible" :key="p.id" :post="p" @report="reporting = p" />
    </TransitionGroup>
    <button v-if="more" class="btn ghost" @click="load(true)">Voir plus</button>

    <ComposeSheet v-if="composing" @close="composing = false" @posted="posted" />
    <ReportSheet v-if="reporting" :post="reporting" @close="reporting = null" @done="reported" />
  </div>
</template>

<style scoped>
.feed { display: flex; flex-direction: column; gap: 14px; }
.install { display: flex; align-items: center; justify-content: space-between; gap: 8px; border: 1px dashed var(--line2); padding: 8px 12px; }
.compose { text-align: left; background: #000; border: 1px solid var(--line2); color: var(--muted); padding: 16px; cursor: pointer; font-size: 15px; min-height: 56px; }
.compose:hover { border-color: var(--g); }
.cursor { color: var(--g); animation: blink 1s steps(1) infinite; margin-left: 2px; }
@keyframes blink { 50% { opacity: 0; } }
.bar { display: flex; justify-content: space-between; align-items: center; }
.list { display: flex; flex-direction: column; gap: 12px; }
.empty p { margin: 0; }
.center { text-align: center; }
.list-leave-active { transition: opacity 0.25s, transform 0.25s; }
.list-leave-to { opacity: 0; transform: translateX(-20px); }
</style>
