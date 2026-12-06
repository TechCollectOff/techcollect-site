import { reactive } from 'vue'
import { supabase, pseudoToEmail, PSEUDO_RULE } from './supabase'

export const auth = reactive({
  ready: false,
  session: null,
  pseudo: null,
})

function applySession(session) {
  auth.session = session
  auth.pseudo = session?.user?.user_metadata?.pseudo ?? null
}

export async function initAuth() {
  const { data } = await supabase.auth.getSession()
  applySession(data.session)
  auth.ready = true
  supabase.auth.onAuthStateChange((_event, session) => applySession(session))
  if (data.session) recordAppOpen()
}

// Une ligne par jour d'ouverture, pour le WrappedUp du mois
export async function recordAppOpen() {
  await supabase.from('app_opens').upsert({}, { onConflict: 'user_id,day', ignoreDuplicates: true })
}

function translateError(error) {
  const msg = (error?.message || '').toLowerCase()
  if (msg.includes('invalid login')) return 'Pseudo ou mot de passe incorrect.'
  if (msg.includes('already registered') || msg.includes('already exists')) return 'Ce pseudo est déjà pris.'
  if (msg.includes('password')) return 'Le mot de passe doit faire au moins 6 caractères.'
  if (msg.includes('rate limit')) return 'Trop de tentatives, réessaie dans quelques minutes.'
  return error?.message || 'Une erreur est survenue.'
}

function checkPseudo(pseudo) {
  if (!PSEUDO_RULE.test(pseudo.trim()))
    throw new Error('Le pseudo doit faire 3 à 20 caractères : lettres, chiffres, point, tiret ou underscore.')
}

export async function signUp(pseudo, password) {
  checkPseudo(pseudo)
  const { data, error } = await supabase.auth.signUp({
    email: pseudoToEmail(pseudo),
    password,
    options: { data: { pseudo: pseudo.trim() } },
  })
  if (error) throw new Error(translateError(error))
  if (!data.session)
    throw new Error("Compte créé, mais la connexion automatique a échoué. Vérifie que « Confirm email » est désactivé dans Supabase.")
  await recordAppOpen()
}

export async function signIn(pseudo, password) {
  checkPseudo(pseudo)
  const { error } = await supabase.auth.signInWithPassword({ email: pseudoToEmail(pseudo), password })
  if (error) throw new Error(translateError(error))
  await recordAppOpen()
}

export async function signOut() {
  await supabase.auth.signOut()
}
