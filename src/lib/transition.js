// =========================================================
// Fin de TechCollect et arrivée de Backspace
// - Jusqu'au 10 décembre 2026 à 00:00 (heure de Paris) : TechCollect marche normalement,
//   avec le message d'adieu et l'onglet « Projet Backspace ».
// - Après : même adresse, page Backspace (connexion + téléchargement des données).
// - Le téléchargement des données TechCollect reste possible jusqu'au 1er janvier 2027 à 00:00.
// =========================================================
import { reactive, computed } from 'vue'

export const CLOSE_AT = new Date('2026-12-10T00:00:00+01:00')
export const DATA_END = new Date('2027-01-01T00:00:00+01:00')

// Décalage d'horloge pour tester (uniquement en développement : localStorage « tc-sim-time »)
let offset = 0
if (import.meta.env.DEV) {
  try {
    const sim = localStorage.getItem('tc-sim-time')
    if (sim) offset = new Date(sim).getTime() - Date.now()
  } catch { /* rien */ }
}

export const clock = reactive({ now: Date.now() + offset })
setInterval(() => { clock.now = Date.now() + offset }, 1000)

export const isClosed = computed(() => clock.now >= CLOSE_AT.getTime())
export const canDownload = computed(() => clock.now < DATA_END.getTime())

// Temps restant avant une date : { d, h, m, s, done }
export function remaining(target) {
  const ms = Math.max(0, target.getTime() - clock.now)
  const s = Math.floor(ms / 1000)
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 }
}
export const pad = (n) => String(n).padStart(2, '0')
