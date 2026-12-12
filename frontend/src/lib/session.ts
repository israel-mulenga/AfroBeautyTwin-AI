// Connexion de cet onglet : le jeton rendu par l'API, et qui est connecté. Gardé par onglet (sessionStorage) :
// une cliente et le salon peuvent être ouverts côte à côte, et fermer l'onglet déconnecte.
import { useSyncExternalStore } from 'react'
import { readStored, writeStored } from './storage'

export type Session = {
  token: string
  role: 'client' | 'salon'
  /** null pour le salon. */
  clientId: string | null
}

const KEY = 'afrobeautytwin.session'

let session = readStored<Session>(KEY, 'session')
const listeners = new Set<() => void>()

function set(next: Session | null) {
  session = next
  writeStored(KEY, next, 'session')
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export const useSession = () => useSyncExternalStore(subscribe, () => session)
export const getSession = () => session
export const openSession = (next: Session) => set(next)
export const clearSession = () => set(null)
