// Prévient l'écran quand un événement vient de changer le jumeau.
const listeners = new Set<() => void>()

export const notifyTwinChange = () => listeners.forEach((notify) => notify())

export function onTwinChange(listener: () => void) {
  listeners.add(listener)
  return () => {
    listeners.delete(listener)
  }
}
