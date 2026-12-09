// Vérification de l'âge sans pièce d'identité : accord d'un parent par mail, ou parrainage
import { supabase } from './supabase'
import { auth } from './auth'

export async function sendParentRequest(email) {
  const { data, error } = await supabase.functions.invoke('parent-consent', { body: { parent_email: email } })
  if (error) {
    let msg = ''
    try { msg = (await error.context?.json?.())?.error ?? '' } catch { /* rien */ }
    if (msg === 'trop de demandes') throw new Error("Tu as déjà fait 3 demandes aujourd'hui. Réessaie demain.")
    if (msg) throw new Error(msg.charAt(0).toUpperCase() + msg.slice(1) + '.')
    throw new Error("L'envoi par mail n'est pas disponible pour le moment. Réessaie plus tard.")
  }
  return data
}
export async function myParentRequest() {
  const { data } = await supabase.rpc('my_parent_request')
  return data?.[0] ?? null
}
export async function myVouches() {
  const { data } = await supabase.rpc('my_vouches')
  return data?.[0] ?? { received: 0, needed: 1 }
}
export async function vouchFor(id) {
  const { data, error } = await supabase.rpc('vouch_age', { p_target: id })
  if (error) throw new Error('Le parrainage a échoué. Vérifie ta connexion.')
  return data
}
export async function friendAgeStatus(id) {
  const { data } = await supabase.rpc('friend_age_status', { p_friend: id })
  return data?.[0] ?? null
}
// Page du parent (sans compte)
export async function parentInfo(token) {
  const { data, error } = await supabase.rpc('parent_request_info', { p_token: token })
  if (error) throw new Error('Page indisponible pour le moment.')
  return data?.[0] ?? null
}
export async function parentAnswer(token, accept, birthYear) {
  const { data, error } = await supabase.rpc('parent_request_answer', { p_token: token, p_accept: accept, p_birth_year: birthYear })
  if (error) throw new Error("La réponse n'a pas pu être enregistrée.")
  return data
}
// Admin
export async function adminAgeOverview() {
  const { data } = await supabase.rpc('admin_age_overview')
  return Object.fromEntries((data ?? []).map((r) => [r.user_id, r]))
}
export async function adminSetVerified(id, on) {
  const { error } = await supabase.rpc('admin_set_verified', { p_user: id, p_verified: on })
  if (error) throw new Error('Action impossible.')
  if (id === auth.session?.user?.id) auth.ageVerified = on
}
