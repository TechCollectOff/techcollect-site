// =========================================================
// Animations « verre liquide » inspirées d'iOS 26
// - Morphing : un panneau naît du bouton touché (il grossit depuis sa forme de pilule,
//   flou au départ, puis net) et y retourne à la fermeture.
// - Appui : chaque bouton s'enfonce légèrement, un reflet suit le doigt, puis il rebondit.
// Désactivé (fondu simple) avec « Réduire la transparence et les réfractions »
// ou le réglage « réduire les animations » de l'appareil.
// =========================================================
import { prefs, reducedMotion } from './prefs'

let last = null // dernier bouton touché : { el, rect, t, inTabbar }

function onDown(e) {
  const b = e.target.closest?.('button, a, .btn, [role="button"]')
  if (!b || b.disabled) return
  const rect = b.getBoundingClientRect()
  last = { el: b, rect, t: Date.now(), inTabbar: !!b.closest('.tabbar') }
  // Reflet qui suit le doigt
  b.style.setProperty('--px', `${e.clientX - rect.left}px`)
  b.style.setProperty('--py', `${e.clientY - rect.top}px`)
  b.classList.add('tc-press')
  const up = () => {
    b.classList.remove('tc-press')
    b.classList.add('tc-release')
    setTimeout(() => b.classList.remove('tc-release'), 450)
    window.removeEventListener('pointerup', up, true)
    window.removeEventListener('pointercancel', up, true)
  }
  window.addEventListener('pointerup', up, true)
  window.addEventListener('pointercancel', up, true)
}
if (typeof window !== 'undefined') window.addEventListener('pointerdown', onDown, true)

// Bouton touché il y a moins d'une seconde (sinon : pas d'origine, le panneau monte du bas)
export function takeOrigin({ allowTabbar = false } = {}) {
  if (!last || Date.now() - last.t > 1000 || (last.inTabbar && !allowTabbar)) return null
  return last
}

const simple = () => prefs.reduceGlass || reducedMotion()
const radiusOf = (el) => getComputedStyle(el).borderRadius || '24px'

// Transformation qui place le panneau R sur le bouton S
function fromRect(R, S) {
  const dx = S.left + S.width / 2 - (R.left + R.width / 2)
  const dy = S.top + S.height / 2 - (R.top + R.height / 2)
  const sx = Math.max(0.04, S.width / R.width)
  const sy = Math.max(0.04, S.height / R.height)
  const r = Math.min(S.width, S.height) / 2
  return { transform: `translate(${dx}px, ${dy}px) scale(${sx}, ${sy})`, borderRadius: `${r / sx}px / ${r / sy}px` }
}

function panelOf(el) {
  return el.querySelector?.('[data-morph], .sheet') || el
}

export function morphEnter(el, done) {
  const panel = panelOf(el)
  const origin = takeOrigin()
  panel._morph = origin
  const fadeOverlay = panel !== el ? el.animate([{ opacity: 0 }, { opacity: 1 }], { duration: simple() ? 180 : 320, easing: 'ease-out' }) : null
  if (simple()) {
    panel.animate([{ opacity: 0, transform: 'translateY(10px)' }, { opacity: 1, transform: 'none' }], { duration: 200, easing: 'ease-out' })
      .finished.then(done, done)
    return
  }
  const R = panel.getBoundingClientRect()
  const end = { transform: 'none', borderRadius: radiusOf(panel), filter: 'blur(0px)', opacity: 1 }
  let start
  if (origin && origin.el.isConnected) {
    start = { ...fromRect(R, origin.el.getBoundingClientRect()), filter: 'blur(8px)', opacity: 0.85 }
    origin.el.style.transition = 'opacity 0.12s'
    origin.el.style.opacity = '0' // le bouton « devient » le panneau
  } else {
    start = { transform: `translateY(${Math.min(160, R.height * 0.3)}px) scale(0.94)`, borderRadius: radiusOf(panel), filter: 'blur(8px)', opacity: 0 }
  }
  // Le contenu apparaît un peu après la forme, avec un léger flou qui se dissipe
  const kids = Array.from(panel.children)
  kids.forEach((k) => k.animate([{ opacity: 0, filter: 'blur(6px)' }, { opacity: 0, filter: 'blur(6px)', offset: 0.3 }, { opacity: 1, filter: 'blur(0px)' }], { duration: 460, easing: 'ease-out' }))
  const a = panel.animate([start, { filter: 'blur(1px)', offset: 0.65 }, end], { duration: 520, easing: 'cubic-bezier(0.2, 0.9, 0.2, 1.03)' })
  Promise.all([a.finished, fadeOverlay?.finished]).then(done, done)
}

export function morphLeave(el, done) {
  const panel = panelOf(el)
  const origin = panel._morph
  const restore = () => { if (origin?.el) { origin.el.style.opacity = ''; setTimeout(() => (origin.el.style.transition = ''), 200) } }
  // Le fond s'efface un peu après, pour qu'on voie le panneau se rétracter dans le bouton
  const fadeOverlay = panel !== el ? el.animate([{ opacity: 1 }, { opacity: 1, offset: 0.45 }, { opacity: 0 }], { duration: simple() ? 160 : 400, easing: 'ease-in', fill: 'forwards' }) : null
  if (simple()) {
    restore()
    panel.animate([{ opacity: 1 }, { opacity: 0, transform: 'translateY(10px)' }], { duration: 160, fill: 'forwards' }).finished.then(done, done)
    return
  }
  const R = panel.getBoundingClientRect()
  let end
  if (origin?.el?.isConnected) {
    end = { ...fromRect(R, origin.el.getBoundingClientRect()), filter: 'blur(6px)', opacity: 0.6 }
  } else {
    end = { transform: `translateY(${Math.min(160, R.height * 0.3)}px) scale(0.94)`, filter: 'blur(8px)', opacity: 0 }
  }
  Array.from(panel.children).forEach((k) => k.animate([{ opacity: 1, filter: 'blur(0px)' }, { opacity: 0, filter: 'blur(6px)', offset: 0.4 }, { opacity: 0 }], { duration: 380, fill: 'forwards' }))
  const a = panel.animate([{ transform: 'none', borderRadius: radiusOf(panel), filter: 'blur(0px)', opacity: 1 }, { filter: 'blur(4px)', offset: 0.5 }, end],
    { duration: 400, easing: 'cubic-bezier(0.32, 0.72, 0, 1)', fill: 'forwards' })
  // Le bouton réapparaît à la fin, quand le panneau s'est rétracté dedans
  setTimeout(restore, 320)
  Promise.all([a.finished, fadeOverlay?.finished]).then(done, done)
}
