// Étagère : vidéos courtes (60 s maximum) avec un objet de la collection joint
import { supabase } from './supabase'
import { auth } from './auth'

export const MAX_SECONDS = 60
export const MAX_BYTES = 20 * 1024 * 1024        // après compression (une vidéo de 60 s pèse ~6 Mo)
export const MAX_SOURCE_BYTES = 600 * 1024 * 1024 // fichier d'origine accepté avant compression
export const TTL_HOURS = 24

const me = () => auth.session?.user?.id
const urlCache = new Map()

export async function signedUrl(path) {
  if (!path) return null
  if (urlCache.has(path)) return urlCache.get(path)
  try {
    const { data } = await supabase.storage.from('videos').createSignedUrl(path, 3600)
    const url = data?.signedUrl ?? null
    if (url) { urlCache.set(path, url); setTimeout(() => urlCache.delete(path), 50 * 60 * 1000) } // lien valable 1 h
    return url
  } catch { return null }
}

// ---------- Compression dans le navigateur ----------
// La vidéo est rejouée dans une toile de 480 × 854 maximum et réenregistrée à ~800 kbit/s :
// environ 6 Mo pour 60 s au lieu de 50 à 150 Mo. En MP4 (H.264) quand le navigateur sait le faire,
// ce qui rend aussi lisibles partout les vidéos HEVC de l'iPhone. Prend autant de temps que la vidéo dure.
// Le résultat est vérifié (images non noires) : en cas de doute, on garde la vidéo d'origine si elle est assez légère.
const OUT_TYPES = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E,opus', 'video/mp4;codecs=avc1', 'video/mp4', 'video/webm;codecs=vp9,opus', 'video/webm;codecs=vp8,opus', 'video/webm']
export function canCompress() {
  return typeof MediaRecorder !== 'undefined' && !!HTMLCanvasElement.prototype.captureStream && OUT_TYPES.some((t) => MediaRecorder.isTypeSupported(t))
}

// Sur iPhone, une vidéo ou une toile hors de la page peut ne produire que des images noires :
// on les accroche à la page, minuscules et invisibles, le temps du traitement.
function attach(el) {
  Object.assign(el.style, { position: 'fixed', right: '0', bottom: '0', width: '2px', height: '2px', opacity: '0.01', pointerEvents: 'none', zIndex: '-1' })
  document.body.appendChild(el)
  return el
}
function makeVideo(src) {
  const v = document.createElement('video')
  v.setAttribute('playsinline', '')
  v.playsInline = true
  v.preload = 'auto'
  v.src = src
  return attach(v)
}

// Luminosité et contraste d'une image de la vidéo (pour repérer une vidéo toute noire)
function frameStats(v) {
  const c = document.createElement('canvas')
  c.width = 32
  c.height = 32
  const ctx = c.getContext('2d', { willReadFrequently: true })
  ctx.drawImage(v, 0, 0, 32, 32)
  const d = ctx.getImageData(0, 0, 32, 32).data
  let sum = 0, sum2 = 0
  for (let i = 0; i < d.length; i += 4) { const y = (d[i] + d[i + 1] + d[i + 2]) / 3; sum += y; sum2 += y * y }
  const n = d.length / 4
  const mean = sum / n
  return { mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)) }
}

// Vérifie qu'un fichier vidéo se lit et n'est pas noir (sauf si l'original l'était aussi)
export function checkVideo(blob, reference = null) {
  return new Promise((resolve) => {
    const url = URL.createObjectURL(blob)
    const v = makeVideo(url)
    v.muted = true
    let done = false
    const end = (ok, why) => { if (done) return; done = true; clearTimeout(t); URL.revokeObjectURL(url); v.remove(); resolve({ ok, why }) }
    const t = setTimeout(() => end(false, 'illisible'), 15000)
    v.onerror = () => end(false, 'illisible')
    v.onloadeddata = () => { v.currentTime = Math.min(1, (Number.isFinite(v.duration) ? v.duration : 2) / 2) }
    v.onseeked = () => {
      try {
        const s = frameStats(v)
        const black = s.mean < 12 && s.std < 4
        if (black && !(reference && reference.mean < 12)) return end(false, 'noire')
        end(true)
      } catch { end(true) } // lecture impossible du contenu : on ne bloque pas
    }
  })
}

export function compressVideo(file, { onProgress, audioContext } = {}) {
  return new Promise((resolve, reject) => {
    const mimeType = OUT_TYPES.find((t) => MediaRecorder.isTypeSupported(t))
    const url = URL.createObjectURL(file)
    const v = makeVideo(url)
    // Débloque la lecture pendant l'appui sur « Publier » (obligatoire sur iPhone pour une vidéo avec du son)
    const unlocked = v.play().then(() => { v.pause(); v.currentTime = 0 }).catch(() => { v.muted = true })
    let rec, raf, watchdog, canvas, done = false
    let last = -1, still = 0
    const finish = (err, out) => {
      if (done) return
      done = true
      cancelAnimationFrame(raf)
      clearInterval(watchdog)
      URL.revokeObjectURL(url)
      v.pause()
      v.remove()
      canvas?.remove()
      err ? reject(err) : resolve(out)
    }
    v.onerror = () => finish(new Error('Cette vidéo ne peut pas être lue par ton navigateur.'))
    const start = async () => {
      await unlocked
      const scale = Math.min(1, 854 / Math.max(v.videoWidth, v.videoHeight))
      const w = Math.round((v.videoWidth * scale) / 2) * 2
      const h = Math.round((v.videoHeight * scale) / 2) * 2
      canvas = attach(document.createElement('canvas'))
      canvas.width = w
      canvas.height = h
      const ctx = canvas.getContext('2d')
      ctx.fillStyle = '#000'
      ctx.fillRect(0, 0, w, h)
      const stream = canvas.captureStream(30)
      // Le son passe par l'audio du navigateur, sans sortir des haut-parleurs
      try {
        if (audioContext && !v.muted) {
          const src = audioContext.createMediaElementSource(v)
          const dest = audioContext.createMediaStreamDestination()
          src.connect(dest)
          dest.stream.getAudioTracks().forEach((t) => stream.addTrack(t))
        } else v.muted = true
      } catch { v.muted = true }
      const chunks = []
      try {
        rec = new MediaRecorder(stream, { mimeType, videoBitsPerSecond: 800_000, audioBitsPerSecond: 64_000 })
      } catch { return finish(new Error("La compression n'est pas possible sur ce navigateur.")) }
      rec.ondataavailable = (e) => e.data.size && chunks.push(e.data)
      rec.onstop = () => finish(null, { blob: new Blob(chunks, { type: mimeType.split(';')[0] }), width: w, height: h })
      const draw = () => {
        if (v.readyState >= 2) ctx.drawImage(v, 0, 0, w, h)
        onProgress?.(Math.min(1, v.currentTime / (v.duration || 1)))
        if (!v.ended && !done) raf = requestAnimationFrame(draw)
      }
      v.onended = () => { ctx.drawImage(v, 0, 0, w, h); setTimeout(() => rec.state !== 'inactive' && rec.stop(), 150) }
      // Si la lecture se bloque (écran verrouillé, appli en arrière-plan), on abandonne proprement
      watchdog = setInterval(() => {
        if (v.currentTime === last && !v.ended) still++
        else still = 0
        last = v.currentTime
        if (still >= 8) { try { rec.state !== 'inactive' && rec.stop() } catch { /* rien */ } finish(new Error("La préparation s'est arrêtée (écran verrouillé ou appli quittée ?). Réessaie en gardant l'écran allumé.")) }
      }, 1000)
      rec.start(1000)
      v.currentTime = 0
      v.play().then(draw).catch(() => finish(new Error('Impossible de lancer la vidéo pour la préparer.')))
    }
    if (v.readyState >= 1) start()
    else v.onloadedmetadata = start
  })
}

// ---------- Fil ----------
export async function shelfFeed(before = null, limit = 10) {
  let q = supabase.from('shelf_videos').select('*').order('created_at', { ascending: false }).limit(limit)
  if (before) q = q.lt('created_at', before)
  const { data, error } = await q
  if (error) throw new Error("L'Étagère n'a pas pu être chargée. As-tu lancé le script sql/009_etagere_sos.sql ?")
  return data ?? []
}

// Durée et miniature lues dans le navigateur, avant l'envoi
export function inspectVideo(file) {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(file)
    const v = makeVideo(url)
    v.muted = true
    const fail = () => { URL.revokeObjectURL(url); v.remove(); reject(new Error("Cette vidéo ne peut pas être lue par ton navigateur. Essaie un fichier MP4.")) }
    v.onerror = fail
    v.onloadedmetadata = () => {
      const duration = v.duration
      if (!Number.isFinite(duration) || duration <= 0) return fail()
      v.currentTime = Math.min(0.5, duration / 2)
    }
    v.onseeked = () => {
      const w = 360
      const h = Math.round((v.videoHeight / v.videoWidth) * w) || 640
      const c = document.createElement('canvas')
      c.width = w
      c.height = h
      c.getContext('2d').drawImage(v, 0, 0, w, h)
      let stats = null
      try { stats = frameStats(v) } catch { /* rien */ }
      const duration = v.duration
      c.toBlob((poster) => { URL.revokeObjectURL(url); v.remove(); resolve({ duration, poster, stats, width: v.videoWidth, height: v.videoHeight }) }, 'image/jpeg', 0.7)
    }
  })
}

export async function publishVideo({ file, poster, duration, caption, deviceId }) {
  if (file.size > MAX_BYTES) throw new Error('Vidéo trop lourde, même après compression : 20 Mo maximum.')
  if (duration > MAX_SECONDS + 0.5) throw new Error(`Ta vidéo dure ${Math.round(duration)} s : 60 s maximum.`)
  const stamp = Date.now()
  const ext = file.type === 'video/quicktime' ? 'mov' : file.type === 'video/webm' ? 'webm' : 'mp4'
  const videoPath = `${me()}/${stamp}.${ext}`
  const posterPath = poster ? `${me()}/${stamp}.jpg` : null
  const up = await supabase.storage.from('videos').upload(videoPath, file, { contentType: file.type || 'video/mp4', upsert: false })
  if (up.error) throw new Error("La vidéo n'a pas pu être envoyée. Vérifie ta connexion (ou l'espace de stockage).")
  if (poster) await supabase.storage.from('videos').upload(posterPath, poster, { contentType: 'image/jpeg', upsert: false }).catch(() => {})
  const { data, error } = await supabase.from('shelf_videos').insert({
    video_path: videoPath, poster_path: posterPath, caption: caption?.trim() || null,
    duration_s: Math.min(60.5, Math.round(duration * 100) / 100), device_id: deviceId || null,
  }).select().single()
  if (error) {
    await supabase.storage.from('videos').remove([videoPath, posterPath].filter(Boolean))
    if ((error.message || '').includes('trop de vidéos')) throw new Error("Tu as publié 3 vidéos aujourd'hui. Réessaie demain.")
    if ((error.message || '').includes('pleine')) throw new Error("L'Étagère est pleine pour le moment. Réessaie dans quelques heures, quand des vidéos auront expiré.")
    throw new Error("La vidéo n'a pas pu être publiée.")
  }
  cleanupShelf() // la publication a pu faire de la place : on efface les fichiers libérés
  return data
}

// Autorisation de télécharger une vidéo (compte la vue et le quota du mois), puis lien signé
export async function openVideo(id, path) {
  let data = 'ok'
  try {
    const r = await supabase.rpc('shelf_open', { p_video: id })
    // Fonction absente (script 010 pas encore lancé) ou souci passager : on tente quand même le lien
    if (!r.error) data = r.data
  } catch { /* réseau : on tente quand même */ }
  if (data === 'quota') return { quota: true }
  if (data === 'absent') return { gone: true }
  const url = await signedUrl(path)
  return url ? { url } : { error: true }
}
export async function viewCounts(ids) {
  if (!ids.length) return {}
  const { data } = await supabase.rpc('shelf_view_counts', { p_ids: ids })
  return Object.fromEntries((data ?? []).map((r) => [r.video_id, Number(r.views)]))
}

// Efface les fichiers des vidéos expirées ou supprimées (fait par les apps, pas de tâche planifiée)
let cleaning = false
export async function cleanupShelf() {
  if (cleaning) return
  cleaning = true
  try {
    const { data } = await supabase.rpc('shelf_cleanup')
    const names = (data ?? []).map((r) => (typeof r === 'string' ? r : r.shelf_cleanup)).filter(Boolean)
    for (let i = 0; i < names.length; i += 100) await supabase.storage.from('videos').remove(names.slice(i, i + 100))
  } catch { /* on réessaiera plus tard */ } finally { cleaning = false }
}
export const hoursLeft = (v) => Math.max(0, Math.ceil((new Date(v.expires_at) - Date.now()) / 3600000))

export async function deleteVideo(v) {
  await supabase.storage.from('videos').remove([v.video_path, v.poster_path].filter(Boolean))
  const { error } = await supabase.from('shelf_videos').delete().eq('id', v.id)
  if (error) throw new Error("La vidéo n'a pas pu être supprimée.")
}

export async function shelfLikes(ids) {
  if (!ids.length) return {}
  const { data } = await supabase.from('shelf_likes').select('video_id, user_id').in('video_id', ids)
  const out = Object.fromEntries(ids.map((id) => [id, { count: 0, mine: false }]))
  for (const l of data ?? []) { out[l.video_id].count++; if (l.user_id === me()) out[l.video_id].mine = true }
  return out
}
export async function setShelfLike(id, on) {
  if (on) await supabase.from('shelf_likes').insert({ video_id: id })
  else await supabase.from('shelf_likes').delete().eq('video_id', id).eq('user_id', me())
}
