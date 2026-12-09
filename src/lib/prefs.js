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
})

export const reducedMotion = () => mq('(prefers-reduced-motion: reduce)')

export function applyPrefs() {
  const html = document.documentElement
  html.classList.toggle('dark', prefs.dark)
  html.style.colorScheme = prefs.dark ? 'dark' : 'light'
  const meta = document.querySelector('meta[name="theme-color"]')
  if (meta) meta.content = prefs.dark ? '#161617' : '#fbfbfd'
}

watch(prefs, () => {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)) } catch { /* rien */ }
  applyPrefs()
})

// ---------- Rafraîchir ----------
export const ui = reactive({ refreshKey: 0, refreshing: false, menuOpen: false })
