import { supabase } from './supabase'
import { auth } from './auth'

// ---------- Photos ----------
// Réduit la photo (1600 px max, JPEG) avant l'envoi : plus rapide sur mobile et moins de stockage
export async function compressImage(file, maxSize = 1600, quality = 0.82) {
  const bitmap = await createImageBitmap(file).catch(() => null)
  if (!bitmap) return file // format non lisible par le navigateur : envoi tel quel
  const scale = Math.min(1, maxSize / Math.max(bitmap.width, bitmap.height))
  const canvas = document.createElement('canvas')
  canvas.width = Math.round(bitmap.width * scale)
  canvas.height = Math.round(bitmap.height * scale)
  canvas.getContext('2d').drawImage(bitmap, 0, 0, canvas.width, canvas.height)
  return new Promise((resolve) => canvas.toBlob((b) => resolve(b || file), 'image/jpeg', quality))
}

export async function uploadPhoto(file) {
  const userId = auth.session.user.id
  const blob = await compressImage(file)
  const path = `${userId}/${crypto.randomUUID()}.jpg`
  const { error } = await supabase.storage.from('photos').upload(path, blob, { contentType: 'image/jpeg' })
  if (error) throw new Error("L'envoi de la photo a échoué : " + error.message)
  return path
}

// Les photos sont privées : on génère des liens temporaires (1 h)
const urlCache = new Map()
export async function photoUrl(path) {
  if (!path) return null
  if (urlCache.has(path)) return urlCache.get(path)
  const { data } = await supabase.storage.from('photos').createSignedUrl(path, 3600)
  const url = data?.signedUrl ?? null
  if (url) urlCache.set(path, url)
  return url
}

// ---------- Appareils ----------
export async function createDevice(device) {
  const { data, error } = await supabase.from('devices').insert(device).select().single()
  if (error) throw new Error("L'enregistrement a échoué : " + error.message)
  return data
}

// ---------- Modèles ajoutés par la communauté ----------
export async function loadCustomModels(category) {
  const { data } = await supabase.from('custom_models').select('brand, model').eq('category', category)
  return data ?? []
}

export async function addCustomModel(category, brand, model) {
  if (!brand || !model) return
  // ignoreDuplicates : si le modèle existe déjà dans la liste commune, rien ne se passe
  await supabase.from('custom_models')
    .upsert({ category, brand: brand.trim(), model: model.trim() }, { onConflict: 'category,brand,model', ignoreDuplicates: true })
}
