// Réglages d'affichage, gardés sur l'appareil (localStorage)
import { reactive, watch } from 'vue'

const KEY = 'tc-prefs'
const mq = (q) => typeof matchMedia === 'function' && matchMedia(q).matches

function read() {
  try { return JSON.parse(localStorage.getItem(KEY) || '{}') } catch { return {} }
}
const saved = read()

export const prefs = reactive({
  // Par défaut : on suit le réglage du téléphone
  dark: saved.dark ?? mq('(prefers-color-scheme: dark)'),
  reduceGlass: saved.reduceGlass ?? mq('(prefers-reduced-transparency: reduce)'),
})

// Navigateurs capables de réfracter ce qui est derrière le verre (filtre SVG dans backdrop-filter)
const ua = typeof navigator !== 'undefined' ? navigator.userAgent : ''
export const canRefract = /Chrome\//.test(ua) && !/CriOS|FxiOS|EdgiOS|Firefox/.test(ua)
export const reducedMotion = () => mq('(prefers-reduced-motion: reduce)')

export function applyPrefs() {
  const html = document.documentElement
  html.classList.toggle('dark', prefs.dark)
  html.classList.toggle('opaque', prefs.reduceGlass)
  const refract = canRefract && !prefs.reduceGlass
  html.classList.toggle('refract', refract)
  html.style.colorScheme = prefs.dark ? 'dark' : 'light'
  // url(#…) doit être posé directement sur la page : écrit dans le fichier CSS, il pointerait vers le fichier lui-même
  if (refract) html.style.setProperty('--glass-filter', 'url(#lg-refract) blur(5px) saturate(185%) brightness(' + (prefs.dark ? '0.96' : '1.04') + ')')
  else html.style.removeProperty('--glass-filter')
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = prefs.dark ? '#0b0c10' : '#eceef3'
}

watch(prefs, () => {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* rien */ }
  applyPrefs()
})

// ---------- Rafraîchir ----------
export const ui = reactive({ refreshKey: 0, refreshing: false, veil: 0, veilOn: false })
