<script setup>
import { ref, onMounted, onUnmounted, computed } from 'vue'
import { inspectVideo, publishVideo, compressVideo, canCompress, checkVideo, MAX_SECONDS, MAX_BYTES, MAX_SOURCE_BYTES, TTL_HOURS } from '../lib/shelf'
import { loadAllDevices } from '../lib/devices'
import { isMinor } from '../lib/auth'
import { CATEGORIES } from '../data/catalog'

const emit = defineEmits(['close', 'published'])
const file = ref(null)
const info = ref(null)
const preview = ref('')
const posterUrl = ref('')
const previewFailed = ref(false)
const caption = ref('')
const deviceId = ref('')
const devices = ref([])
const busy = ref(false)
const error = ref('')
const step = ref('')        // texte de l'étape en cours
const progress = ref(0)
const minor = computed(() => isMinor())

onMounted(async () => {
  try { devices.value = (await loadAllDevices()).filter((d) => d.status === 'owned') } catch { /* rien */ }
})
onUnmounted(() => { preview.value && URL.revokeObjectURL(preview.value.split('#')[0]); posterUrl.value && URL.revokeObjectURL(posterUrl.value) })

async function pick(e) {
  error.value = ''
  const f = e.target.files?.[0]
  e.target.value = ''
  if (!f) return
  if (f.size > MAX_SOURCE_BYTES) { error.value = `Vidéo trop lourde (${Math.round(f.size / 1048576)} Mo). Raccourcis-la ou filme en 1080p.`; return }
  try {
    const i = await inspectVideo(f)
    if (i.duration > MAX_SECONDS + 0.5) { error.value = `Ta vidéo dure ${Math.round(i.duration)} secondes : 60 secondes maximum. Coupe-la avec l'éditeur de ton téléphone.`; return }
    if (preview.value) URL.revokeObjectURL(preview.value.split('#')[0])
    file.value = f
    info.value = i
    // « #t=0.001 » : sur iPhone, affiche la première image au lieu d'un cadre vide
    preview.value = URL.createObjectURL(f) + '#t=0.001'
    if (posterUrl.value) URL.revokeObjectURL(posterUrl.value)
    posterUrl.value = i.poster ? URL.createObjectURL(i.poster) : ''
    previewFailed.value = false
  } catch (err) { error.value = err.message }
}

const mb = (n) => (n / 1048576).toLocaleString('fr-FR', { maximumFractionDigits: 1 })
const result = ref('')

async function publish() {
  if (!file.value) return
  busy.value = true
  error.value = ''
  progress.value = 0
  // L'audio doit être créé pendant l'appui sur le bouton (exigence des navigateurs)
  let ac = null
  try { ac = new (window.AudioContext || window.webkitAudioContext)() } catch { /* pas de son */ }
  try {
    let out = file.value
    if (canCompress()) {
      step.value = 'Compression de la vidéo… garde cet écran ouvert'
      let c = null
      try { c = await compressVideo(file.value, { audioContext: ac, onProgress: (p) => (progress.value = p) }) } catch (err) {
        if (file.value.size > MAX_BYTES) throw err
      }
      if (c) {
        // Vérifie que la vidéo compressée se lit et n'est pas noire avant de l'envoyer
        step.value = 'Vérification…'
        const check = await checkVideo(c.blob, info.value.stats)
        if (check.ok && c.blob.size < file.value.size) out = c.blob
        else if (!check.ok && file.value.size > MAX_BYTES) {
          throw new Error("La compression n'a pas fonctionné sur ce navigateur et la vidéo d'origine est trop lourde. Essaie avec Chrome ou Safari à jour, ou une vidéo plus courte.")
        }
      }
      result.value = out === file.value ? `vidéo d'origine conservée (${mb(out.size)} Mo)` : `${mb(file.value.size)} Mo → ${mb(out.size)} Mo`
    }
    if (out.size > MAX_BYTES) throw new Error(`Vidéo trop lourde (${mb(out.size)} Mo) : 20 Mo maximum. Raccourcis-la.`)
    step.value = 'Envoi…'
    progress.value = 1
    const v = await publishVideo({ file: out, poster: info.value.poster, duration: info.value.duration, caption: caption.value, deviceId: deviceId.value })
    emit('published', v)
  } catch (e) { error.value = e.message } finally {
    busy.value = false
    step.value = ''
    ac?.close?.()
  }
}
const label = (d) => (d.category === 'other' ? `✨ ${d.model}` : `${CATEGORIES[d.category]?.icon ?? ''} ${d.brand} ${d.model}`)
</script>

<template>
  <div class="overlay" @click.self="!busy && emit('close')">
    <form class="sheet card" @submit.prevent="publish">
      <header><h3>🎬 Présenter un objet</h3><button type="button" class="x" aria-label="Fermer" :disabled="busy" @click="emit('close')">✕</button></header>

      <label class="pick btn" :class="{ has: file }">
        {{ file ? '🔁 Changer de vidéo' : '📹 Filmer ou choisir une vidéo' }}
        <input type="file" accept="video/mp4,video/quicktime,video/webm,video/*" hidden :disabled="busy" @change="pick" />
      </label>
      <p class="muted hint">60 secondes maximum · format vertical conseillé · visible {{ TTL_HOURS }} h, puis supprimée</p>

      <video v-if="preview && !previewFailed" :key="preview" :src="preview" :poster="posterUrl || undefined" class="prev"
             controls playsinline muted preload="metadata" @error="previewFailed = true" />
      <div v-else-if="preview" class="prev fallback">
        <img v-if="posterUrl" :src="posterUrl" alt="" />
        <span>Aperçu indisponible sur ce navigateur, la vidéo sera quand même préparée.</span>
      </div>
      <p v-if="info" class="muted hint">Durée : {{ Math.round(info.duration) }} s</p>

      <label>Description <small class="muted">(facultatif)</small>
        <textarea v-model="caption" rows="2" maxlength="300" placeholder="Raconte l'histoire de cet objet…" />
      </label>
      <label>Objet de ta collection à joindre <small class="muted">(sa fiche sera visible)</small>
        <select v-model="deviceId">
          <option value="">Aucun</option>
          <option v-for="d in devices" :key="d.id" :value="d.id">{{ label(d) }}</option>
        </select>
      </label>

      <div v-if="minor" class="safety">
        <strong>🛡️ Avant de publier</strong>
        <ul>
          <li>Ta vidéo sera vue par les membres de l'espace moins de 18 ans.</li>
          <li>Ne montre ni ton adresse, ni ton école, ni ta tenue scolaire, ni l'extérieur de chez toi.</li>
          <li>Pas obligé de montrer ton visage : filmer l'objet suffit !</li>
          <li>Ne dis pas ton nom complet ni ton numéro de téléphone.</li>
        </ul>
      </div>
      <p class="muted hint">La vidéo est allégée sur ton appareil avant l'envoi (environ 6 Mo par minute) : garde cet écran ouvert pendant la préparation.</p>

      <div v-if="busy" class="prog">
        <span>{{ step }}</span>
        <div class="bar"><i :style="{ width: Math.round(progress * 100) + '%' }" /></div>
      </div>
      <p v-if="result && !busy" class="muted hint">Vidéo allégée : {{ result }}</p>
      <p v-if="error" class="error">{{ error }}</p>
      <button class="btn primary" :disabled="busy || !file">{{ busy ? 'Préparation…' : 'Publier sur l\'Étagère' }}</button>
    </form>
  </div>
</template>

<style scoped>
.overlay { position: fixed; inset: 0; z-index: 40; background: var(--scrim); backdrop-filter: blur(6px); display: flex; align-items: flex-end; justify-content: center; padding: 12px; }
@media (min-width: 700px) { .overlay { align-items: center; } }
.sheet { background: var(--sheet-bg); width: 100%; max-width: 480px; display: flex; flex-direction: column; gap: 10px; max-height: 92dvh; overflow-y: auto; color: var(--text); }
header { display: flex; align-items: center; justify-content: space-between; }
h3 { margin: 0; }
.x { background: var(--chip); border: 1px solid var(--line); color: var(--text); width: 32px; height: 32px; border-radius: 50%; cursor: pointer; font: inherit; }
.pick { flex-direction: row; justify-content: center; color: var(--text); }
.pick.has { background: var(--bg); }
.hint { margin: 0; font-size: 0.8rem; text-align: center; }
.prev { width: 100%; max-height: 40dvh; min-height: 160px; border-radius: 16px; background: #000; object-fit: contain; display: block; }
.fallback { position: relative; display: flex; align-items: flex-end; justify-content: center; overflow: hidden; color: #fff; }
.fallback img { position: absolute; inset: 0; width: 100%; height: 100%; object-fit: contain; }
.fallback span { position: relative; margin: 8px; padding: 6px 10px; border-radius: 10px; background: rgba(0, 0, 0, 0.6); font-size: 0.8rem; text-align: center; }
textarea, select { width: 100%; }
.prog { display: flex; flex-direction: column; gap: 6px; font-size: 0.85rem; color: var(--muted); }
.bar { height: 8px; border-radius: 99px; background: var(--bg); overflow: hidden; border: 1px solid var(--line); }
.bar i { display: block; height: 100%; background: linear-gradient(90deg, var(--accent), var(--accent-2)); transition: width 0.3s; }
.safety { background: rgba(10, 132, 255, 0.08); border: 1px solid rgba(10, 132, 255, 0.3); border-radius: 14px; padding: 10px 12px; font-size: 0.85rem; line-height: 1.4; }
.safety ul { margin: 6px 0 0; padding-left: 18px; }
</style>
