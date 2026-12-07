<script setup>
// Barre d'onglets « verre liquide » :
// au repos, une pastille teintée sous l'onglet actif ; quand on touche un onglet ou qu'on glisse le doigt,
// la pastille se soulève en lentille de verre transparente qui glisse, s'étire avec la vitesse,
// grossit et teinte les icônes qu'elle traverse, puis se repose sur le nouvel onglet.
import { computed, ref, watch, onMounted, onUnmounted } from 'vue'
import { useRoute, useRouter } from 'vue-router'
import { inbox, totalUnread } from '../lib/messages'
import { social } from '../lib/social'
import { prefs, canRefract, reducedMotion } from '../lib/prefs'
import { glassFilter } from '../lib/glass'

const route = useRoute()
const router = useRouter()
const badge = computed(() => {
  inbox.version // dépendance réactive
  return totalUnread() + social.relations.filter((r) => r.incoming && r.status === 'pending').length
})

const tabs = [
  { path: '/', label: 'Collection', icon: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z' },
  { path: '/etagere', label: 'Étagère', icon: 'M3 20h18M5 20V9.5M19 20V9.5M4 9.5h16M7.5 4h9a1 1 0 0 1 1 1v4.5h-11V5a1 1 0 0 1 1-1zM11 5.8v2l1.8-1z' },
  { path: '/brocante', label: 'Brocante', icon: 'M5 8h14l-1.2 11.2a1 1 0 0 1-1 .8H7.2a1 1 0 0 1-1-.8zM9 8V6.5a3 3 0 0 1 6 0V8' },
  { path: '/cercle', label: 'Cercle', icon: 'M9 11a3.2 3.2 0 1 0 0-6.4A3.2 3.2 0 0 0 9 11zM3 19.5c.6-3.3 3-5.2 6-5.2s5.4 1.9 6 5.2M16 11a2.8 2.8 0 1 0 0-5.6M17.4 14.6c2 .5 3.3 2.1 3.6 4.9' },
  { path: '/parametres', label: 'Réglages', icon: 'M12 15.2a3.2 3.2 0 1 0 0-6.4 3.2 3.2 0 0 0 0 6.4zM19.4 13.5l1.6 1.2-1.8 3.1-1.9-.7a7 7 0 0 1-1.9 1.1l-.3 2h-3.6l-.3-2a7 7 0 0 1-1.9-1.1l-1.9.7-1.8-3.1 1.6-1.2a7 7 0 0 1 0-2.9L3 9.3l1.8-3.1 1.9.7a7 7 0 0 1 1.9-1.1l.3-2h3.6l.3 2a7 7 0 0 1 1.9 1.1l1.9-.7 1.8 3.1-1.6 1.2a7 7 0 0 1 0 2.9z' },
]
const activeIndex = computed(() => Math.max(0, tabs.findIndex((t) => t.path === route.path)))

const bar = ref(null)
const pill = ref(null)
const lens = ref(null)
const base = ref(null)
const clone = ref(null)
const lensbox = ref(null)
const lensFilter = ref('')
const barFilter = ref('')
const ready = ref(false)

// ---------- Géométrie ----------
const PAD = 6
const LENS_TOP = 2 // la lentille est plus haute que la pastille : elle couvre l'icône et son nom
let W = 0
let H = 0
let tw = 0
const cx = (i) => PAD + tw * (i + 0.5)
function measure() {
  if (!bar.value) return
  W = bar.value.clientWidth
  H = bar.value.clientHeight
  tw = (W - PAD * 2) / tabs.length
  if (canRefract) {
    barFilter.value = glassFilter('lg-bar', W, H, { radius: H / 2, bezel: 16, strength: 9 })
  }
  // La lentille courbe les icônes qu'elle grossit (filtre SVG ordinaire : marche aussi sur Safari et Firefox)
  if (!prefs.reduceGlass) {
    lensFilter.value = glassFilter('lg-lens', tw, H - LENS_TOP * 2, { radius: (H - LENS_TOP * 2) / 2, bezel: 11, strength: 4, aberration: 0.15 })
  }
}

// ---------- Animation (ressort) ----------
let x = 0          // centre actuel de la pastille
let v = 0          // vitesse (px/s)
let target = 0
let lift = 0       // 0 = pastille posée, 1 = lentille soulevée
let liftTarget = 0
let pressing = false
let dragging = false
let raf = 0
let last = 0

const simple = () => prefs.reduceGlass || reducedMotion()

function render() {
  if (!pill.value) return
  const ph = H - PAD * 2
  const pw = tw
  const L = lift
  // Étirement selon la vitesse, comme une goutte
  const speed = Math.min(1, Math.abs(v) / 2600)
  const sx = (1 + 0.16 * L) * (1 + 0.32 * speed)
  const sy = (1 + 0.1 * L) * (1 - 0.12 * speed)
  pill.value.style.transform = `translate3d(${x - pw / 2}px, 0, 0)`
  pill.value.style.opacity = String(1 - L)
  const lensT = `translate3d(${x - pw / 2}px, 0, 0) scale(${sx}, ${sy})`
  const shown = L > 0.01 ? 'visible' : 'hidden'
  if (lens.value) {
    lens.value.style.transform = lensT
    lens.value.style.opacity = String(Math.min(1, L * 1.6))
    lens.value.style.visibility = shown
  }
  if (lensbox.value) {
    // La copie des icônes est dans la lentille : le grossissement et l'étirement de la lentille s'appliquent aux icônes
    lensbox.value.style.transform = lensT
    lensbox.value.style.visibility = shown
    lensbox.value.style.opacity = String(Math.min(1, L * 2))
    clone.value.style.transform = `translate3d(${-(x - pw / 2)}px, ${-LENS_TOP}px, 0)`
    clone.value.style.width = W + 'px'
    clone.value.style.height = H + 'px'
  }
  // Les icônes sous la lentille sont remplacées par la copie grossie (masque en forme de bande)
  const lw = pw * sx
  const a = x - lw / 2
  const b = x + lw / 2
  const hole = (1 - Math.min(1, L * 1.6)).toFixed(3)
  const m = `linear-gradient(90deg, #000 ${a - 2}px, rgba(0,0,0,${hole}) ${a + 3}px, rgba(0,0,0,${hole}) ${b - 3}px, #000 ${b + 2}px)`
  base.value.style.webkitMaskImage = m
  base.value.style.maskImage = m
}

function step(now) {
  const dt = last ? Math.min(0.032, Math.max(0.001, (now - last) / 1000)) : 0.016
  last = now
  // Ressort un peu souple pour l'effet « goutte » ; plus raide quand on suit le doigt
  const k = dragging ? 900 : 170
  const c = dragging ? 60 : 20
  const acc = k * (target - x) - c * v
  v += acc * dt
  x += v * dt
  const settled = Math.abs(target - x) < 0.4 && Math.abs(v) < 12
  liftTarget = pressing || dragging || !settled ? 1 : 0
  lift += (liftTarget - lift) * Math.min(1, dt * (liftTarget > lift ? 16 : 9))
  if (settled && !pressing && !dragging) { x = target; v = 0 }
  render()
  if (settled && !pressing && !dragging && lift < 0.005) { lift = 0; render(); raf = 0; return }
  raf = requestAnimationFrame(step)
}
function kick() {
  if (simple()) { x = target; v = 0; lift = 0; render(); return }
  if (!raf) { last = 0; raf = requestAnimationFrame(step) }
}

function goTo(i, animate = true) {
  target = cx(i)
  if (!animate) { x = target; v = 0; render(); return }
  kick()
}

// ---------- Doigt / souris ----------
let startX = 0
let pointerId = null
const local = (e) => e.clientX - bar.value.getBoundingClientRect().left
const clampX = (px) => Math.min(cx(tabs.length - 1), Math.max(cx(0), px))
const indexAt = (px) => Math.min(tabs.length - 1, Math.max(0, Math.floor((px - PAD) / tw)))

function down(e) {
  if (e.button > 0) return
  pointerId = e.pointerId
  startX = local(e)
  pressing = true
  dragging = false
  bar.value.setPointerCapture?.(e.pointerId)
  kick()
}
function move(e) {
  if (e.pointerId !== pointerId || !pressing) return
  const px = local(e)
  if (!dragging && Math.abs(px - startX) > 8 && Math.abs(px - x) < tw * 1.2) dragging = true
  if (dragging) { target = clampX(px); kick() }
}
function up(e) {
  if (e.pointerId !== pointerId) return
  const px = local(e)
  const i = indexAt(dragging ? clampX(px) : px)
  pressing = false
  dragging = false
  pointerId = null
  if (tabs[i].path !== route.path) router.push(tabs[i].path)
  goTo(i)
}
function cancel() {
  pressing = false; dragging = false; pointerId = null; goTo(activeIndex.value) }

watch(activeIndex, (i) => { if (!pressing) goTo(i) })
watch(() => prefs.reduceGlass, () => { measure(); goTo(activeIndex.value, false) })

let ro
onMounted(() => {
  measure()
  goTo(activeIndex.value, false)
  ro = new ResizeObserver(() => {
    const w = W
    measure()
    if (W === w) return
    target = cx(pressing ? indexAt(x) : activeIndex.value)
    if (!raf) { x = target; render() }
  })
  ro.observe(bar.value)
  requestAnimationFrame(() => (ready.value = true))
})
onUnmounted(() => { ro?.disconnect(); cancelAnimationFrame(raf) })
</script>

<template>
  <nav ref="bar" class="tabbar" :class="{ simple: prefs.reduceGlass, ready }" aria-label="Navigation"
       :style="{ '--n': tabs.length, ...(barFilter && !prefs.reduceGlass ? { '--bar-refract': `${barFilter} blur(6px) saturate(190%)` } : {}) }"
       @pointerdown="down" @pointermove="move" @pointerup="up" @pointercancel="cancel" >
    <span ref="pill" class="pill" />

    <div ref="base" class="row base">
      <a v-for="(t, i) in tabs" :key="t.path" class="tab" :class="{ on: i === activeIndex }" :href="`#${t.path}`" draggable="false"
         :aria-current="i === activeIndex ? 'page' : undefined" @click.prevent="$event.detail === 0 && router.push(t.path)">
        <span class="ic">
          <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="t.icon" /></svg>
          <em v-if="t.path === '/cercle' && badge">{{ badge }}</em>
        </span>
        <span class="lb">{{ t.label }}</span>
      </a>
    </div>

    <template v-if="!prefs.reduceGlass">
      <!-- Lentille : copie des icônes teintée, grossie et courbée sur les bords, puis reflets du verre par-dessus -->
      <div ref="lensbox" class="lensbox" aria-hidden="true" :style="lensFilter ? { filter: lensFilter } : null">
        <div ref="clone" class="row clone">
          <span v-for="t in tabs" :key="t.path" class="tab">
            <span class="ic"><svg viewBox="0 0 24 24"><path :d="t.icon" /></svg><em v-if="t.path === '/cercle' && badge">{{ badge }}</em></span>
            <span class="lb">{{ t.label }}</span>
          </span>
        </div>
      </div>
      <span ref="lens" class="lens" />
    </template>
  </nav>
</template>

<style scoped>
.tabbar {
  --h: 64px;
  position: fixed; left: 50%; bottom: calc(env(safe-area-inset-bottom) + 12px); transform: translateX(-50%); z-index: 15;
  width: min(470px, calc(100% - 20px)); height: var(--h); border-radius: 999px;
  touch-action: none; user-select: none; -webkit-user-select: none; -webkit-touch-callout: none;
  background: var(--tabbar-bg);
  border: 1px solid var(--line);
  box-shadow: var(--glass-rim), 0 14px 40px rgba(0, 0, 0, 0.22);
  backdrop-filter: var(--bar-refract, var(--glass-filter));
}
/* Reflet spéculaire du haut, comme une goutte */
.tabbar::before {
  content: ''; position: absolute; inset: 0; border-radius: inherit; pointer-events: none;
  background: linear-gradient(180deg, rgba(255, 255, 255, var(--spec)) 0%, rgba(255, 255, 255, 0) 45%);
}
.row { position: absolute; inset: 0; padding: 0 6px; display: flex; }
.tab {
  flex: 1; display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 2px;
  color: var(--text); text-decoration: none; font-size: 0.66rem; white-space: nowrap; font-weight: 600; letter-spacing: 0.01em;
  -webkit-tap-highlight-color: transparent; outline: none; cursor: pointer; -webkit-user-drag: none;
}
.tab:focus-visible .ic { outline: 2px solid var(--accent-2); outline-offset: 3px; border-radius: 8px; }
.base .tab.on { color: var(--tab-active); }
.ic { position: relative; width: 26px; height: 26px; }
svg { width: 100%; height: 100%; fill: none; stroke: currentColor; stroke-width: 1.9; stroke-linejoin: round; stroke-linecap: round; }
.on svg { fill: currentColor; fill-opacity: 0.22; }
.lensbox {
  position: absolute; left: 0; top: 2px; height: calc(var(--h) - 6px); width: calc((100% - 12px) / var(--n)); border-radius: 999px;
  overflow: hidden; pointer-events: none; visibility: hidden; z-index: 2; transform-origin: 50% 50%; will-change: transform;
  /* pas de fond ici : le filtre de réfraction ne traite que les icônes (pixels opaques) */
}
.clone .tab { color: inherit; }
.clone { color: var(--tab-active); inset: auto; left: 0; top: 0; will-change: transform; }
.clone svg { fill: currentColor; fill-opacity: 0.22; }
em {
  position: absolute; top: -5px; right: -13px; min-width: 18px; height: 18px; padding: 0 5px; border-radius: 99px;
  background: var(--danger); color: #fff; font-size: 0.66rem; font-style: normal; font-weight: 700; line-height: 18px; text-align: center;
}

/* Pastille de l'onglet actif (au repos) */
.pill {
  position: absolute; left: 0; top: 6px; height: calc(var(--h) - 14px); width: calc((100% - 12px) / var(--n)); border-radius: 999px;
  background: var(--tab-pill); box-shadow: inset 0 0.5px 0 rgba(255, 255, 255, 0.25);
  will-change: transform;
}
.simple.ready .pill { transition: transform 0.28s cubic-bezier(0.3, 0.8, 0.3, 1); }

/* Lentille de verre (pendant le mouvement) */
.lens {
  position: absolute; left: 0; top: 2px; height: calc(var(--h) - 6px); width: calc((100% - 12px) / var(--n)); border-radius: 999px;
  pointer-events: none; visibility: hidden; opacity: 0; z-index: 3; transform-origin: 50% 50%; will-change: transform, opacity;
  background: var(--lens-tint);
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.55),
    inset 0 2px 3px rgba(255, 255, 255, 0.55),
    inset 0 -2px 4px rgba(255, 255, 255, 0.2),
    inset 4px 0 5px -3px rgba(255, 40, 120, 0.45),
    inset -4px 0 5px -3px rgba(0, 170, 255, 0.45),
    0 8px 22px rgba(0, 0, 0, 0.22);
}
:global(html:not(.dark)) .lens {
  box-shadow:
    inset 0 0 0 1px rgba(255, 255, 255, 0.9),
    inset 0 0 0 1.5px rgba(0, 0, 0, 0.06),
    inset 0 -5px 10px rgba(0, 20, 60, 0.07),
    inset 0 3px 4px rgba(255, 255, 255, 0.9),
    inset 4px 0 5px -3px rgba(255, 40, 120, 0.4),
    inset -4px 0 5px -3px rgba(0, 170, 255, 0.4),
    0 6px 18px rgba(0, 20, 60, 0.18),
    0 0 0 0.5px rgba(0, 0, 0, 0.08);
}
.lens::after {
  content: ''; position: absolute; inset: 1px; border-radius: inherit;
  background: radial-gradient(120% 70% at 30% 0%, rgba(255, 255, 255, 0.45), rgba(255, 255, 255, 0) 55%);
  mix-blend-mode: screen;
}
</style>
