// Transforme le bloc "specs" d'un appareil en lignes lisibles pour la vue détaillée
const LABELS = {
  formFactor: 'Format', origin: 'Origine', os: 'Système', osVersion: 'Version du système',
  cpu: 'Processeur', gpu: 'Carte graphique', ram: 'RAM', storage: 'Stockage',
  motherboard: 'Carte mère', psu: 'Alimentation', screenSize: 'Écran',
  iosVersion: 'Version', androidVersion: 'Android', skin: 'Surcouche',
  firmware: 'Logiciel / firmware', batteryHealth: 'Battery Health', batteryState: 'État de la batterie',
  holdsCharge: 'Tient la charge', region: 'Région', modification: 'Modification',
  controllers: 'Manettes fournies', accessories: 'Accessoires', box: "Boîte d'origine", manuals: 'Notices',
  year: 'Année de sortie', description: 'Description', askingPrice: 'Prix demandé', notes: 'Notes',
}

const fmt = (key, val) => {
  if (val === true) return 'Oui'
  if (val === false) return 'Non'
  if (key === 'batteryHealth') return val == null ? 'Inconnue' : `${val} %`
  if (key === 'screenSize') return `${val} pouces`
  if (key === 'askingPrice') return `${val} €`
  return String(val)
}

export function describeSpecs(specs = {}) {
  const rows = []
  for (const [key, label] of Object.entries(LABELS)) {
    const val = specs[key]
    if (val === undefined || val === '' || val === null && key !== 'batteryHealth') continue
    if (key === 'batteryHealth' && val === undefined) continue
    rows.push([label, fmt(key, val)])
  }
  return rows
}

export function brokenParts(specs = {}) {
  return Object.entries(specs.working ?? {}).filter(([, ok]) => !ok).map(([part]) => part)
}
