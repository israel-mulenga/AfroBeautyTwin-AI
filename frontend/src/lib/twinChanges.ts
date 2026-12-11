// Prévient l'écran quand un événement vient de changer un jumeau, dans cet onglet ou dans un autre.
import { writeStored } from './storage'

const KEY = 'afrobeautytwin.changement'
const listeners = new Set<() => void>()

export function notifyTwinChange() {
  writeStored(KEY, Date.now()) // réveille les autres onglets
  listeners.forEach((notify) => notify())
}

export function onTwinChange(listener: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === KEY) listener()
  }
  listeners.add(listener)
  globalThis.window?.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    globalThis.window?.removeEventListener('storage', onStorage)
  }
}
