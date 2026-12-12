// Jumeau ouvert et réponses en cours de saisie. Gardés par onglet : deux personnes peuvent être ouvertes
// côte à côte. Rien d'autre n'est enregistré ici : le jumeau lui-même est dans l'API.
import { useSyncExternalStore } from 'react'
import { EMPTY_PROFILE, type Profile } from './profile'
import { clearSession } from './session'
import { readStored, writeStored } from './storage'

type State = {
  /** Prénom, vide tant que la personne ne l'a pas donné. */
  name: string
  /** Adresse du compte en cours de création, vide une fois le jumeau ouvert. */
  email: string
  /** Identifiant du jumeau dans l'API, null tant qu'il n'est pas créé. */
  clientId: string | null
  /** Réponses du questionnaire, pas encore envoyées si elles diffèrent du jumeau. */
  profile: Profile
}

const KEY = 'afrobeautytwin.jumeau'
const initial: State = { name: '', email: '', clientId: null, profile: EMPTY_PROFILE }

let state: State = { ...initial, ...readStored<Partial<State>>(KEY, 'session') }
const listeners = new Set<() => void>()

// Le mot de passe choisi à l'inscription reste en mémoire jusqu'à la création du jumeau, jamais sur l'appareil
let password = ''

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
export function startTwin(name: string, email: string, chosen: string) {
  password = chosen
  set({ name, email, clientId: null, profile: state.clientId ? EMPTY_PROFILE : state.profile })
}

/** Identifiants à envoyer avec le nouveau jumeau. Null si la page a été rechargée depuis : le mot de passe est perdu. */
export const pendingAccount = () => (state.email && password ? { email: state.email, password } : null)

export function openTwin(clientId: string, name: string, profile: Profile) {
  password = ''
  set({ name, email: '', clientId, profile })
}

/** Ferme le jumeau ouvert dans cet onglet, avec les réponses en cours. Pour le rouvrir, il faut se reconnecter. */
export function closeTwin() {
  password = ''
  clearSession()
  set(initial)
}

/** Le jumeau n'existe plus dans l'API, par exemple après une remise à zéro de la base. */
export function forgetTwin(clientId: string) {
  if (state.clientId === clientId) closeTwin()
}
