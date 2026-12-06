// =========================================================
// Barème TechCollect : score de rareté /100 et valeur de revente estimée
// Tout est calculé dans le navigateur, à partir de la fiche de l'appareil.
// =========================================================
import { IPHONES } from '../data/apple'
import { IPHONE_VALUES, IPOD_VALUES, CONSOLE_VALUES, ANDROID_ICONS } from '../data/values'
import { ANDROID_BRANDS } from '../data/catalog'

const NOW = new Date().getFullYear()
const DEFAULT_AGE = { android: 6, computer: 8, mp3: 12, console: 15, iphone: 6, ipod: 12 }

const clamp = (v, a, b) => Math.max(a, Math.min(b, v))
const round = (p) => (p < 100 ? Math.round(p / 5) * 5 : Math.round(p / 10) * 10)

function yearOf(d) {
  if (d.specs?.year) return Number(d.specs.year)
  if (d.category === 'console' && CONSOLE_VALUES[d.model]) return CONSOLE_VALUES[d.model][2]
  return null
}

// ---------- Base (prix et rareté avant ajustements) ----------
function baseFor(d, age, f) {
  const m = d.model
  const s = d.specs ?? {}

  if (d.category === 'iphone') {
    if (IPHONE_VALUES[m]) return IPHONE_VALUES[m]
    return [Math.max(30, Math.round(900 * 0.75 ** age)), 15 + age]
  }
  if (d.category === 'ipod') return IPOD_VALUES[m] ?? [50, 35]
  if (d.category === 'console') {
    if (CONSOLE_VALUES[m]) return CONSOLE_VALUES[m].slice(0, 2)
    return [age > 20 ? 120 : 80, clamp(20 + age * 1.5, 10, 75)]
  }

  if (d.category === 'android') {
    if (ANDROID_ICONS[m]) { f.push(['+', 'Modèle culte chez les collectionneurs']); return ANDROID_ICONS[m] }
    const flagship = /Galaxy S|Note|Fold|Flip|Pixel|Pro|Ultra|Find X|Xperia 1|Mate|ROG|One \(M|Edge|Open/.test(m)
    if (age >= 12) return [25 + (age - 12) * 4, clamp(15 + age * 2, 15, 60)]
    return [Math.max(15, Math.round((flagship ? 900 : 350) * 0.72 ** age)), Math.round(3 + age * 1.5 + (flagship ? 2 : 0))]
  }

  if (d.category === 'mp3') {
    const b = (d.brand || '').toLowerCase()
    const table = [
      [/zune/, 60, 45], [/walkman|sony/, /zx|wm1|nw-a/i.test(m) ? 150 : 50, 35], [/creative/, 40, 35],
      [/iriver/, 50, 40], [/sansa|sandisk/, 20, 15], [/archos/, 30, 30], [/cowon/, 60, 40], [/rio/, 40, 50],
      [/gigabeat|toshiba/, 45, 45], [/fiio|astell|hiby|shanling/, 150, 20], [/philips|gogear/, 20, 25],
    ]
    const hit = table.find(([re]) => re.test(b))
    const [p, r] = hit ? [hit[1], hit[2]] : [30, 35]
    return [p, clamp(r + Math.max(0, age - 15), 5, 80)]
  }

  if (d.category === 'computer') {
    const brand = (d.brand || '').toLowerCase()
    const apple = brand.includes('apple')
    const vintageBrand = /commodore|atari|amstrad|thomson|ibm|compaq|gateway|packard/.test(brand)
    let rarity = age < 10 ? 3 + age : age <= 20 ? 15 + (age - 10) * 2 : clamp(35 + (age - 20) * 2, 35, 85)
    if (age >= 20) {
      let p = 60 + (age - 20) * 8
      if (apple) { p *= 2.5; rarity += 10; f.push(['+', 'Mac vintage, très recherché']) }
      if (vintageBrand) { p *= 1.8; rarity += 15; f.push(['+', 'Marque historique de la micro-informatique']) }
      return [p, rarity]
    }
    const gpu = s.gpu || ''
    const cpu = s.cpu || ''
    const gpuVal = /RTX ?50/i.test(gpu) ? 900 : /RTX ?40/i.test(gpu) ? 550 : /RTX ?30/i.test(gpu) ? 280
      : /RTX ?20|GTX ?16/i.test(gpu) ? 130 : /GTX ?10/i.test(gpu) ? 80 : /RX ?(7|9)\d{3}/i.test(gpu) ? 400 : /RX ?6\d{3}/i.test(gpu) ? 200 : 0
    const cpuVal = /i9|Ryzen 9|Ultra 9/i.test(cpu) ? 250 : /i7|Ryzen 7|Ultra 7/i.test(cpu) ? 150 : /i5|Ryzen 5|Ultra 5/i.test(cpu) ? 80 : 30
    const ram = parseFloat(s.ram) || 8
    if (s.origin === 'Monté par moi') {
      rarity += 5
      return [Math.max(40, Math.round((gpuVal + cpuVal + ram * 2.5 + 60) * 0.85 ** Math.max(0, age - 1))), rarity]
    }
    const base = (apple ? 1300 : 700) * (apple ? 0.8 : 0.75) ** age + gpuVal * 0.6
    if (age >= 12 && apple) rarity += 6
    return [Math.max(30, Math.round(base)), rarity]
  }
  return [30, 20]
}

// ---------- Calcul complet ----------
export function evaluate(d) {
  if (d.category === 'other') return { rarity: null, price: null, factors: [] }
  const s = d.specs ?? {}
  const f = [] // facteurs explicatifs : [signe, texte]
  const year = yearOf(d)
  const age = year ? Math.max(0, NOW - year) : DEFAULT_AGE[d.category] ?? 8
  let [price, rarity] = baseFor(d, age, f)

  // --- Âge ---
  if (age >= 15) f.push(['+', `Appareil âgé de ${age} ans`])

  // --- État ---
  const cond = d.condition
  const condTable = {
    scelle: [age >= 15 ? 8 : age >= 10 ? 2.5 : 1.3, age >= 10 ? 30 : 12, 'Neuf scellé'],
    comme_neuf: [1.25, 8, 'Comme neuf'], tres_bon: [1.1, 3, 'Très bon état'],
    bon: [1, 0, null], use: [0.7, -3, 'Usé'], pieces: [0.25, -10, 'Pour pièces'],
  }
  if (condTable[cond]) {
    const [pm, rb, label] = condTable[cond]
    price *= pm; rarity += rb
    if (label) f.push([pm >= 1 ? '+' : '−', label])
  }

  // --- Ce qui marche ---
  const parts = Object.values(s.working ?? {})
  const broken = parts.filter((ok) => !ok).length
  if (broken && cond !== 'pieces') {
    price *= Math.max(0.35, 1 - 0.12 * broken)
    rarity -= 2 * broken
    f.push(['−', `${broken} élément${broken > 1 ? 's' : ''} hors service`])
  } else if (parts.length && !broken && age >= 10) {
    rarity += 6
    f.push(['+', 'Entièrement fonctionnel malgré son âge'])
  }

  // --- Batterie ---
  if (d.category === 'iphone' && s.batteryHealth != null) {
    if (s.batteryHealth < 80) { price *= 0.85; f.push(['−', `Battery Health à ${s.batteryHealth} %`]) }
    else if (s.batteryHealth >= 95 && age >= 6) { rarity += 5; price *= 1.05; f.push(['+', `Battery Health à ${s.batteryHealth} %`]) }
  }
  if (s.batteryState === 'HS') { price *= 0.8; f.push(['−', 'Batterie HS']) }
  if (s.holdsCharge === 'Non') { price *= 0.85; f.push(['−', 'Ne tient pas la charge']) }
  else if (s.holdsCharge === 'Moyennement') price *= 0.93

  // --- Version logicielle (iPhone) ---
  if (d.category === 'iphone' && s.iosVersion) {
    const major = Number((s.iosVersion.match(/\((\d+)/) || [])[1])
    const model = IPHONES.find((p) => p.name === d.model)
    if (model && major) {
      if (major === model.iosMin && age >= 8) {
        rarity += 15; price *= 1.3
        f.push(['+', `Toujours sous son système d'origine (${s.iosVersion.split(' (')[0]})`])
      } else if (model.iosMax ? major < model.iosMax : major < 26) {
        if (age >= 8) { rarity += 5; f.push(['+', 'Version d\'iOS ancienne conservée']) }
      }
    }
  }

  // --- Stockage ---
  const st = String(s.storage || '')
  if (/1 To|2 To/.test(st)) price *= 1.3
  else if (/512 Go/.test(st)) price *= 1.2
  else if (/256 Go/.test(st)) price *= 1.1

  // --- Console : boîte, notices, manettes, région, modification ---
  if (d.category === 'console') {
    if (s.box) { price *= 1.3; rarity += 12; f.push(['+', "Boîte d'origine"]) }
    if (s.manuals) { price *= 1.08; rarity += 4; f.push(['+', 'Notices fournies']) }
    if (s.controllers === 0 && !/DS|Boy|PSP|Vita|Gear|Lynx|Pocket|Switch Lite|Deck|Portal|Nomad|GT|Ally|Legion|Ayaneo|Watch/.test(d.model)) {
      price *= 0.85; f.push(['−', 'Sans manette'])
    }
    if (s.region && /NTSC-J|NTSC-C/.test(s.region)) { rarity += 5; f.push(['+', 'Version japonaise ou chinoise']) }
    if (s.modification && !s.modification.startsWith("D'origine")) { rarity -= 2; f.push(['±', `Modifiée (${s.modification.toLowerCase()})`]) }
  }

  // --- Modèle absent des listes = plus confidentiel ---
  if (s.customModel) { rarity += 10; f.push(['+', 'Modèle confidentiel, absent des listes']) }
  if (d.category === 'android' && d.brand && !ANDROID_BRANDS[d.brand]) rarity += 8

  return {
    rarity: Math.round(clamp(rarity, 1, 100)),
    price: round(Math.max(5, price)),
    factors: f,
  }
}

// Score de la collection : moyenne, meilleure pièce et diversité des catégories
export function collectionScore(devices) {
  const scored = devices.filter((d) => d.rarity_score != null)
  if (!scored.length) return null
  const avg = scored.reduce((t, d) => t + d.rarity_score, 0) / scored.length
  const best = Math.max(...scored.map((d) => d.rarity_score))
  const cats = new Set(scored.map((d) => d.category)).size
  return Math.round(clamp(avg * 0.6 + best * 0.3 + Math.min(10, cats * 2), 1, 100))
}

export const rarityLabel = (r) =>
  r >= 85 ? 'Légendaire' : r >= 65 ? 'Très rare' : r >= 45 ? 'Rare' : r >= 25 ? 'Peu commun' : 'Commun'
