// Réponses en cours, gardées sur l'appareil, et identifiant du jumeau une fois qu'il est créé.
import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE, type Profile } from './profile'
import { readStored, writeStored } from './storage'

type State = { profile: Profile; clientId: string | null }

const KEY = 'afrobeautytwin.profil'
const initial: State = { profile: EMPTY_PROFILE, clientId: null }

function load(): State {
  const saved = readStored<Partial<State>>(KEY)
  return saved
    ? { profile: { ...EMPTY_PROFILE, ...saved.profile }, clientId: saved.clientId ?? null }
    : initial
}

let state = load()
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  writeStored(KEY, state)
  listeners.forEach((notify) => notify())
}

const subscribe = (notify: () => void) => {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useProfile() {
  const current = useSyncExternalStore(subscribe, () => state)
  return { ...current, created: current.clientId !== null }
}

export const updateProfile = (patch: Partial<Profile>) =>
  set({ ...state, profile: { ...state.profile, ...patch } })
export const markCreated = (clientId: string) => set({ ...state, clientId })
export const resetProfile = () => set(initial)
