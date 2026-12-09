import { reactive } from 'vue'
import { supabase, PSEUDO_RULE, EMAIL_RULE } from './supabase'
import { deviceId } from './device'

export const auth = reactive({
  ready: false,
  session: null,
  pseudo: null,
  isAdmin: false,
  profileLoaded: false,
  birthYear: null,
  ban: null, // { message, banned_at } quand le compte a été banni
  forbidden: false, // connexion ou appareil banni : accès au site interdit
  pausedUntil: null, // pause de respiration décidée par le modérateur
  ageVerified: false, // âge confirmé (parent, parrainage ou admin)
  termsVersion: null, // version des conditions acceptée
  wantSignup: false,
})

const LAST_USER = 'tc-last-user'

function applySession(session) {
  auth.session = session
  auth.pseudo = session?.user?.user_metadata?.pseudo ?? null
  if (session?.user?.id) {
    try { localStorage.setItem(LAST_USER, session.user.id) } catch { /* rien */ }
  } else {
    auth.isAdmin = false
    auth.profileLoaded = false
    auth.birthYear = null
  }
}

async function loadRole() {
  if (!auth.session) return
  // Son propre profil complet (les autres comptes n'ont accès qu'au pseudo)
  const { data: rows } = await supabase.rpc('my_profile')
  const data = rows?.[0]
  auth.isAdmin = !!data?.is_admin
  auth.birthYear = data?.birth_year ?? null
  auth.pausedUntil = data?.paused_until ?? null
  auth.ageVerified = !!data?.age_verified
  auth.termsVersion = data?.terms_version ?? null
  auth.profileLoaded = true
}

// Espace d'âge : 'minor' (moins de 18 ans) ou 'adult'
export const ageOf = (birthYear) => (birthYear == null ? null : new Date().getFullYear() - birthYear)
export const isMinor = () => auth.birthYear != null && ageOf(auth.birthYear) < 18

export async function setAge(age) {
  const n = Number(age)
  if (!Number.isInteger(n) || n < 0 || n > 120) throw new Error('Indique un âge entre 0 et 120 ans.')
  const birthYear = new Date().getFullYear() - n
  const { error } = await supabase.from('profiles').update({ birth_year: birthYear }).eq('id', auth.session.user.id)
  if (error) throw new Error("L'âge n'a pas pu être enregistré.")
  auth.birthYear = birthYear
}

// ---------- Bannissement ----------
async function fetchBan(params) {
  const { data } = await supabase.rpc('ban_notice', params)
  return data?.[0] ?? null
}

// Connexion (IP) ou appareil bannis par le modérateur ?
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
  auth.wantSignup = true
  auth.ban = null
  try { localStorage.removeItem(LAST_USER) } catch { /* rien */ }
}

export async function initAuth() {
  const { data } = await supabase.auth.getSession()
  applySession(data.session)
  await checkBan()
  auth.ready = true
  supabase.auth.onAuthStateChange((event, session) => {
    applySession(session)
    if (session) loadRole()
    if (event === 'SIGNED_IN') touchClient()
  })
  if (auth.session) { recordAppOpen(); loadRole(); touchClient() }
  // Vérifie régulièrement qu'on n'a pas été banni pendant l'utilisation
  setInterval(() => auth.session && (checkBan(), touchClient()), 120000)
  document.addEventListener('visibilitychange', () => document.visibilityState === 'visible' && auth.session && (checkBan(), touchClient()))
}

// Dernière connexion de ce compte (IP et identifiant d'appareil), utilisée seulement pour bannir
export async function touchClient() {
  try {
    const { data } = await supabase.rpc('touch_client', { p_device: deviceId() })
    // Compte utilisé sur un appareil ou une connexion bannis
    if (data === true) {
      auth.forbidden = true
      await supabase.auth.signOut({ scope: 'local' }).catch(() => {})
    }
  } catch { /* rien */ }
}
export const reloadProfile = loadRole

// Une ligne par jour d'ouverture, pour le WrappedUp du mois
export async function recordAppOpen() {
  await supabase.from('app_opens').upsert({}, { onConflict: 'user_id,day', ignoreDuplicates: true })
}

function translateError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('invalid login')) return 'Adresse mail ou mot de passe incorrect.'
  if (msg.includes('already registered') || msg.includes('already exists')) return 'Un compte existe déjà avec cette adresse mail.'
  if (msg.includes('database error saving new user')) return 'Ce pseudo est déjà pris.'
  if (msg.includes('email address') && msg.includes('invalid')) return "Cette adresse mail n'est pas acceptée. Vérifie qu'elle est correcte."
  if (msg.includes('password')) return 'Mot de passe trop faible : au moins 8 caractères, avec des lettres et des chiffres.'
  if (msg.includes('rate limit')) return 'Trop de tentatives, réessaie dans quelques minutes.'
  return error?.message || 'Une erreur est survenue.'
}

function checkEmail(email) {
  if (!EMAIL_RULE.test(email.trim())) throw new Error('Adresse mail invalide.')
}

export async function signUp(email, pseudo, password, age) {
  checkEmail(email)
  if (await checkForbidden()) return
  if (password.length < 8 || !/[A-Za-z]/.test(password) || !/\d/.test(password))
    throw new Error('Le mot de passe doit faire au moins 8 caractères, avec des lettres et des chiffres.')
  if (!PSEUDO_RULE.test(pseudo.trim()))
    throw new Error('Le pseudo doit faire 3 à 20 caractères : lettres, chiffres, point, tiret ou underscore.')

  // Vérifie que le pseudo est libre (la fonction ne révèle rien d'autre que « libre / pris »)
  const { data: free, error: rpcError } = await supabase.rpc('pseudo_available', { p: pseudo.trim() })
  if (!rpcError && free === false) throw new Error('Ce pseudo est déjà pris.')

  const n = Number(age)
  if (age === '' || age == null || !Number.isInteger(n) || n < 0 || n > 120) throw new Error('Indique ton âge (entre 0 et 120 ans).')

  const { data, error } = await supabase.auth.signUp({
    email: email.trim().toLowerCase(),
    password,
    options: { data: { pseudo: pseudo.trim(), age: n } },
  })
  if (error) throw new Error(translateError(error))
  if (!data.session)
    throw new Error('Compte créé, mais la connexion automatique a échoué. « Confirm email » doit être désactivé dans Supabase.')
  await recordAppOpen()
}

export async function signIn(email, password) {
  checkEmail(email)
  const { error } = await supabase.auth.signInWithPassword({ email: email.trim().toLowerCase(), password })
  if (error) {
    // Compte supprimé par un bannissement ? On affiche le message de l'admin
    if ((error.message || '').toLowerCase().includes('invalid login')) {
      const ban = await fetchBan({ p_email: email.trim() }).catch(() => null)
      if (ban) { auth.ban = ban; return }
    }
    throw new Error(translateError(error))
  }
  await recordAppOpen()
}

export async function signOut() {
  await supabase.auth.signOut()
}
