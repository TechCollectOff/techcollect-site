<script setup>
import { ref, computed, onMounted, watch } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import RefreshButton from '../components/RefreshButton.vue'
import { social, loadRelations, searchUsers, sendRequest, acceptRequest, removeRelation, friendStatus } from '../lib/social'
import { inbox, loadConversation } from '../lib/messages'

const router = useRouter()
const query = ref('')
const results = ref([])
const searching = ref(false)
const busy = ref(false)
const confirmRemove = ref(null)

onMounted(loadRelations)

let timer
watch(query, (q) => {
  clearTimeout(timer)
  timer = setTimeout(async () => {
    searching.value = true
    results.value = await searchUsers(q)
    searching.value = false
  }, 300)
})

const incoming = computed(() => social.relations.filter((r) => r.status === 'pending' && r.incoming))
const outgoing = computed(() => social.relations.filter((r) => r.status === 'pending' && !r.incoming))
const friends = computed(() => social.relations.filter((r) => r.status === 'accepted').sort((a, b) => a.pseudo.localeCompare(b.pseudo)))

function lastMessage(friendId) {
  inbox.version // dépendance réactive
  const conv = loadConversation(friendId)
  return conv[conv.length - 1]
}

async function act(fn) {
  busy.value = true
  try { await fn() } finally { busy.value = false }
}
function remove(rel) {
  if (confirmRemove.value !== rel.id) { confirmRemove.value = rel.id; return }
  confirmRemove.value = null
  act(() => removeRelation(rel))
}
</script>

<template>
  <div class="page">
    <header class="topbar">
      <span class="title">👥 Cercle social</span>
      <RefreshButton />
    </header>

    <main class="content">
      <!-- Recherche -->
      <section>
        <input v-model="query" type="search" placeholder="🔍 Chercher un collectionneur par pseudo…" autocapitalize="off" />
        <ul v-if="query.trim().length >= 2" class="list card">
          <li v-if="searching" class="muted">Recherche…</li>
          <li v-else-if="!results.length" class="muted">Aucun pseudo trouvé.</li>
          <li v-for="u in results" :key="u.id">
            <Avatar :name="u.pseudo" :size="36" />
            <strong class="grow">{{ u.pseudo }}</strong>
            <button v-if="friendStatus(u.id) === 'none'" class="btn small primary" :disabled="busy" @click="act(() => sendRequest(u.id))">＋ Ajouter</button>
            <span v-else-if="friendStatus(u.id) === 'outgoing'" class="muted small">Demande envoyée</span>
            <span v-else-if="friendStatus(u.id) === 'incoming'" class="muted small">T'a demandé en ami</span>
            <span v-else class="ok small">✓ Ami</span>
          </li>
        </ul>
      </section>

      <!-- Demandes reçues -->
      <section v-if="incoming.length">
        <h2>Demandes reçues <span class="pill">{{ incoming.length }}</span></h2>
        <ul class="list card">
          <li v-for="r in incoming" :key="r.id">
            <Avatar :name="r.pseudo" :size="36" />
            <strong class="grow">{{ r.pseudo }}</strong>
            <button class="btn small primary" :disabled="busy" @click="act(() => acceptRequest(r))">Accepter</button>
            <button class="btn small ghost" :disabled="busy" @click="act(() => removeRelation(r))">Refuser</button>
          </li>
        </ul>
      </section>

      <!-- Amis -->
      <section>
        <h2>Mes amis <span class="muted">({{ friends.length }})</span></h2>
        <div v-if="!friends.length" class="card muted empty">
          Pas encore d'amis. Cherche un pseudo ci-dessus, ou ajoute des collectionneurs depuis la Brocante.
        </div>
        <ul v-else class="list card">
          <li v-for="r in friends" :key="r.id" class="friend">
            <button class="who" @click="router.push(`/ami/${r.other}`)">
              <Avatar :name="r.pseudo" :size="44" />
              <span>
                <strong>{{ r.pseudo }}</strong>
                <small class="muted">{{ lastMessage(r.other)?.body ?? 'Voir sa collection' }}</small>
              </span>
            </button>
            <button class="btn small chat" @click="router.push(`/messages/${r.other}`)">
              💬<em v-if="inbox.unread[r.other]">{{ inbox.unread[r.other] }}</em>
            </button>
            <button class="btn small ghost" :disabled="busy" @click="remove(r)">{{ confirmRemove === r.id ? 'Confirmer' : '✕' }}</button>
          </li>
        </ul>
      </section>

      <!-- Demandes envoyées -->
      <section v-if="outgoing.length">
        <h2>Demandes envoyées</h2>
        <ul class="list card">
          <li v-for="r in outgoing" :key="r.id">
            <Avatar :name="r.pseudo" :size="36" />
            <strong class="grow">{{ r.pseudo }}</strong>
            <span class="muted small">En attente</span>
            <button class="btn small ghost" :disabled="busy" @click="act(() => removeRelation(r))">Annuler</button>
          </li>
        </ul>
      </section>
    </main>
  </div>
</template>

<style scoped>
.topbar {
  position: sticky; top: 0; z-index: 5; display: flex; align-items: center; justify-content: space-between; gap: 12px; padding: calc(env(safe-area-inset-top) + 14px) 20px 12px;
  background: var(--bar-bg); backdrop-filter: var(--glass-filter); border-bottom: 1px solid var(--line);
}
.title { font-weight: 800; font-size: 1.25rem; }
.content { max-width: 640px; margin: 0 auto; padding: 16px 16px 110px; display: flex; flex-direction: column; gap: 22px; }
input { width: 100%; }
h2 { font-size: 1rem; margin: 0 0 10px; display: flex; align-items: center; gap: 8px; }
.pill { background: var(--danger); color: #fff; font-size: 0.75rem; padding: 1px 8px; border-radius: 99px; }
.list { list-style: none; margin: 10px 0 0; padding: 6px 14px; }
.list li { display: flex; align-items: center; gap: 10px; padding: 10px 0; border-bottom: 1px solid var(--line); }
.list li:last-child { border-bottom: 0; }
.grow { flex: 1; }
.small { font-size: 0.82rem; }
.ok { color: var(--accent); font-weight: 600; }
.empty { text-align: center; font-size: 0.92rem; }
.who { flex: 1; min-width: 0; display: flex; align-items: center; gap: 12px; background: none; border: 0; color: inherit; font: inherit; cursor: pointer; text-align: left; }
.who span { display: flex; flex-direction: column; min-width: 0; }
.who small { overflow: hidden; text-overflow: ellipsis; white-space: nowrap; font-size: 0.82rem; }
.chat { position: relative; font-size: 1.1rem; }
.chat em {
  position: absolute; top: -6px; right: -6px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px;
  background: var(--danger); color: #fff; font-size: 0.68rem; font-style: normal; font-weight: 700; line-height: 18px;
}
</style>
