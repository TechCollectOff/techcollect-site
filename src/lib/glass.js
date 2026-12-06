// Verre liquide : filtres SVG de réfraction calculés à la taille exacte de l'élément.
// Utilisés dans backdrop-filter (seuls les navigateurs Chromium savent réfracter l'arrière-plan d'une page).
//
// Principe : une carte de déplacement (canal rouge = décalage horizontal, vert = vertical).
// Sur le bord (le « biseau »), les pixels sont pris plus vers l'intérieur : le fond se courbe comme
// à travers l'épaisseur d'un verre bombé. Option « magnify » : le centre grossit comme une loupe.
// Trois déplacements légèrement différents pour le rouge, le vert et le bleu donnent l'aberration chromatique.

const SVG_NS = 'http://www.w3.org/2000/svg'
let holder = null

function host() {
  if (holder) return holder
  holder = document.createElementNS(SVG_NS, 'svg')
  holder.setAttribute('width', '0')
  holder.setAttribute('height', '0')
  holder.setAttribute('aria-hidden', 'true')
  holder.style.position = 'absolute'
  document.body.appendChild(holder)
  return holder
}

// Distance signée à un rectangle arrondi centré (négative à l'intérieur) et normale vers l'extérieur
function roundedRect(px, py, hw, hh, r) {
  const qx = Math.abs(px) - (hw - r)
  const qy = Math.abs(py) - (hh - r)
  const sx = Math.sign(px) || 1
  const sy = Math.sign(py) || 1
  if (qx > 0 && qy > 0) {
    const len = Math.hypot(qx, qy)
    return { d: len - r, nx: (qx / len) * sx, ny: (qy / len) * sy }
  }
  if (qx > qy) return { d: qx - r, nx: sx, ny: 0 }
  return { d: qy - r, nx: 0, ny: sy }
}

export function displacementMap(w, h, { radius = h / 2, bezel = Math.min(w, h) * 0.32, magnify = 0, gainX = 1 } = {}) {
  const W = Math.max(2, Math.round(w))
  const H = Math.max(2, Math.round(h))
  const c = document.createElement('canvas')
  c.width = W
  c.height = H
  const ctx = c.getContext('2d')
  const img = ctx.createImageData(W, H)
  const hw = W / 2
  const hh = H / 2
  const r = Math.min(radius, hw, hh)
  for (let y = 0; y < H; y++) {
    for (let x = 0; x < W; x++) {
      const px = x + 0.5 - hw
      const py = y + 0.5 - hh
      const { d, nx, ny } = roundedRect(px, py, hw, hh, r)
      const t = Math.min(1, Math.max(0, -d / bezel)) // 0 au bord, 1 au début de la partie plate
      // Profil d'un verre bombé : la pente (donc la déviation) est forte au bord et nulle au centre
      const k = Math.pow(1 - t, 2.2)
      let ox = -nx * k
      let oy = -ny * k
      if (magnify) {
        ox -= magnify * (px / hw)
        oy -= magnify * (py / hh)
      }
      const i = (y * W + x) * 4
      img.data[i] = Math.round(128 + 127 * Math.max(-1, Math.min(1, ox * gainX)))
      img.data[i + 1] = Math.round(128 + 127 * Math.max(-1, Math.min(1, oy)))
      img.data[i + 2] = 128
      img.data[i + 3] = 255
    }
  }
  ctx.putImageData(img, 0, 0)
  return c.toDataURL('image/png')
}

// Crée ou met à jour un filtre <filter id> à la taille donnée ; renvoie la valeur CSS url(#id)
export function glassFilter(id, w, h, { strength = 14, aberration = 0.12, ...mapOpts } = {}) {
  const W = Math.round(w)
  const H = Math.round(h)
  const key = `${W}x${H}:${strength}:${aberration}:${JSON.stringify(mapOpts)}`
  let f = document.getElementById(id)
  if (f && f.dataset.key === key) return `url(#${id})`
  if (!f) {
    f = document.createElementNS(SVG_NS, 'filter')
    f.id = id
    host().appendChild(f)
  }
  f.dataset.key = key
  // Unités « objectBoundingBox » (comme #lg-refract) : la carte couvre toujours l'élément, quelle que soit sa position.
  // Le décalage horizontal est proportionnel à la largeur et le vertical à la hauteur : on compense dans la carte.
  f.setAttribute('primitiveUnits', 'objectBoundingBox')
  f.setAttribute('color-interpolation-filters', 'sRGB')
  for (const [k, v] of Object.entries({ x: 0, y: 0, width: 1, height: 1 })) f.setAttribute(k, v)
  const s = (strength * 2) / H
  const href = displacementMap(W, H, { ...mapOpts, gainX: H / W })
  f.innerHTML = `
    <feImage href="${href}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${s * (1 + aberration)}" xChannelSelector="R" yChannelSelector="G" result="dR"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${s}" xChannelSelector="R" yChannelSelector="G" result="dG"/>
    <feDisplacementMap in="SourceGraphic" in2="map" scale="${s * (1 - aberration)}" xChannelSelector="R" yChannelSelector="G" result="dB"/>
    <feColorMatrix in="dR" type="matrix" values="1 0 0 0 0  0 0 0 0 0  0 0 0 0 0  0 0 0 1 0" result="r"/>
    <feColorMatrix in="dG" type="matrix" values="0 0 0 0 0  0 1 0 0 0  0 0 0 0 0  0 0 0 1 0" result="g"/>
    <feColorMatrix in="dB" type="matrix" values="0 0 0 0 0  0 0 0 0 0  0 0 1 0 0  0 0 0 1 0" result="b"/>
    <feComposite in="r" in2="g" operator="arithmetic" k2="1" k3="1" result="rg"/>
    <feComposite in="rg" in2="b" operator="arithmetic" k2="1" k3="1"/>`
  return `url(#${id})`
}
