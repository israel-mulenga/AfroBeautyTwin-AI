// Profil en cours, gardé sur l'appareil. À relier à POST /clients et PUT /clients/{id}/profile (tâche G4).
import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE, type Profile } from './profile'
import { readStored, writeStored } from './storage'

type State = { profile: Profile; created: boolean }

const KEY = 'afrobeautytwin.profil'
const initial: State = { profile: EMPTY_PROFILE, created: false }

function load(): State {
  const saved = readStored<Partial<State>>(KEY)
  return saved ? { profile: { ...EMPTY_PROFILE, ...saved.profile }, created: !!saved.created } : initial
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

export const useProfile = () => useSyncExternalStore(subscribe, () => state)
export const updateProfile = (patch: Partial<Profile>) =>
  set({ ...state, profile: { ...state.profile, ...patch } })
export const markCreated = () => set({ ...state, created: true })
export const resetProfile = () => set(initial)
