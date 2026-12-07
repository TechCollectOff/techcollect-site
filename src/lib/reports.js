// Signalements : réservés à l'espace moins de 18 ans (la base refuse les autres comptes).
import { supabase } from './supabase'

export const REASONS = [
  { value: 'violence', icon: '😨', label: 'Violence, sang ou images qui font peur' },
  { value: 'sexuel', icon: '🔞', label: 'Nudité ou contenu sexuel' },
  { value: 'harcelement', icon: '😠', label: 'Moqueries, insultes ou harcèlement' },
  { value: 'infos_perso', icon: '📍', label: "Demande d'infos perso, de photos ou de rencontre" },
  { value: 'danger', icon: '⚠️', label: 'Défis dangereux, alcool, drogue ou se faire du mal' },
  { value: 'haine', icon: '🚫', label: 'Propos racistes ou haineux' },
  { value: 'arnaque', icon: '💸', label: 'Arnaque ou vente bizarre' },
  { value: 'adulte', icon: '🧔', label: "Je pense que c'est un adulte" },
  { value: 'autre', icon: '😟', label: 'Autre chose qui me met mal à l’aise' },
]
export const reasonLabel = (v) => REASONS.find((r) => r.value === v) ?? { icon: '🚩', label: v }

export async function sendReport({ targetUser, deviceId = null, videoId = null, reason, details = '', quoted = '' }) {
  const { error } = await supabase.from('reports').insert({
    target_user: targetUser,
    device_id: deviceId,
    video_id: videoId,
    reason,
    details: details.trim().slice(0, 1000) || null,
    quoted: quoted.slice(0, 4000) || null,
  })
  if (error) {
    if (error.code === '23505') return // déjà signalé : rien à refaire
    if ((error.message || '').includes('trop de signalements')) throw new Error("Tu as envoyé beaucoup de signalements aujourd'hui. Réessaie demain, ou parles-en à un adulte.")
    throw new Error("Le signalement n'a pas pu être envoyé. Vérifie ta connexion.")
  }
}

// ---------- Administration ----------
export async function listReports(status = 'open') {
  const { data, error } = await supabase.from('reports').select('*').eq('status', status).order('created_at', { ascending: false }).limit(100)
  if (error) throw new Error('Signalements indisponibles : as-tu lancé le script sql/008_signalements.sql ?')
  return data ?? []
}
export async function openReportsCount() {
  const { data } = await supabase.rpc('admin_open_reports')
  return Number(data ?? 0)
}
export async function closeReports(ids) {
  const { error } = await supabase.from('reports').update({ status: 'done' }).in('id', ids)
  if (error) throw new Error("Le signalement n'a pas pu être classé.")
}
