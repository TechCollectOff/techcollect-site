import { createClient } from '@supabase/supabase-js'

// Clé publishable : publique par nature, la sécurité repose sur les règles RLS de la base.
const SUPABASE_URL = 'https://rdyuazhqlapuaghlakei.supabase.co'
const SUPABASE_KEY = 'sb_publishable_UM7K3x47bz-vJEbKZz1-wQ_Uz5LHGOI'

export const supabase = createClient(SUPABASE_URL, SUPABASE_KEY, {
  auth: {
    persistSession: true,      // l'appareil reste connecté
    autoRefreshToken: true,
    storageKey: 'techcollect-auth',
  },
})

export const PSEUDO_RULE = /^[a-z0-9_.-]{3,20}$/i
export const EMAIL_RULE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/
