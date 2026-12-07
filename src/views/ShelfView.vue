<script setup>
import MorphTransition from '../components/MorphTransition.vue'
// Étagère : présentations d'objets en vidéo courte, une par écran, qu'on fait défiler vers le haut.
import { ref, computed, onMounted, onUnmounted, nextTick } from 'vue'
import { useRouter } from 'vue-router'
import Avatar from '../components/Avatar.vue'
import DeviceDetail from '../components/DeviceDetail.vue'
import ReportSheet from '../components/ReportSheet.vue'
import RefreshButton from '../components/RefreshButton.vue'
import ShelfUpload from '../components/ShelfUpload.vue'
import { auth, isMinor } from '../lib/auth'
import { pseudosFor } from '../lib/social'
import { shelfFeed, signedUrl, shelfLikes, setShelfLike, deleteVideo, openVideo, viewCounts, cleanupShelf, hoursLeft } from '../lib/shelf'
import { CATEGORIES } from '../data/catalog'

const router = useRouter()
const videos = ref([])
const names = ref({})
const urls = ref({})
const posters = ref({})
const likes = ref({})
const views = ref({})
const quota = ref(false)
const failed = ref({})
const loading = ref(true)
const more = ref(true)
const error = ref('')
const muted = ref(true)
const playing = ref(null)
const uploading = ref(false)
const reporting = ref(null)
const detail = ref(null)
const menu = ref(null)
const confirmDel = ref(null)
const feed = ref(null)
const me = auth.session?.user?.id
const minor = computed(() => isMinor())

async function load(append = false) {
  try {
    const before = append && videos.value.length ? videos.value[videos.value.length - 1].created_at : null
    const batch = await shelfFeed(before)
    more.value = batch.length === 10
    videos.value = append ? [...videos.value, ...batch] : batch
    Object.assign(names.value, await pseudosFor(batch.map((v) => v.user_id)))
    Object.assign(likes.value, await shelfLikes(batch.map((v) => v.id)))
    Object.assign(views.value, await viewCounts(batch.map((v) => v.id)))
    // Seules les miniatures (~20 Ko) sont chargées d'avance ; la vidéo attend d'être à l'écran
    for (const v of batch) if (v.poster_path) signedUrl(v.poster_path).then((u) => (posters.value[v.id] = u))
  } catch (e) { error.value = e.message }
  loading.value = false
  await nextTick()
  observe()
}

// Lecture automatique de la vidéo visible, pause des autres
let io
function observe() {
  io?.disconnect()
  io = new IntersectionObserver((entries) => {
    for (const e of entries) {
      const v = e.target.querySelector('video')
      const id = e.target.dataset.id
      if (e.isIntersecting && e.intersectionRatio > 0.6) {
        playing.value = id
        if (!urls.value[id]) load1(id)
        v?.play().catch(() => {})
        if (more.value && id === videos.value[videos.value.length - 1]?.id) load(true)
      } else { v?.pause() }
    }
  }, { root: feed.value, threshold: [0, 0.6, 1] })
  feed.value?.querySelectorAll('.item').forEach((el) => io.observe(el))
}
// Télécharge la vidéo seulement quand elle est à l'écran (économise le quota mensuel)
const unavailable = ref({})
async function load1(id) {
  const v = videos.value.find((x) => x.id === id)
  if (!v || urls.value[id] === false) return
  urls.value[id] = false // en cours
  unavailable.value[id] = false
  try {
    const r = await openVideo(v.id, v.video_path)
    if (r.quota) { quota.value = true; urls.value[id] = null; return }
    if (r.gone) { videos.value = videos.value.filter((x) => x.id !== id); return }
    urls.value[id] = r.url ?? null
    if (!r.url) unavailable.value[id] = true
  } catch {
    urls.value[id] = null
    unavailable.value[id] = true
  }
  await nextTick()
  feed.value?.querySelector(`.item[data-id="${id}"] video`)?.play().catch(() => {})
}
function retry(v) {
  failed.value[v.id] = false
  unavailable.value[v.id] = false
  urls.value[v.id] = null
  load1(v.id)
}
onMounted(() => { load(); cleanupShelf() })
onUnmounted(() => io?.disconnect())

function toggle(e) {
  const v = e.currentTarget.querySelector('video')
  if (!v) return
  if (v.paused) v.play().catch(() => {})
  else v.pause()
}

async function like(v) {
  const l = likes.value[v.id] ?? { count: 0, mine: false }
  const on = !l.mine
  likes.value[v.id] = { count: l.count + (on ? 1 : -1), mine: on }
  setShelfLike(v.id, on).catch(() => (likes.value[v.id] = l))
}

async function remove(v) {
  if (confirmDel.value !== v.id) { confirmDel.value = v.id; return }
  try {
    await deleteVideo(v)
    videos.value = videos.value.filter((x) => x.id !== v.id)
  } catch (e) { error.value = e.message }
  confirmDel.value = null
  menu.value = null
}

function openDetail(v) {
  detail.value = { ...v.device_snapshot, id: null, photo_path: null, status: 'owned', created_at: v.created_at }
}
function openAuthor(v) {
  if (v.user_id === me) return router.push('/')
  router.push(`/ami/${v.user_id}`)
}
async function published(v) {
  uploading.value = false
  videos.value = [v, ...videos.value]
  names.value[v.user_id] = auth.pseudo
  likes.value[v.id] = { count: 0, mine: false }
  views.value[v.id] = 0
  urls.value[v.id] = await signedUrl(v.video_path)
  if (v.poster_path) posters.value[v.id] = await signedUrl(v.poster_path)
  await nextTick()
  observe()
  feed.value?.scrollTo({ top: 0, behavior: 'smooth' })
}
const chip = (s) => (s.category === 'other' ? `✨ ${s.model}` : `${CATEGORIES[s.category]?.icon ?? '📦'} ${s.brand ?? ''} ${s.model}`)
const ago = (iso) => {
  const s = (Date.now() - new Date(iso)) / 1000
  if (s < 3600) return `il y a ${Math.max(1, Math.round(s / 60))} min`
  if (s < 86400) return `il y a ${Math.round(s / 3600)} h`
  return `il y a ${Math.round(s / 86400)} j`
}
</script>

<template>
  <div class="shelf">
    <header class="top">
      <span class="title">🎬 Étagère</span>
      <span class="space">{{ minor ? 'Espace moins de 18 ans' : '' }}</span>
      <button class="add" aria-label="Publier une vidéo" @click="uploading = true">＋</button>
      <RefreshButton />
    </header>

    <main ref="feed" class="feed">
      <div v-if="loading" class="empty"><p>Chargement…</p></div>
      <div v-else-if="error && !videos.length" class="empty"><p>{{ error }}</p></div>
      <div v-else-if="!videos.length" class="empty">
        <span class="big">🎬</span>
        <p><b>L'Étagère est vide pour l'instant.</b></p>
        <p>Présente un objet de ta collection en vidéo (60 secondes maximum) !</p>
        <button class="btn primary" @click="uploading = true">📹 Publier la première vidéo</button>
      </div>

      <section v-for="v in videos" :key="v.id" class="item" :data-id="v.id" @click="toggle">
        <video v-if="urls[v.id]" :src="urls[v.id]" :poster="posters[v.id]" :muted="muted" loop playsinline preload="auto"
               @error="failed[v.id] = true" @loadeddata="failed[v.id] = false" />
        <img v-else-if="posters[v.id]" :src="posters[v.id]" class="poster" alt="" />
        <span v-if="urls[v.id] === false" class="spinner" aria-label="Chargement" />
        <p v-if="quota && !urls[v.id]" class="cant">⏸️ Les vidéos font une pause jusqu'au 1er du mois : le quota mensuel de TechCollect est atteint. Les miniatures restent visibles.</p>
        <div v-if="failed[v.id] || unavailable[v.id]" class="cant" @click.stop>
          <p>{{ failed[v.id] ? "Cette vidéo ne se lit pas sur ce navigateur." : "La vidéo n'a pas pu être chargée." }}</p>
          <button class="btn small" @click="retry(v)">↻ Réessayer</button>
        </div>

        <div class="side" @click.stop>
          <button class="act" :class="{ on: likes[v.id]?.mine }" aria-label="J'aime" @click="like(v)">
            <span>{{ likes[v.id]?.mine ? '❤️' : '🤍' }}</span><small>{{ likes[v.id]?.count ?? 0 }}</small>
          </button>
          <button class="act" :aria-label="muted ? 'Activer le son' : 'Couper le son'" @click="muted = !muted"><span>{{ muted ? '🔇' : '🔊' }}</span></button>
          <button v-if="minor && v.user_id !== me" class="act" aria-label="Signaler cette vidéo" @click="reporting = v"><span>🚩</span></button>
          <button v-if="v.user_id === me || auth.isAdmin" class="act" aria-label="Options" @click="menu = menu === v.id ? null : v.id"><span>⋯</span></button>
          <Transition name="tc-pop">
          <div v-if="menu === v.id" class="menu">
            <button class="btn small danger" @click="remove(v)">{{ confirmDel === v.id ? 'Confirmer la suppression' : '🗑️ Supprimer la vidéo' }}</button>
          </div>
          </Transition>
        </div>

        <div class="info" @click.stop>
          <button class="who" @click="openAuthor(v)">
            <Avatar :name="names[v.user_id]" :size="34" /><b>{{ names[v.user_id] }}</b><small>{{ ago(v.created_at) }}</small>
          </button>
          <p class="meta">👁 {{ views[v.id] ?? 0 }} vue{{ (views[v.id] ?? 0) > 1 ? 's' : '' }} · ⏳ encore {{ hoursLeft(v) }} h</p>
          <p v-if="v.caption" class="cap">{{ v.caption }}</p>
          <button v-if="v.device_snapshot" class="chip" @click="openDetail(v)">{{ chip(v.device_snapshot) }} <span>Voir la fiche ›</span></button>
        </div>
      </section>
    </main>

    <MorphTransition>
      <ShelfUpload v-if="uploading" @close="uploading = false" @published="published" />
    </MorphTransition>
    <MorphTransition>
      <DeviceDetail v-if="detail" :device="detail" @close="detail = null" />
    </MorphTransition>
    <MorphTransition>
      <ReportSheet v-if="reporting" :target-user="reporting.user_id" :target-name="names[reporting.user_id]" :video="reporting"
                   @sent="videos = videos.filter((x) => x.id !== reporting.id)" @close="reporting = null" />
    </MorphTransition>
  </div>
</template>

<style scoped>
.shelf { height: 100dvh; background: #000; color: #fff; position: relative; overflow: hidden; }
.top {
  position: absolute; top: 0; left: 0; right: 0; z-index: 5; display: flex; align-items: center; gap: 10px;
  padding: calc(env(safe-area-inset-top) + 10px) 14px 10px;
  background: linear-gradient(180deg, rgba(0, 0, 0, 0.55), transparent);
}
.title { font-weight: 800; font-size: 1.2rem; }
.space { flex: 1; font-size: 0.78rem; opacity: 0.75; }
.add { width: 38px; height: 38px; border-radius: 50%; border: 1px solid rgba(255, 255, 255, 0.4); background: rgba(255, 255, 255, 0.16); color: #fff; font-size: 1.4rem; cursor: pointer; backdrop-filter: blur(8px); }
.feed { height: 100%; overflow-y: auto; scroll-snap-type: y mandatory; overscroll-behavior: contain; scrollbar-width: none; }
.feed::-webkit-scrollbar { display: none; }
.item { position: relative; height: 100dvh; scroll-snap-align: start; scroll-snap-stop: always; display: flex; align-items: center; justify-content: center; background: #000; }
.item video, .poster { width: 100%; height: 100%; object-fit: contain; }
@media (max-width: 600px) { .item video, .poster { object-fit: cover; } }
.spinner { position: absolute; top: 50%; left: 50%; width: 44px; height: 44px; margin: -22px; border-radius: 50%; border: 4px solid rgba(255, 255, 255, 0.25); border-top-color: #fff; animation: spin 0.9s linear infinite; }
@keyframes spin { to { transform: rotate(360deg); } }
.cant p { margin: 0 0 8px; }
.cant { position: absolute; top: 40%; left: 20px; right: 20px; text-align: center; background: rgba(0, 0, 0, 0.6); padding: 12px; border-radius: 14px; font-size: 0.88rem; }
.side { position: absolute; right: 10px; bottom: calc(env(safe-area-inset-bottom) + 110px); display: flex; flex-direction: column; gap: 14px; align-items: center; z-index: 2; }
.act { background: rgba(0, 0, 0, 0.25); border: 1px solid rgba(255, 255, 255, 0.25); border-radius: 50%; width: 50px; height: 50px; display: flex; flex-direction: column; align-items: center; justify-content: center; color: #fff; cursor: pointer; backdrop-filter: blur(8px); font: inherit; }
.act span { font-size: 1.35rem; line-height: 1; }
.act small { font-size: 0.68rem; font-weight: 700; margin-top: 2px; }
.menu { position: absolute; right: 60px; bottom: 0; }
.btn.danger { background: rgba(255, 59, 48, 0.9); color: #fff; border-color: transparent; white-space: nowrap; }
.info {
  position: absolute; left: 0; right: 0; bottom: 0; z-index: 1; padding: 60px 76px calc(env(safe-area-inset-bottom) + 100px) 14px;
  background: linear-gradient(0deg, rgba(0, 0, 0, 0.65), transparent); display: flex; flex-direction: column; gap: 8px;
}
.who { display: flex; align-items: center; gap: 8px; background: none; border: 0; color: #fff; font: inherit; cursor: pointer; padding: 0; align-self: flex-start; }
.who small { opacity: 0.7; font-size: 0.75rem; }
.meta { margin: 0; font-size: 0.75rem; opacity: 0.8; }
.cap { margin: 0; font-size: 0.92rem; line-height: 1.35; text-shadow: 0 1px 2px rgba(0, 0, 0, 0.5); }
.chip {
  align-self: flex-start; display: flex; align-items: center; gap: 8px; cursor: pointer; font: inherit; font-size: 0.86rem; font-weight: 600; color: #fff;
  background: rgba(255, 255, 255, 0.18); border: 1px solid rgba(255, 255, 255, 0.4); border-radius: 99px; padding: 7px 12px; backdrop-filter: blur(10px) saturate(160%);
}
.chip span { opacity: 0.75; font-weight: 500; }
.empty { height: 100%; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 10px; text-align: center; padding: 0 30px; }
.empty p { margin: 0; }
.big { font-size: 3rem; }
</style>
