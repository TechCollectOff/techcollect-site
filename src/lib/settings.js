// Réglages de l'app décidés dans le panneau admin (lisibles par tous, même sans compte)
import { reactive } from 'vue'
import { supabase } from './supabase'

export const settings = reactive({
  loaded: false,
  age_check_enabled: false,
  age_method_parent: true,
  age_method_vouch: true,
  vouch_for_minors: true,
  vouches_adult: 1,
  vouches_minor: 2,
  terms_version: 1,
})

export async function loadSettings() {
  try {
    const { data, error } = await supabase.rpc('app_settings_public')
    if (!error && data) Object.assign(settings, data)
  } catch { /* script 012 pas encore lancé : valeurs par défaut */ }
  settings.loaded = true
}

export async function setSetting(key, value) {
  const { error } = await supabase.rpc('admin_set_setting', { k: key, v: value })
  if (error) throw new Error(error.message)
  settings[key] = value
}
