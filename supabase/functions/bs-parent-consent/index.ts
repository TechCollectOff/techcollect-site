// =========================================================
// Backspace : Edge Function « bs-parent-consent »
// Envoie au parent un lien unique (valable 7 jours) pour autoriser un enfant de 13 ou 14 ans à utiliser Backspace.
// Seul le haché du lien est gardé dans la base ; le lien lui-même n'existe que dans le mail.
//
// Secrets à créer dans Supabase (Edge Functions > Secrets) :
//   BREVO_API_KEY  clé API Brevo (offre gratuite : 300 mails par jour)
//   SENDER_EMAIL   adresse d'expéditeur validée dans Brevo
//   SITE_URL       https://techcollectoff.github.io/techcollect-site/
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
// =========================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

const SITE = Deno.env.get('SITE_URL') ?? 'https://techcollectoff.github.io/techcollect-site/'
const ORIGIN = new URL(SITE).origin
const cors = {
  'Access-Control-Allow-Origin': ORIGIN,
  'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
}
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body), { status, headers: { ...cors, 'Content-Type': 'application/json' } })

async function sha256(text: string) {
  const buf = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(text))
  return Array.from(new Uint8Array(buf), (b) => b.toString(16).padStart(2, '0')).join('')
}
const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!))

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors })
  if (req.method !== 'POST') return json(405, { error: 'méthode non autorisée' })

  const admin = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  // Qui demande ? (jeton de connexion de l'enfant)
  const jwt = (req.headers.get('Authorization') ?? '').replace(/^Bearer /, '')
  const { data: u, error: ue } = await admin.auth.getUser(jwt)
  if (ue || !u?.user) return json(401, { error: 'non connecté' })

  let email = ''
  try { email = String((await req.json()).parent_email ?? '').trim().toLowerCase() } catch { /* corps invalide */ }
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email) || email.length > 254) return json(400, { error: 'adresse mail invalide' })
  if (email === (u.user.email ?? '').toLowerCase()) return json(400, { error: "c'est ta propre adresse : il faut celle d'un parent" })

  // Lien unique : 32 octets aléatoires ; la base ne garde que son empreinte
  const token = Array.from(crypto.getRandomValues(new Uint8Array(32)), (b) => b.toString(16).padStart(2, '0')).join('')
  const { data: status, error } = await admin.rpc('bs_parent_request_create', { p_user: u.user.id, p_email: email, p_token_hash: await sha256(token) })
  if (error) return json(500, { error: 'enregistrement impossible' })
  if (status !== 'ok') return json(400, { error: status })

  const { data: prof } = await admin.from('profiles').select('pseudo').eq('id', u.user.id).single()
  const pseudo = esc(prof?.pseudo ?? 'votre enfant')
  const link = `${SITE.replace(/\/?$/, '/')}#/parent/${token}`
  const html = `<!doctype html><html><body style="font-family:-apple-system,Segoe UI,Roboto,sans-serif;color:#1d1d1f;max-width:560px;margin:auto;padding:24px">
  <h1 style="font-size:24px">${pseudo} souhaite utiliser Backspace</h1>
  <p>Bonjour,</p>
  <p>Le compte <b>${pseudo}</b> vient d'indiquer votre adresse sur <b>Backspace</b>, un réseau social anonyme : on y publie de courts textes, sans photo de profil, sans abonnés et sans messages privés. Chaque post disparaît au bout de 24 heures.</p>
  <p>Avant 15 ans, l'accord d'un parent ou d'un responsable légal est nécessaire pour publier et réagir. Les moins de 18 ans ont un espace entièrement séparé des adultes, et chaque post peut être signalé au modérateur.</p>
  <p style="margin:28px 0"><a href="${link}" style="background:#00a862;color:#fff;text-decoration:none;padding:12px 22px;border-radius:999px;font-weight:600">Voir et répondre</a></p>
  <p style="color:#6e6e73;font-size:13px">Ce lien est valable 7 jours et ne sert qu'une fois. Vous pouvez aussi refuser. Si vous ne connaissez pas ce compte, ignorez simplement ce mail : rien ne sera autorisé.</p>
  </body></html>`

  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': Deno.env.get('BREVO_API_KEY') ?? '', 'Content-Type': 'application/json', accept: 'application/json' },
    body: JSON.stringify({
      sender: { name: 'Backspace', email: Deno.env.get('SENDER_EMAIL') },
      to: [{ email }],
      subject: `Backspace : ${prof?.pseudo ?? 'votre enfant'} vous demande votre accord`,
      htmlContent: html,
    }),
  })
  if (!r.ok) return json(502, { error: "le mail n'a pas pu partir" })
  return json(200, { ok: true })
})
