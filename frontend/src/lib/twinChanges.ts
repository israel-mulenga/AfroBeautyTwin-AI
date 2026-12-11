// Prévient l'écran quand un événement vient de changer un jumeau, dans cet onglet ou dans un autre.
import { MOCKS_KEY } from '../mocks/server'

const listeners = new Set<() => void>()

export const notifyTwinChange = () => listeners.forEach((notify) => notify())

export function onTwinChange(listener: () => void) {
  const onStorage = ({ key }: StorageEvent) => {
    if (key === MOCKS_KEY) listener()
  }
  listeners.add(listener)
  globalThis.window?.addEventListener('storage', onStorage)
  return () => {
    listeners.delete(listener)
    globalThis.window?.removeEventListener('storage', onStorage)
  }
}
