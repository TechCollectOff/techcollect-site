import { reactive } from 'vue'
import { supabase } from './supabase'
import { auth } from './auth'

const me = () => auth.session?.user?.id

// ---------- Profils ----------
const pseudoCache = new Map()
export async function pseudosFor(ids) {
  const missing = [...new Set(ids)].filter((id) => id && !pseudoCache.has(id))
  if (missing.length) {
    const { data } = await supabase.from('profiles').select('id, pseudo').in('id', missing)
    for (const p of data ?? []) pseudoCache.set(p.id, p.pseudo)
  }
  return Object.fromEntries(ids.map((id) => [id, pseudoCache.get(id) ?? 'collectionneur']))
}

export async function searchUsers(q) {
  const term = q.trim()
  if (term.length < 2) return []
  const { data } = await supabase.from('profiles').select('id, pseudo').ilike('pseudo', `%${term.replace(/[%_]/g, '')}%`).limit(20)
  return (data ?? []).filter((p) => p.id !== me())
}

// ---------- Amitiés ----------
export const social = reactive({ relations: [], loaded: false })

export async function loadRelations() {
  const { data } = await supabase.from('friendships').select('*')
  const rows = data ?? []
  const names = await pseudosFor(rows.map((r) => (r.requester === me() ? r.addressee : r.requester)))
  social.relations = rows.map((r) => {
    const other = r.requester === me() ? r.addressee : r.requester
    return { ...r, other, pseudo: names[other], incoming: r.addressee === me() }
  })
  social.loaded = true
  return social.relations
}

export const relationWith = (userId) => social.relations.find((r) => r.other === userId)
export const friendStatus = (userId) => {
  const r = relationWith(userId)
  if (!r) return 'none'
  if (r.status === 'accepted') return 'friend'
  return r.incoming ? 'incoming' : 'outgoing'
}

export async function sendRequest(userId) {
  const { error } = await supabase.from('friendships').insert({ addressee: userId })
  if (error && !error.message.includes('duplicate')) throw new Error("La demande n'a pas pu être envoyée.")
  await loadRelations()
}
export async function acceptRequest(rel) {
  const { error } = await supabase.from('friendships').update({ status: 'accepted' }).eq('id', rel.id)
  if (error) throw new Error("La demande n'a pas pu être acceptée.")
  await loadRelations()
}
export async function removeRelation(rel) {
  await supabase.from('friendships').delete().eq('id', rel.id)
  await loadRelations()
}

// ---------- Appareils des autres ----------
export async function devicesOf(userId) {
  const { data } = await supabase.from('devices').select('*').eq('user_id', userId).eq('status', 'owned').order('created_at', { ascending: false })
  return data ?? []
}

export async function brocanteFeed(before = null, limit = 20) {
  let q = supabase.from('devices').select('*').eq('visibility', 'brocante').eq('status', 'owned')
    .order('created_at', { ascending: false }).limit(limit)
  if (before) q = q.lt('created_at', before)
  const { data, error } = await q
  if (error) throw error
  return data ?? []
}

// ---------- Likes ----------
export async function likesFor(deviceIds) {
  if (!deviceIds.length) return {}
  const { data } = await supabase.from('likes').select('device_id, user_id').in('device_id', deviceIds)
  const out = Object.fromEntries(deviceIds.map((id) => [id, { count: 0, mine: false }]))
  for (const l of data ?? []) {
    out[l.device_id].count++
    if (l.user_id === me()) out[l.device_id].mine = true
  }
  return out
}
export async function setLike(deviceId, on) {
  if (on) await supabase.from('likes').insert({ device_id: deviceId })
  else await supabase.from('likes').delete().eq('device_id', deviceId).eq('user_id', me())
}
