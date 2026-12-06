// Outils de modération : utilisables uniquement par un compte administrateur
// (la base refuse ces actions à tous les autres comptes).
import { supabase } from './supabase'

export async function listUsers() {
  const { data, error } = await supabase.rpc('admin_users')
  if (error) throw new Error('Accès refusé ou script sql/005_admin.sql non lancé.')
  return data ?? []
}

export async function listBans() {
  const { data } = await supabase.from('bans').select('*').order('banned_at', { ascending: false }).limit(50)
  return data ?? []
}

async function removePhotos(paths) {
  const list = paths.filter(Boolean)
  for (let i = 0; i < list.length; i += 100) await supabase.storage.from('photos').remove(list.slice(i, i + 100))
}

// Supprime un post (l'appareil et sa photo)
export async function deletePost(device) {
  await removePhotos([device.photo_path])
  const { error } = await supabase.from('devices').delete().eq('id', device.id)
  if (error) throw new Error("Le post n'a pas pu être supprimé.")
}

// Bannit : photos effacées, puis compte et toutes ses données supprimés côté base
export async function banUser(userId, message) {
  const { data: paths } = await supabase.rpc('admin_photo_paths', { target: userId })
  await removePhotos(paths ?? [])
  const { error } = await supabase.rpc('admin_ban', { target: userId, reason: message })
  if (error) throw new Error(error.message)
}
