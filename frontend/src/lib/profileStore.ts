// Profil en cours, gardé sur l'appareil. À relier à POST /clients et PUT /clients/{id}/profile (tâche G4).
import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE, type Profile } from './profile'

type State = { profile: Profile; created: boolean }

const KEY = 'afrobeautytwin.profil'
const initial: State = { profile: EMPTY_PROFILE, created: false }

function load(): State {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY) ?? 'null')
    if (saved) return { profile: { ...EMPTY_PROFILE, ...saved.profile }, created: !!saved.created }
  } catch {
    // stockage indisponible ou illisible : on repart d'un profil vide
  }
  return initial
}

let state = load()
const listeners = new Set<() => void>()

function set(next: State) {
  state = next
  try {
    localStorage.setItem(KEY, JSON.stringify(state))
  } catch {
    // navigation privée : le profil reste valable pour cette visite
  }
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
