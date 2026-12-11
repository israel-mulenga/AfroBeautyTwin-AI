// Personne connectée et réponses en cours. Gardées par onglet : fermer l'onglet déconnecte, et la
// cliente et le salon peuvent être ouverts côte à côte.
import { useSyncExternalStore } from 'react'
import type { Session } from './contract'
import { EMPTY_PROFILE, type Profile } from './profile'
import { readStored, writeStored } from './storage'

type State = { session: Session | null; profile: Profile }

const KEY = 'afrobeautytwin.session'
const initial: State = { session: null, profile: EMPTY_PROFILE }

let state = readStored<State>(KEY, 'session') ?? initial
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  writeStored(KEY, state, 'session')
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useProfile() {
  const { session, profile } = useSyncExternalStore(subscribe, () => state)
  const client = session?.role === 'client' ? session : null
  return { session, client, profile, clientId: client?.client_id ?? null, created: !!client?.client_id }
}

export const updateProfile = (patch: Partial<Profile>) =>
  set({ ...state, profile: { ...state.profile, ...patch } })

/** Les réponses données avant de se connecter sont gardées, jamais celles d'une autre personne. */
export const openSession = (session: Session, profile: Profile | null = null) =>
  set({ session, profile: profile ?? (state.session ? EMPTY_PROFILE : state.profile) })
export const closeSession = () => set(initial)

/** Relie la personne connectée à son jumeau, ou l'en détache (null) en effaçant ses réponses. */
export function linkTwin(clientId: string | null) {
  if (state.session?.role !== 'client') return
  const session = { ...state.session, client_id: clientId }
  set({ session, profile: clientId ? state.profile : EMPTY_PROFILE })
}
