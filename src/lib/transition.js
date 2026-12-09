// Téléchargement des données TechCollect : possible jusqu'au 1er janvier 2027 à 00:00 (heure de Paris)
import { reactive, computed } from 'vue'

export const DATA_END = new Date('2027-01-01T00:00:00+01:00')
export const clock = reactive({ now: Date.now() })
setInterval(() => { clock.now = Date.now() }, 1000)
export const canDownload = computed(() => clock.now < DATA_END.getTime())

export function remaining(target) {
  const ms = Math.max(0, target.getTime() - clock.now)
  const s = Math.floor(ms / 1000)
  return { d: Math.floor(s / 86400), h: Math.floor((s % 86400) / 3600), m: Math.floor((s % 3600) / 60), s: s % 60, done: ms === 0 }
}
export const pad = (n) => String(n).padStart(2, '0')
