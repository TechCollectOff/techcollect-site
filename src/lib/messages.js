// =========================================================
// Messages privés : stockés UNIQUEMENT sur cet appareil (localStorage).
// Le serveur sert de boîte de transit : à la réception, le message est
// copié ici puis supprimé du serveur.
// =========================================================
import { reactive } from 'vue'
import { supabase } from './supabase'
import { auth } from './auth'
import { ensureKeys, encryptFor, decryptBody, resetKeys } from './e2e'

const me = () => auth.session?.user?.id
const key = (friendId) => `tc-chat:${me()}:${friendId}`
const unreadKey = () => `tc-unread:${me()}`

const safeGet = (k, fallback) => { try { return JSON.parse(localStorage.getItem(k)) ?? fallback } catch { return fallback } }
const safeSet = (k, v) => { try { localStorage.setItem(k, JSON.stringify(v)) } catch { /* stockage plein ou indisponible */ } }

export const inbox = reactive({ unread: {}, version: 0 })

export function loadConversation(friendId) {
  return safeGet(key(friendId), [])
}
function append(friendId, msg) {
  const list = loadConversation(friendId)
  if (list.some((m) => m.id === msg.id)) return
  list.push(msg)
  list.sort((a, b) => a.at.localeCompare(b.at))
  safeSet(key(friendId), list)
  inbox.version++
}

export const totalUnread = () => Object.values(inbox.unread).reduce((t, n) => t + n, 0)
export function markRead(friendId) {
  delete inbox.unread[friendId]
  safeSet(unreadKey(), inbox.unread)
}

let activeChat = null
export const setActiveChat = (friendId) => { activeChat = friendId; if (friendId) markRead(friendId) }

// Récupère les messages en attente sur le serveur, les range ici, puis les efface du serveur
export async function syncInbox() {
  if (!me()) return
  const { data } = await supabase.from('messages').select('*').eq('recipient', me()).order('created_at')
  if (!data?.length) return
  for (const m of data) await receive(m)
  await supabase.from('messages').delete().in('id', data.map((m) => m.id))
}

async function receive(m) {
  const { text, secure } = await decryptBody(m.body)
  append(m.sender, { id: m.id, from: m.sender, body: text, at: m.created_at, secure })
  if (activeChat !== m.sender) {
    inbox.unread[m.sender] = (inbox.unread[m.sender] ?? 0) + 1
    safeSet(unreadKey(), inbox.unread)
  }
}

export async function sendMessage(friendId, body) {
  const text = body.trim()
  if (!text) return
  const sealed = await encryptFor(friendId, text)
  // Pas de relecture après l'envoi : seul le destinataire a le droit de lire le message sur le serveur
  // (demander « .select() » ici faisait refuser tout l'envoi, même entre amis).
  const { error } = await supabase.from('messages').insert({ recipient: friendId, body: sealed })
  if (error) {
    const msg = error.message || ''
    if (msg.includes('trop de messages')) throw new Error('Trop de messages, patiente une minute.')
    if (/row-level security|policy/i.test(msg)) throw new Error("Le message n'a pas pu être envoyé : vous n'êtes plus amis, ou vous n'êtes pas dans le même espace d'âge.")
    throw new Error("Le message n'a pas pu être envoyé. Vérifie ta connexion.")
  }
  const id = crypto.randomUUID?.() ?? `local-${Date.now()}-${Math.random().toString(36).slice(2)}`
  append(friendId, { id, from: me(), body: text, at: new Date().toISOString(), secure: true })
}

export function clearConversation(friendId) {
  try { localStorage.removeItem(key(friendId)) } catch { /* rien */ }
  inbox.version++
}

// Écoute en direct des nouveaux messages
let channel = null
export function startInbox() {
  if (!me() || channel) return
  inbox.unread = safeGet(unreadKey(), {})
  ensureKeys().catch(() => {}).then(syncInbox)
  channel = supabase.channel('inbox-' + me())
    .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `recipient=eq.${me()}` },
      async ({ new: m }) => {
        await receive(m)
        await supabase.from('messages').delete().eq('id', m.id)
      })
    .subscribe()
}
export function stopInbox() {
  if (channel) supabase.removeChannel(channel)
  channel = null
  resetKeys()
}
