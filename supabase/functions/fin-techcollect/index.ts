// =========================================================
// TechCollect : Edge Function « fin-techcollect »
// Le 10 décembre 2026 à 00:00 (heure de Paris), vide la Brocante et l'Étagère
// pour laisser la place à Backspace. Lancée automatiquement par pg_cron (sql/013_fin_techcollect.sql).
//
// - Ne fait RIEN avant l'heure prévue (réponse 403) : impossible de la déclencher en avance.
// - Peut être relancée sans risque : elle termine simplement ce qui reste.
// - À déployer avec « Verify JWT » DÉSACTIVÉ (la sécurité repose sur la date).
// SUPABASE_URL et SUPABASE_SERVICE_ROLE_KEY sont fournis automatiquement par Supabase.
// =========================================================
import { createClient } from 'npm:@supabase/supabase-js@2'

const CLOSE_AT = Date.parse('2026-12-10T00:00:00+01:00')
const json = (status: number, body: unknown) =>
  new Response(JSON.stringify(body, null, 2), { status, headers: { 'Content-Type': 'application/json; charset=utf-8' } })

Deno.serve(async () => {
  if (Date.now() < CLOSE_AT) return json(403, { error: 'trop tôt : TechCollect ferme le 10 décembre 2026 à 00:00 (heure de Paris)' })

  const db = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!)
  const report = { brocante_posts: 0, brocante_photos: 0, etagere_videos: 0, etagere_fichiers: 0, erreurs: [] as string[] }

  // ---------- 1. Brocante : tous les posts (objets en visibilité « brocante ») et leurs photos ----------
  for (;;) {
    const { data, error } = await db.from('devices').select('id, photo_path').eq('visibility', 'brocante').limit(200)
    if (error) { report.erreurs.push('brocante : ' + error.message); break }
    if (!data?.length) break
    const photos = data.map((d) => d.photo_path).filter(Boolean) as string[]
    if (photos.length) {
      const { error: se } = await db.storage.from('photos').remove(photos)
      if (se) report.erreurs.push('photos : ' + se.message)
      else report.brocante_photos += photos.length
    }
    const { error: de } = await db.from('devices').delete().in('id', data.map((d) => d.id))
    if (de) { report.erreurs.push('suppression brocante : ' + de.message); break }
    report.brocante_posts += data.length
  }

  // ---------- 2. Étagère : toutes les vidéos (lignes puis fichiers du bucket « videos ») ----------
  for (;;) {
    const { data, error } = await db.from('shelf_videos').select('id').limit(500)
    if (error) { report.erreurs.push('étagère : ' + error.message); break }
    if (!data?.length) break
    const { error: de } = await db.from('shelf_videos').delete().in('id', data.map((v) => v.id))
    if (de) { report.erreurs.push('suppression étagère : ' + de.message); break }
    report.etagere_videos += data.length
  }
  // Fichiers : un dossier par compte dans le bucket « videos »
  const { data: folders, error: fe } = await db.storage.from('videos').list('', { limit: 1000 })
  if (fe) report.erreurs.push('liste des vidéos : ' + fe.message)
  for (const f of folders ?? []) {
    for (;;) {
      const { data: files } = await db.storage.from('videos').list(f.name, { limit: 1000 })
      const paths = (files ?? []).filter((x) => x.id).map((x) => `${f.name}/${x.name}`)
      if (!paths.length) break
      const { error: re } = await db.storage.from('videos').remove(paths)
      if (re) { report.erreurs.push('fichiers vidéo : ' + re.message); break }
      report.etagere_fichiers += paths.length
    }
  }

  // Trace dans les réglages (visible par l'admin dans la base)
  await db.from('app_settings').upsert({ key: 'techcollect_fin', value: { le: new Date().toISOString(), ...report } })
  return json(200, report)
})
