// =========================================================
// Chiffrement de bout en bout des messages (Web Crypto, intégré au navigateur)
// - Chaque utilisateur a une paire de clés ECDH P-256 créée sur son appareil.
// - La clé privée reste dans le navigateur ; seule la clé publique est publiée.
// - Pour chaque message : clé partagée ECDH -> AES-GCM 256 bits, IV aléatoire.
// =========================================================
import { supabase } from './supabase'
import { auth } from './auth'

const me = () => auth.session?.user?.id
const storeKey = () => `tc-keys:${me()}`
const ECDH = { name: 'ECDH', namedCurve: 'P-256' }

const b64 = (buf) => btoa(String.fromCharCode(...new Uint8Array(buf)))
const unb64 = (s) => Uint8Array.from(atob(s), (c) => c.charCodeAt(0))

let myKeys = null // { privateKey: CryptoKey, publicJwk }

export async function ensureKeys() {
  if (!me()) throw new Error('non connecté')
  if (myKeys) return myKeys
  let stored = null
  try { stored = JSON.parse(localStorage.getItem(storeKey())) } catch { /* rien */ }
  if (!stored) {
    const pair = await crypto.subtle.generateKey(ECDH, true, ['deriveKey'])
    stored = {
      priv: await crypto.subtle.exportKey('jwk', pair.privateKey),
      pub: await crypto.subtle.exportKey('jwk', pair.publicKey),
    }
    try { localStorage.setItem(storeKey(), JSON.stringify(stored)) } catch { /* rien */ }
  }
  myKeys = {
    privateKey: await crypto.subtle.importKey('jwk', stored.priv, ECDH, false, ['deriveKey']),
    publicJwk: stored.pub,
  }
  // Publie la clé publique si le serveur a une autre version
  const { data } = await supabase.from('profiles').select('public_key').eq('id', me()).single()
  if (!data?.public_key || data.public_key.x !== stored.pub.x) {
    await supabase.from('profiles').update({ public_key: { kty: stored.pub.kty, crv: stored.pub.crv, x: stored.pub.x, y: stored.pub.y } }).eq('id', me())
  }
  return myKeys
}

export function resetKeys() { myKeys = null }

async function sharedKey(theirJwk) {
  const { privateKey } = await ensureKeys()
  const pub = await crypto.subtle.importKey('jwk', { ...theirJwk, ext: true }, ECDH, false, [])
  return crypto.subtle.deriveKey({ name: 'ECDH', public: pub }, privateKey, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt'])
}

export async function publicKeyOf(userId) {
  const { data } = await supabase.from('profiles').select('public_key').eq('id', userId).single()
  return data?.public_key ?? null
}

export async function encryptFor(userId, text) {
  const theirs = await publicKeyOf(userId)
  if (!theirs) throw new Error("Ton ami doit d'abord ouvrir la dernière version de TechCollect pour activer le chiffrement.")
  const { publicJwk } = await ensureKeys()
  const key = await sharedKey(theirs)
  const iv = crypto.getRandomValues(new Uint8Array(12))
  const ct = await crypto.subtle.encrypt({ name: 'AES-GCM', iv }, key, new TextEncoder().encode(text))
  // La clé publique de l'expéditeur voyage avec le message pour pouvoir le déchiffrer même s'il change de clé ensuite
  return JSON.stringify({ v: 1, iv: b64(iv), ct: b64(ct), spk: { kty: publicJwk.kty, crv: publicJwk.crv, x: publicJwk.x, y: publicJwk.y } })
}

export async function decryptBody(body) {
  let payload
  try { payload = JSON.parse(body) } catch { return { text: body, secure: false } }
  if (payload?.v !== 1) return { text: body, secure: false }
  try {
    const key = await sharedKey(payload.spk)
    const pt = await crypto.subtle.decrypt({ name: 'AES-GCM', iv: unb64(payload.iv) }, key, unb64(payload.ct))
    return { text: new TextDecoder().decode(pt), secure: true }
  } catch {
    return { text: '🔒 Message illisible : il a été chiffré pour une ancienne clé de cet appareil.', secure: false, broken: true }
  }
}
