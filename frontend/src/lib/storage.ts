// Petit stockage sur l'appareil. Il peut être indisponible (navigation privée) : l'appelant garde une copie en mémoire.

export function readStored<T>(key: string): T | null {
  try {
    return JSON.parse(localStorage.getItem(key) ?? 'null')
  } catch {
    return null
  }
}

export function writeStored(key: string, value: unknown) {
  try {
    localStorage.setItem(key, JSON.stringify(value))
  } catch {
    // les données restent valables pour cette visite
  }
}
