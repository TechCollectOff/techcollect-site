import { supabase } from './supabase'
import { auth } from './auth'

// ---------- Photos ----------
// Réduit la photo (1200 px max, JPEG) avant l'envoi : ~150 Ko, plus rapide sur mobile, moins de stockage et de téléchargement
export async function compressImage(file, maxSize = 1200, quality = 0.78) {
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
  if (error) {
    // Refus par la règle de place disponible : stockage presque plein
    if (/row-level security|policy|403|Unauthorized/i.test(error.message || '')) throw new Error("Le stockage de TechCollect est presque plein : la photo n'a pas pu être envoyée. Réessaie dans quelques heures (les vidéos de l'Étagère libèrent de la place en 24 h) ou ajoute l'appareil sans photo.")
    throw new Error("L'envoi de la photo a échoué : " + error.message)
  }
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

export async function updateDevice(id, patch) {
  const { data, error } = await supabase.from('devices').update(patch).eq('id', id).select().single()
  if (error) throw new Error('La mise à jour a échoué : ' + error.message)
  return data
}

export async function deleteDevice(device) {
  if (device.photo_path) await supabase.storage.from('photos').remove([device.photo_path])
  const { error } = await supabase.from('devices').delete().eq('id', device.id)
  if (error) throw new Error('La suppression a échoué : ' + error.message)
}

export async function replacePhoto(device, file) {
  const path = await uploadPhoto(file)
  if (device.photo_path) await supabase.storage.from('photos').remove([device.photo_path])
  return updateDevice(device.id, { photo_path: path })
}

// ---------- Historique ----------
export async function addEvent(deviceId, type, description, data = {}) {
  const { error } = await supabase.from('device_events').insert({ device_id: deviceId, type, description, data })
  if (error) throw new Error("L'historique n'a pas pu être enregistré : " + error.message)
}

export async function loadEvents(deviceId) {
  const { data } = await supabase.from('device_events').select('*').eq('device_id', deviceId).order('created_at', { ascending: false })
  return data ?? []
}

export async function loadAllDevices() {
  // RLS laisse aussi voir les appareils des amis et de la brocante : on ne garde que les siens
  const { data, error } = await supabase.from('devices').select('*').eq('user_id', auth.session.user.id).order('created_at', { ascending: false })
  if (error) throw error
  return data
}
