// Appels à la base Backspace (toutes les données passent par des fonctions qui ne révèlent jamais l'auteur)
import { reactive } from 'vue'
import { supabase } from './supabase'

const clean = (e) => {
  const m = (e?.message || '').replace(/^.*?:\s*/, '')
  return m ? m.charAt(0).toUpperCase() + m.slice(1) + (/[.!?]$/.test(m) ? '' : '.') : 'Une erreur est survenue.'
}
async function rpc(name, args) {
  const { data, error } = await supabase.rpc(name, args)
  if (error) throw new Error(clean(error))
  return data
}

// Horloge partagée : les comptes à rebours se mettent à jour chaque seconde
export const clock = reactive({ now: Date.now() })
setInterval(() => { clock.now = Date.now() }, 1000)
export function remaining(expires) {
  const s = Math.max(0, Math.floor((new Date(expires).getTime() - clock.now) / 1000))
  const p = (n) => String(n).padStart(2, '0')
  return `${p(Math.floor(s / 3600))}:${p(Math.floor((s % 3600) / 60))}:${p(s % 60)}`
}

export const feed = (before = null) => rpc('bs_feed', { p_before: before })
export const createPost = (body) => rpc('bs_post_create', { p_body: body })
export const deletePost = (id) => rpc('bs_post_delete', { p_id: id })
export const like = (id, on) => rpc('bs_like', { p_id: id, p_on: on })
export const report = (id, cause) => rpc('bs_report', { p_id: id, p_cause: cause })
export const myPosts = () => rpc('bs_my_posts')

export const CAUSES = [
  ['harcelement', 'Harcèlement ou moquerie'], ['sexuel', 'Contenu sexuel'], ['violence', 'Violence ou menace'],
  ['haine', 'Haine ou discrimination'], ['perso', 'Informations personnelles'], ['illegal', 'Contenu illégal'],
  ['arnaque', 'Arnaque'], ['spam', 'Spam ou publicité'], ['autre', 'Autre chose'],
]
export const HASHTAG = /(^|[^\p{L}\p{N}_&/])#[\p{L}\p{N}_]/u

// Administration
export const adminReports = () => rpc('bs_admin_reports')
export const adminAuthorPosts = (author) => rpc('bs_admin_author_posts', { p_author: author })
export const adminPost = (id, action) => rpc('bs_admin_post', { p_id: id, p_action: action })
export const adminBadge = () => rpc('bs_admin_badge')
export const adminBan = (target, reason, client) => rpc(client ? 'admin_ban_client' : 'admin_ban', { target, reason })

// Accord parental (13 et 14 ans)
export async function askParent(email) {
  const { data, error } = await supabase.functions.invoke('bs-parent-consent', { body: { parent_email: email } })
  if (error) {
    let msg = "La demande n'a pas pu partir. Réessaie plus tard."
    try { msg = (await error.context.json()).error || msg } catch { /* rien */ }
    throw new Error(msg.charAt(0).toUpperCase() + msg.slice(1) + (/[.!?]$/.test(msg) ? '' : '.'))
  }
  return data
}
export async function parentInfo(token) {
  const data = await rpc('parent_request_info', { p_token: token })
  return data?.[0] ?? null
}
export const parentAnswer = (token, accept, year) => rpc('parent_request_answer', { p_token: token, p_accept: accept, p_birth_year: year })
