// Jumeau ouvert et réponses en cours de saisie. Gardés par onglet : deux personnes peuvent être ouvertes
// côte à côte. Rien d'autre n'est enregistré ici : le jumeau lui-même est dans l'API.
import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE, type Profile } from './profile'
import { readStored, writeStored } from './storage'

type State = {
  /** Prénom, vide tant que la personne ne l'a pas donné. */
  name: string
  /** Identifiant du jumeau dans l'API, null tant qu'il n'est pas créé. */
  clientId: string | null
  /** Réponses du questionnaire, pas encore envoyées si elles diffèrent du jumeau. */
  profile: Profile
}

const KEY = 'afrobeautytwin.jumeau'
const initial: State = { name: '', clientId: null, profile: EMPTY_PROFILE }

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

export const useProfile = () => useSyncExternalStore(subscribe, () => state)

export const updateProfile = (patch: Partial<Profile>) =>
  set({ ...state, profile: { ...state.profile, ...patch } })

/** Commence un nouveau jumeau. Les réponses déjà données sont gardées, jamais celles d'un jumeau ouvert. */
export const startTwin = (name: string) =>
  set({ name, clientId: null, profile: state.clientId ? EMPTY_PROFILE : state.profile })

// L'API n'a pas de comptes : on garde seulement l'identifiant des jumeaux déjà ouverts sur cet appareil
const DEVICE_KEY = 'afrobeautytwin.jumeaux'
const DEVICE_COUNT = 6

/** Le dernier ouvert en premier. */
export const deviceTwins = () => readStored<string[]>(DEVICE_KEY) ?? []

export function openTwin(clientId: string, name: string, profile: Profile) {
  set({ name, clientId, profile })
  writeStored(DEVICE_KEY, [clientId, ...deviceTwins().filter((id) => id !== clientId)].slice(0, DEVICE_COUNT))
}

/**
 * Ferme le jumeau ouvert dans cet onglet, avec les réponses en cours. Il reste proposé dans « Retrouver mon
 * jumeau » sur cet appareil : sans comptes dans l'API, rien d'autre ne le protège.
 */
export const closeTwin = () => set(initial)

/** Le jumeau n'existe plus dans l'API, par exemple après une remise à zéro de la base. */
export function forgetTwin(clientId: string) {
  writeStored(DEVICE_KEY, deviceTwins().filter((id) => id !== clientId))
  if (state.clientId === clientId) set(initial)
}
