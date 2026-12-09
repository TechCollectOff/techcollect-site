// Comptes : même système que TechCollect (mail privé + pseudo + âge + mot de passe)
import { reactive } from 'vue'
import { supabase, PSEUDO_RULE, EMAIL_RULE } from './supabase'
import { deviceId } from './device'

export const TERMS_VERSION = 1

export const auth = reactive({
  ready: false,
  session: null,
  me: null,          // résultat de bs_me() : pseudo, âge, espace, admin, membre, droits…
  ban: null,         // { message, banned_at } quand le compte a été banni
  forbidden: false,  // connexion ou appareil banni
})

const LAST_USER = 'tc-last-user'

export async function loadMe() {
  if (!auth.session) { auth.me = null; return }
  const { data, error } = await supabase.rpc('bs_me')
  if (error) throw new Error("Ton compte n'a pas pu être chargé. Vérifie ta connexion.")
  auth.me = data?.[0] ?? null
}

async function fetchBan(params) {
  const { data } = await supabase.rpc('ban_notice', params)
  return data?.[0] ?? null
}

export async function checkForbidden() {
  const { data, error } = await supabase.rpc('client_banned', { p_device: deviceId() })
  if (!error && data === true) {
    auth.forbidden = true
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
  }
  return auth.forbidden
}

export async function checkBan() {
  const forbidden = await checkForbidden()
  let userId = auth.session?.user?.id
  if (!userId) { try { userId = localStorage.getItem(LAST_USER) } catch { /* rien */ } }
  if (!userId) return forbidden
  const ban = await fetchBan({ p_user: userId }).catch(() => null)
  if (ban) {
    auth.ban = ban
    await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    return true
  }
  return forbidden
}

export function leaveBanScreen() {
  auth.ban = null
  try { localStorage.removeItem(LAST_USER) } catch { /* rien */ }
}

// Dernière connexion (IP + appareil) : sert à bannir, et trace légale gardée un an
export async function touchClient() {
  try {
    const { data } = await supabase.rpc('touch_client', { p_device: deviceId() })
    if (data === true) { auth.forbidden = true; await supabase.auth.signOut({ scope: 'local' }).catch(() => {}) }
    await supabase.rpc('bs_touch')
  } catch { /* rien */ }
}

function applySession(session) {
  auth.session = session
  if (session?.user?.id) { try { localStorage.setItem(LAST_USER, session.user.id) } catch { /* rien */ } }
  else auth.me = null
}

export async function initAuth() {
  const { data } = await supabase.auth.getSession()
  applySession(data.session)
  await checkBan()
  if (auth.session) { await loadMe().catch(() => {}); touchClient() }
  auth.ready = true
  supabase.auth.onAuthStateChange((event, session) => {
    const changed = session?.user?.id !== auth.session?.user?.id
    applySession(session)
    if (session && (changed || event === 'SIGNED_IN')) { loadMe().catch(() => {}); touchClient() }
  })
  setInterval(() => auth.session && (checkBan(), touchClient()), 120000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && auth.session && (checkBan(), touchClient(), loadMe().catch(() => {})))
}

function translateError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('invalid login')) return 'Adresse mail ou mot de passe incorrect.'
  if (msg.includes('already registered') || msg.includes('already exists')) return 'Un compte existe déjà avec cette adresse mail. Connecte-toi.'
  if (msg.includes('database error saving new user')) return 'Ce pseudo est déjà pris.'
  if (msg.includes('email address') && msg.includes('invalid')) return "Cette adresse mail n'est pas acceptée. Vérifie qu'elle est correcte."
  if (msg.includes('password')) return 'Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.'
  if (msg.includes('rate limit')) return 'Trop de tentatives, réessaie dans quelques minutes.'
  return error?.message || 'Une erreur est survenue.'
}

export async function signUp(email, pseudo, password, age) {
  if (!EMAIL_RULE.test(email.trim())) throw new Error('Adresse mail invalide.')
  if (await checkForbidden()) return
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    throw new Error('Le mot de passe doit faire au moins 8 caractères, avec des lettres et des chiffres.')
  if (!PSEUDO_RULE.test(pseudo.trim()))
    throw new Error('Le pseudo doit faire 3 à 20 caractères : lettres, chiffres, point, tiret ou underscore.')
  const n = Number(age)
  if (age === '' || age == null || !Number.isInteger(n) || n < 1 || n > 120) throw new Error('Indique ton âge.')
  if (n < 13) throw new Error('Backspace est réservé aux 13 ans et plus.')
  const { data: free, error: rpcError } = await supabase.rpc('pseudo_available', { p: pseudo.trim() })
  if (!rpcError && free === false) throw new Error('Ce pseudo est déjà pris.')
  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(), password,
    options: { data: { pseudo: pseudo.trim(), age: n } },
  })
  if (error) throw new Error(translateError(error))
  if (!data.session) throw new Error('Compte créé, mais la connexion automatique a échoué. « Confirm email » doit être désactivé dans Supabase.')
  auth.session = data.session
  await supabase.rpc('bs_join', { p_terms: TERMS_VERSION })
  await loadMe()
}

export async function signIn(email, password) {
  if (!EMAIL_RULE.test(email.trim())) throw new Error('Adresse mail invalide.')
  const { data, error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) {
    if ((error.message || '').toLowerCase().includes('invalid login')) {
      const ban = await fetchBan({ p_email: email.trim() }).catch(() => null)
      if (ban) { auth.ban = ban; return }
    }
    throw new Error(translateError(error))
  }
  auth.session = data.session
  await loadMe()
}

export async function joinBackspace() {
  const { error } = await supabase.rpc('bs_join', { p_terms: TERMS_VERSION })
  if (error) throw new Error(error.message)
  await loadMe()
}

export async function setAge(age) {
  const n = Number(age)
  if (!Number.isInteger(n) || n < 1 || n > 120) throw new Error('Indique ton âge.')
  const { error } = await supabase.from('profiles').update({ birth_year: new Date().getFullYear() - n }).eq('id', auth.session.user.id)
  if (error) throw new Error("L'âge n'a pas pu être enregistré.")
  await loadMe()
}

export async function changePassword(pw) {
  if (pw.length < 8 || !/[A-Za-z]/.test(pw) || !/\d/.test(pw)) throw new Error('Au moins 8 caractères, avec des lettres et des chiffres.')
  const { error } = await supabase.auth.updateUser({ password: pw })
  if (error) throw new Error(translateError(error))
}

export async function signOut() { await supabase.auth.signOut() }

export async function deleteMyAccount() {
  const { error } = await supabase.rpc('bs_delete_me')
  if (error) throw new Error(error.message)
  await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
}
