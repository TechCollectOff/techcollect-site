// Identifiant aléatoire de cet appareil (aucune empreinte, aucun traceur) :
// il sert uniquement à bloquer un appareil banni. Effacé si on vide les données du navigateur.
const KEY = 'tc-device'
export function deviceId() {
  try {
    let id = localStorage.getItem(KEY)
    if (!id || !/^[a-zA-Z0-9-]{8,64}$/.test(id)) {
      id = (crypto.randomUUID?.() ?? Array.from(crypto.getRandomValues(new Uint8Array(16)), (b) => b.toString(16).padStart(2, '0')).join(''))
      localStorage.setItem(KEY, id)
    }
    return id
  } catch { return null }
}
