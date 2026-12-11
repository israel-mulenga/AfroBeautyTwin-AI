// Petit stockage dans le navigateur. Il peut être indisponible (navigation privée) : l'appelant garde une copie en mémoire.

/** `local` est partagé entre les onglets et conservé, `session` est propre à un onglet. */
type Area = 'local' | 'session'
const storage = (area: Area) => (area === 'local' ? localStorage : sessionStorage)

export function readStored<T>(key: string, area: Area = 'local'): T | null {
  try {
    return JSON.parse(storage(area).getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function writeStored(key: string, value: unknown, area: Area = 'local') {
  try {
    storage(area).setItem(key, JSON.stringify(value))
  } catch {
    // les données restent valables pour cette visite
  }
}
