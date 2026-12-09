// =========================================================
// Téléchargement de toutes ses données TechCollect dans un fichier ZIP
// Tout se fait dans le navigateur : rien ne passe par un autre serveur.
// =========================================================
import { zip, strToU8 } from 'fflate'
import { supabase } from './supabase'
import { auth } from './auth'

const json = (v) => strToU8(JSON.stringify(v, null, 2))

async function fileBytes(bucket, path) {
  try {
    const { data, error } = await supabase.storage.from(bucket).download(path)
    if (error || !data) return null
    return new Uint8Array(await data.arrayBuffer())
  } catch { return null }
}

// Messages privés : ils ne sont gardés que sur cet appareil
function localConversations(me) {
  const out = {}
  try {
    const prefix = `tc-chat:${me}:`
    for (let i = 0; i < localStorage.length; i++) {
      const k = localStorage.key(i)
      if (k?.startsWith(prefix)) out[k.slice(prefix.length)] = JSON.parse(localStorage.getItem(k) || '[]')
    }
  } catch { /* rien */ }
  return out
}

const readme = (pseudo, date) => `Données TechCollect de ${pseudo}
Téléchargées le ${date}

Contenu :
- profil.json : ton compte (pseudo, mail, âge, dates)
- collection.json : tous tes appareils et objets, avec leur historique (réparations, ventes, batterie…)
- photos/ : les photos de tes appareils (le nom du fichier est l'identifiant de l'appareil)
- amis.json : ton Cercle (amis et demandes)
- messages.json : tes conversations gardées sur CET appareil (les messages étaient stockés uniquement sur l'appareil qui les a reçus)
- etagere.json et etagere/ : tes vidéos de l'Étagère encore en ligne

Merci d'avoir fait partie de TechCollect.
Ton compte est conservé : il te servira à te connecter à Backspace.
`

// onStep(texte, progression 0..1)
export async function exportMyData(onStep = () => {}) {
  const me = auth.session?.user?.id
  if (!me) throw new Error('Connecte-toi pour télécharger tes données.')
  const files = {}

  onStep('Ton profil…', 0.05)
  const { data: prof } = await supabase.rpc('my_profile')
  const p = prof?.[0] ?? {}
  const pseudo = p.pseudo || auth.pseudo || 'moi'
  files['profil.json'] = json({
    pseudo, mail: auth.session.user.email, annee_de_naissance: p.birth_year ?? null,
    admin: !!p.is_admin, age_verifie: !!p.age_verified, inscrit_le: auth.session.user.created_at,
  })

  onStep('Ta collection…', 0.15)
  const { data: devices, error } = await supabase.from('devices').select('*').eq('user_id', me).order('created_at')
  if (error) throw new Error("Ta collection n'a pas pu être lue. Vérifie ta connexion et réessaie.")
  const { data: events } = await supabase.from('device_events').select('*').eq('user_id', me).order('created_at')
  const byDevice = {}
  for (const e of events ?? []) (byDevice[e.device_id] ??= []).push(e)
  files['collection.json'] = json((devices ?? []).map((d) => ({ ...d, historique: byDevice[d.id] ?? [] })))

  const withPhoto = (devices ?? []).filter((d) => d.photo_path)
  for (let i = 0; i < withPhoto.length; i++) {
    const d = withPhoto[i]
    onStep(`Photos (${i + 1} / ${withPhoto.length})…`, 0.2 + 0.5 * (i / Math.max(1, withPhoto.length)))
    const bytes = await fileBytes('photos', d.photo_path)
    if (bytes) files[`photos/${d.id}.jpg`] = [bytes, { level: 0 }]
  }

  onStep('Ton Cercle…', 0.72)
  const { data: rel } = await supabase.from('friendships').select('*').or(`requester.eq.${me},addressee.eq.${me}`)
  const others = (rel ?? []).map((r) => (r.requester === me ? r.addressee : r.requester))
  const { data: names } = others.length ? await supabase.from('profiles').select('id, pseudo').in('id', others) : { data: [] }
  const nameOf = Object.fromEntries((names ?? []).map((n) => [n.id, n.pseudo]))
  files['amis.json'] = json((rel ?? []).map((r) => {
    const other = r.requester === me ? r.addressee : r.requester
    return { pseudo: nameOf[other] ?? 'inconnu', statut: r.status === 'accepted' ? 'ami' : 'demande en attente', depuis: r.created_at }
  }))

  onStep('Tes messages…', 0.78)
  const convs = localConversations(me)
  const extra = Object.keys(convs).filter((id) => !nameOf[id])
  if (extra.length) {
    const { data: n2 } = await supabase.from('profiles').select('id, pseudo').in('id', extra)
    for (const n of n2 ?? []) nameOf[n.id] = n.pseudo
  }
  files['messages.json'] = json(Object.entries(convs).map(([id, list]) => ({
    avec: nameOf[id] ?? 'inconnu',
    messages: list.map((m) => ({ de: m.from === me ? pseudo : (nameOf[id] ?? 'inconnu'), texte: m.body, le: m.at })),
  })))

  onStep("Tes vidéos de l'Étagère…", 0.84)
  const { data: vids } = await supabase.from('shelf_videos').select('id, video_path, caption, duration_s, created_at, device_snapshot').eq('user_id', me)
  files['etagere.json'] = json(vids ?? [])
  for (const v of vids ?? []) {
    const bytes = await fileBytes('videos', v.video_path)
    if (bytes) files[`etagere/${v.id}.${v.video_path.split('.').pop() || 'mp4'}`] = [bytes, { level: 0 }]
  }

  const date = new Date().toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' })
  files['LISEZMOI.txt'] = strToU8(readme(pseudo, date))

  onStep('Création du fichier…', 0.95)
  const data = await new Promise((resolve, reject) => zip(files, { level: 6 }, (err, out) => (err ? reject(err) : resolve(out))))
  const blob = new Blob([data], { type: 'application/zip' })
  const url = URL.createObjectURL(blob)
  const a = document.createElement('a')
  a.href = url
  a.download = `TechCollect-${pseudo.replace(/[^a-z0-9_.-]/gi, '')}-donnees.zip`
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60000)
  onStep('Téléchargement lancé ✓', 1)
  return { devices: devices?.length ?? 0, photos: withPhoto.length }
}
