// SOS au modérateur, messages d'aide prédéfinis, pause et bannissement par IP / appareil
import { reactive } from 'vue'
import { supabase } from './supabase'
import { auth } from './auth'

// ---------- Côté enfant ----------
export async function sendSos(targetUser, transcript) {
  const { error } = await supabase.from('sos_alerts').insert({ target_user: targetUser, transcript: transcript.slice(0, 100000) })
  if (error) {
    if ((error.message || '').includes('trop d')) throw new Error("Tu as déjà envoyé plusieurs SOS aujourd'hui. Si tu es en danger, appelle tout de suite le 17 ou le 119.")
    throw new Error("Le SOS n'a pas pu partir. Vérifie ta connexion. Si tu es en danger, appelle le 17 ou le 119.")
  }
}

// Messages du modérateur reçus (textes prédéfinis, écrits dans l'app)
export const notices = reactive({ list: [] })
export async function loadNotices() {
  if (!auth.session) { notices.list = []; return }
  const { data } = await supabase.from('mod_notices').select('*').eq('recipient', auth.session.user.id)
    .or('read_at.is.null,and(template.eq.soutien,answer.is.null)').order('created_at', { ascending: true })
  notices.list = data ?? []
}
export async function markNoticeRead(n) {
  await supabase.from('mod_notices').update({ read_at: new Date().toISOString() }).eq('id', n.id)
  notices.list = notices.list.filter((x) => x.id !== n.id)
}
export async function answerNotice(n, answer) {
  const now = new Date().toISOString()
  await supabase.from('mod_notices').update({ answer, answered_at: now, read_at: now }).eq('id', n.id)
  notices.list = notices.list.filter((x) => x.id !== n.id)
}

// ---------- Côté modérateur ----------
export async function listSos(status = 'open') {
  const { data, error } = await supabase.from('sos_alerts').select('*').eq('status', status).order('created_at', { ascending: false }).limit(50)
  if (error) throw new Error('SOS indisponibles : as-tu lancé le script sql/009_etagere_sos.sql ?')
  return data ?? []
}
export async function openSosCount() {
  const { data } = await supabase.rpc('admin_open_sos')
  return Number(data ?? 0)
}
export async function logSos(alert, action, status = alert.status) {
  const actions = [...(alert.actions ?? []), `${new Date().toLocaleString('fr-FR')} : ${action}`]
  const { error } = await supabase.from('sos_alerts').update({ actions, status }).eq('id', alert.id)
  if (error) throw new Error("L'alerte n'a pas pu être mise à jour.")
  alert.actions = actions
  alert.status = status
}
export async function noticesForSos(sosIds) {
  if (!sosIds.length) return []
  const { data } = await supabase.from('mod_notices').select('*').in('sos_id', sosIds)
  return data ?? []
}
export async function sendSupport(recipient, sosId) {
  const { error } = await supabase.from('mod_notices').insert({ recipient, template: 'soutien', sos_id: sosId })
  if (error) throw new Error("Le message n'a pas pu être envoyé.")
}
export async function pauseAccount(target, minutes = 30) {
  const { error } = await supabase.rpc('admin_pause', { target, minutes })
  if (error) throw new Error('La pause n\'a pas pu être activée.')
}
export async function banClient(target, reason) {
  const { data, error } = await supabase.rpc('admin_ban_client', { target, reason })
  if (error) throw new Error(error.message)
  return typeof data === 'string' ? data : 'Compte supprimé'
}
export async function listBannedClients() {
  const { data } = await supabase.rpc('admin_banned_clients')
  return data ?? []
}
export async function unbanClient(id) {
  const { error } = await supabase.rpc('admin_unban_client', { p_id: id })
  if (error) throw new Error('Le déblocage a échoué.')
}
