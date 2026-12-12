// Toutes les données viennent de l'API (dossier backend/). Ses réponses sont traduites ici vers les
// formes que lisent les écrans : si une route change, c'est le seul fichier à reprendre.
import {
  ApiError,
  type ApiCommercialTwin,
  type ApiDemand,
  type ApiFeedback,
  type ApiDemoExample,
  type ApiToken,
  type Supplier,
  type ApiEvent,
  type ApiOrder,
  type ApiRanking,
  type ApiSimulation,
  type ApiTwin,
  type ClientEvent,
  type ClientProfile,
  type ClientTwinState,
  type CommercialTwinState,
  type Feedback,
  type KnownIngredient,
  type OrderItem,
  type Product,
  type ProductSheet,
  type Recommendation,
  type Weights,
} from './contract'
import type { TwinView } from './history'
import { setIngredients, termId, termName } from './ingredients'
import { toClientProfile, toProfile, type Goal, type Profile } from './profile'
import { closeTwin } from './profileStore'
import { listPurchases } from './purchases'
import { clearSession, getSession, openSession } from './session'
import { notifyTwinChange } from './twinChanges'

const BASE = import.meta.env.VITE_API_URL ?? '/api'

async function request<T>(
  method: 'GET' | 'POST' | 'PUT',
  path: string,
  { body, signal }: { body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  const token = getSession()?.token
  const headers: Record<string, string> = {}
  if (body !== undefined) headers['Content-Type'] = 'application/json'
  if (token) headers.Authorization = `Bearer ${token}`
  const response = await fetch(BASE + path, { method, headers, body: JSON.stringify(body), signal })
  if (!response.ok) {
    const { error } = await response.json().catch(() => ({ error: null }))
    // Jeton refusé (expiré, ou base remise à zéro) : la personne doit se reconnecter
    if (response.status === 401 && token && !path.startsWith('/auth/')) closeTwin()
    throw new ApiError(response.status, `${method} ${path} : réponse ${response.status}`, error?.code ?? null)
  }
  return response.json()
}

/** Vrai si le jumeau n'existe plus, par exemple après une remise à zéro de la base. */
export const isGone = (error: unknown) => error instanceof ApiError && error.status === 404

/** Vrai si l'API lancée n'a pas cette route. */
export const isMissingRoute = (error: unknown) => error instanceof ApiError && error.status === 405

/** Vrai si l'adresse e-mail ou le mot de passe ne correspondent à aucun compte. */
export const isRefused = (error: unknown) => error instanceof ApiError && error.status === 401

/** Vrai si l'adresse e-mail a déjà un jumeau. */
export const isTaken = (error: unknown) => error instanceof ApiError && error.status === 409

/* ---------- Ingrédients et produits ---------- */

let ingredients: Promise<KnownIngredient[]> | null = null

/** Chargés une seule fois. Les textes de l'écran les lisent ensuite dans ingredients.ts. */
export function loadIngredients(): Promise<KnownIngredient[]> {
  ingredients ??= request<KnownIngredient[]>('GET', '/ingredients')
    .then((list) => {
      setIngredients(list)
      return list
    })
    .catch((error) => {
      ingredients = null
      throw error
    })
  return ingredients
}

const fetchProducts = (signal: AbortSignal) => request<Product[]>('GET', '/products', { signal })

/* ---------- Jumeau client ---------- */

const PROFILE_KEYS = [
  'hair_type',
  'porosity',
  'sensitive_skin',
  'allergies',
  'goals',
  'budget_max',
  'prefers_african_makers',
] as const

/** Seulement les réponses qui diffèrent. */
function changes(before: ClientProfile, after: ClientProfile): Partial<ClientProfile> {
  const changed = PROFILE_KEYS.filter((key) => JSON.stringify(before[key]) !== JSON.stringify(after[key]))
  return Object.fromEntries(changed.map((key) => [key, after[key]]))
}

/** Ceux d'une personne qui n'en a pas choisi. */
const DEFAULT_WEIGHTS: Weights = { w1: 0.5, w2: 0.2, w3: 0.3 }

const CLIENT_EVENTS = ['profile_created', 'profile_updated', 'purchase_recorded', 'feedback_submitted']

/** Complète les versions du jumeau, et garde dans chaque événement du profil ce qu'il a changé. */
export function toTwinState({ twin, versions }: ApiTwin, journal: ApiEvent[]): ClientTwinState {
  const { display_name: name, weights = DEFAULT_WEIGHTS, ...profile } = twin.profile
  const events = journal.filter(({ type }) => CLIENT_EVENTS.includes(type)).toReversed()

  // Les allergies d'une version se lisent dans l'événement qui l'a créée, ou dans une version d'avant
  let allergies: string[] = []
  const complete = versions.map(({ snapshot, ...version }) => {
    const declared = events.find(({ id }) => id === version.event_id)?.payload.allergies
    if (Array.isArray(declared)) allergies = [...new Set(declared.map(termId))].sort()
    const { hair_type, porosity, sensitive_skin, goals, budget_max, prefers_african_makers } = snapshot
    return {
      ...version,
      snapshot: { hair_type, porosity, sensitive_skin, allergies, goals, budget_max, prefers_african_makers },
    }
  })

  return {
    client_id: twin.client_id,
    name,
    version: twin.version,
    profile,
    weights,
    exclusions: twin.exclusions,
    versions: complete,
    events: events.map((event) => {
      const index = complete.findIndex(({ event_id }) => event_id === event.id)
      if (event.type === 'profile_created') return { ...event, payload: complete[index].snapshot } as ClientEvent
      if (event.type !== 'profile_updated') return event as ClientEvent
      return { ...event, payload: changes(complete[index - 1].snapshot, complete[index].snapshot) } as ClientEvent
    }),
  }
}

const readTwin = (clientId: string, signal?: AbortSignal) =>
  request<ApiTwin>('GET', `/twins/client/${clientId}`, { signal })

async function fetchTwin(clientId: string, signal: AbortSignal): Promise<ClientTwinState> {
  const [twin, journal] = await Promise.all([
    readTwin(clientId, signal),
    request<ApiEvent[]>('GET', `/events?twin=client&entity_id=${clientId}&limit=100`, { signal }),
    loadIngredients(),
  ])
  return toTwinState(twin, journal)
}

export async function fetchTwinView(clientId: string, signal: AbortSignal): Promise<TwinView> {
  const [products, twin, orders] = await Promise.all([
    fetchProducts(signal),
    fetchTwin(clientId, signal),
    request<ApiOrder[]>('GET', `/orders?client_id=${clientId}`, { signal }),
  ])
  return { products, twin, orders }
}

/* ---------- Comptes ---------- */

/** Adresse e-mail et mot de passe choisis à l'inscription. */
export type Account = { email: string; password: string }

/** Connecte le salon : un compte unique, avec son propre jeton. */
export async function salonLogIn({ email, password }: Account) {
  const reply = await request<ApiToken>('POST', '/auth/login', { body: { email, password } })
  if (reply.role !== 'salon') throw new ApiError(401, 'Compte de cliente', 'invalid_credentials')
  openSession({ token: reply.access_token, role: 'salon', clientId: null })
}

/** Déconnecte le salon. */
export const salonLogOut = clearSession

/**
 * Ouvre le jumeau du compte. L'API vérifie le mot de passe et renvoie l'identifiant du jumeau, ou 401 :
 * la réponse ne dit pas lequel des deux ne va pas.
 */
export async function logIn({ email, password }: Account) {
  const body = { email, password }
  const reply = await request<ApiToken>('POST', '/auth/login', { body })
  // Le compte du salon n'ouvre pas de jumeau
  if (reply.role !== 'client' || !reply.client_id) throw new ApiError(401, 'Compte du salon', 'invalid_credentials')
  const clientId = reply.client_id
  openSession({ token: reply.access_token, role: 'client', clientId })
  const { profile } = (await readTwin(clientId)).twin
  return { clientId, name: profile.display_name, profile: toProfile(profile) }
}

/**
 * Crée le jumeau, avec les identifiants de son compte, ou met à jour celui qui existe. Renvoie son
 * identifiant. L'API ajoute une version à chaque envoi : on n'envoie que ce qui a changé, et rien sinon.
 */
export async function saveTwin(
  clientId: string | null,
  name: string,
  profile: Profile,
  account?: Account,
): Promise<string> {
  const answers = toClientProfile(profile)
  if (!clientId) {
    const body = { ...answers, display_name: name, ...account }
    const reply = await request<ApiToken>('POST', '/auth/register', { body })
    openSession({ token: reply.access_token, role: 'client', clientId: reply.client_id })
    return reply.client_id!
  }
  const { profile: saved } = (await readTwin(clientId)).twin
  const before = { ...saved, allergies: saved.allergies.toSorted(), goals: saved.goals.toSorted() }
  const body = changes(before, answers)
  if (Object.keys(body).length > 0) {
    await request('PUT', `/clients/${clientId}/profile`, { body })
    notifyTwinChange()
  }
  return clientId
}

/* ---------- Commandes et avis ---------- */

export async function placeOrder(clientId: string, productId: string) {
  await request('POST', '/orders', {
    body: { client_id: clientId, items: [{ product_id: productId, qty: 1 }] },
  })
  notifyTwinChange()
}

/** Le stock est rendu au salon par l'API. */
export async function cancelOrder(orderId: string) {
  await request('POST', `/orders/${orderId}/cancel`)
  notifyTwinChange()
}

export async function sendFeedback(clientId: string, feedback: Feedback) {
  await request('POST', '/feedback', { body: { client_id: clientId, ...feedback } })
  notifyTwinChange()
}

export async function fetchPurchases(clientId: string, signal: AbortSignal) {
  const view = await fetchTwinView(clientId, signal)
  return { twin: view.twin, purchases: listPurchases(view), orders: view.orders, products: view.products }
}

/* ---------- Recommandations ---------- */

export type Selection = {
  weights: Weights
  best: { recommendation: Recommendation; product: Product }[]
  /** Nombre de produits du catalogue comparés. */
  compared: number
  excluded: ExcludedProduct[]
  /** Envies qu'aucun des meilleurs soins ne vise. */
  uncovered: Goal[]
}

export type ExcludedProduct = {
  id: string
  name: string
  motive: 'avis' | 'évité' | 'suspect' | 'rupture'
  /** Ingrédient en cause, quand c'est le motif. */
  detail: string | null
}

/** « Contient parfum (linalool) » : l'ingrédient évité, puis celui trouvé sur l'étiquette. Majuscule ou non. */
const CONTAINS = /^contient (.+?)(?: \((.+)\))?$/i

/** Le moteur décide ; on retrouve seulement si l'ingrédient vient du questionnaire ou d'un avis. */
export function toExcluded({ product_id, name, reason, code }: ApiRanking['excluded'][number], profile: Profile): ExcludedProduct {
  const product = { id: product_id, name }
  if (code === 'out_of_stock') return { ...product, motive: 'rupture', detail: null }
  if (code === 'avoid_product') return { ...product, motive: 'avis', detail: null }
  const [, term, found] = CONTAINS.exec(reason) ?? []
  const motive = term && !profile.avoid.includes(termId(term)) ? 'suspect' : 'évité'
  if (!term) return { ...product, motive, detail: null }
  const label = termName(term)
  return { ...product, motive, detail: found && termName(found) !== label ? `${label} (${termName(found)})` : label }
}

export function toSelection(products: Product[], ranking: ApiRanking, profile: Profile): Selection {
  const best = ranking.recommendations.map((recommendation) => {
    const product = products.find(({ id }) => id === recommendation.product_id)
    if (!product) throw new Error(`Produit ${recommendation.product_id} absent du catalogue`)
    return { recommendation, product }
  })
  return {
    weights: ranking.weights,
    best,
    compared: ranking.compared,
    excluded: ranking.excluded.map((item) => toExcluded(item, profile)),
    uncovered: profile.goals.filter((goal) => !best.some(({ product }) => product.tags.includes(goal))),
  }
}

/** Les `count` meilleurs soins de cette personne, et tous ceux que le moteur écarte. */
export async function fetchSelection(clientId: string, signal: AbortSignal, count = 3) {
  const [products, ranking, { twin }] = await Promise.all([
    fetchProducts(signal),
    request<ApiRanking>('GET', `/clients/${clientId}/recommendations?k=${count}`, { signal }),
    readTwin(clientId, signal),
    loadIngredients(),
  ])
  const profile = toProfile(twin.profile)
  return { name: twin.profile.display_name, profile, products, selection: toSelection(products, ranking, profile) }
}

/** L'exemple public d'Aïcha, cliente fictive : son profil et son classement le plus long (20 au plus). */
export async function fetchExample(signal: AbortSignal) {
  const [products, example] = await Promise.all([
    fetchProducts(signal),
    request<ApiDemoExample>('GET', '/demo/example', { signal }),
    loadIngredients(),
  ])
  const profile = toProfile(example.profile)
  return {
    name: example.profile.display_name,
    profile,
    products,
    selection: toSelection(products, example.ranking, profile),
  }
}

/* ---------- Simulation « et si ? » ---------- */

export type WhatIf = {
  /** Produits supposés épuisés. */
  soldOut: string[]
  /** null = inchangé. */
  weights: Weights | null
  budget: number | null
}

/** Classement de cette personne si les choses changeaient. L'API calcule sur une copie : rien n'est enregistré. */
export async function simulate(clientId: string, { soldOut, weights, budget }: WhatIf, signal: AbortSignal) {
  const { after } = await request<ApiSimulation>('POST', '/simulate', {
    signal,
    body: {
      client_id: clientId,
      set_stock: Object.fromEntries(soldOut.map((id) => [id, 0])),
      weights,
      set_profile: budget === null ? null : { budget_max: budget },
    },
  })
  return after.recommendations
}

/* ---------- Jumeau commercial ---------- */

export type SalonView = {
  products: Product[]
  salon: CommercialTwinState
  /** Toutes les commandes, de la plus récente à la plus ancienne. */
  orders: ApiOrder[]
  /** Tous les avis des clientes, le plus récent d'abord. */
  feedback: ApiFeedback[]
  /** Ce que les jumeaux clients attendent, face au stock. */
  demand: ApiDemand
  suppliers: Supplier[]
  /** Faux tant que l'API n'a pas de route pour enregistrer un article. */
  canSaveProducts: boolean
}

let savingRoute: Promise<boolean> | null = null

/** L'API décrit ses routes : on sait avant d'ouvrir la fiche si elle pourra être enregistrée. */
function hasSavingRoute(): Promise<boolean> {
  savingRoute ??= request<{ paths: Record<string, object> }>('GET', '/openapi.json')
    .then(({ paths }) => 'post' in (paths['/products'] ?? {}) && 'put' in (paths['/products/{product_id}'] ?? {}))
    .catch((error) => {
      console.error(error)
      savingRoute = null
      return true // dans le doute, on laisse essayer : un refus sera dit au moment d'enregistrer
    })
  return savingRoute
}

const clientNames = new Map<string, Promise<string>>()

/** Les commandes ne donnent que l'identifiant de la personne : on lit son prénom une seule fois. */
function readName(clientId: string): Promise<string> {
  const known = clientNames.get(clientId)
  if (known) return known
  const name = readTwin(clientId)
    .then(({ twin }) => twin.profile.display_name)
    .catch((error) => {
      console.error(error)
      clientNames.delete(clientId)
      return 'Cliente'
    })
  clientNames.set(clientId, name)
  return name
}

const WEEK_MS = 7 * 24 * 60 * 60 * 1000

/** Commandes annulées exclues, comme dans les ventes comptées par l'API. Arrondi au centime. */
function weekIncome(orders: ApiOrder[]): number {
  const since = Date.now() - WEEK_MS
  const recent = orders.filter(({ status, created_at }) => status !== 'cancelled' && Date.parse(created_at) >= since)
  return Math.round(recent.reduce((sum, { total }) => sum + total, 0) * 100) / 100
}

export async function fetchSalon(signal: AbortSignal): Promise<SalonView> {
  const [products, salon, orders, demand, feedback, suppliers, canSaveProducts] = await Promise.all([
    fetchProducts(signal),
    request<ApiCommercialTwin>('GET', '/twins/commercial', { signal }),
    request<ApiOrder[]>('GET', '/orders', { signal }),
    request<ApiDemand>('GET', '/salon/demand', { signal }),
    request<ApiFeedback[]>('GET', '/salon/feedback', { signal }),
    request<Supplier[]>('GET', '/suppliers', { signal }),
    hasSavingRoute(),
    loadIngredients(),
  ])
  const items = new Map<string, OrderItem[]>(orders.map((order) => [order.order_id, order.items]))
  const recent_orders = await Promise.all(
    salon.recent_orders.map(async (order) => ({
      ...order,
      client_name: await readName(order.client_id),
      items: items.get(order.order_id) ?? [],
    })),
  )
  return { products, orders, demand, feedback, suppliers, canSaveProducts, salon: { ...salon, recent_orders, income_7d: weekIncome(orders) } }
}

/** Met un article en rayon, ou modifie celui qui porte cet identifiant. */
export async function saveProduct(id: string | null, sheet: ProductSheet): Promise<Product> {
  const saved = id
    ? await request<Product>('PUT', `/products/${id}`, { body: sheet })
    : await request<Product>('POST', '/products', { body: sheet })
  notifyTwinChange()
  return saved
}

/** Sans fournisseur précisé, le stock arrive de celui de l'article. */
export async function restock(productId: string, qty: number, supplierId?: number) {
  await request('POST', '/stock/restock', {
    body: supplierId === undefined ? { product_id: productId, qty } : { product_id: productId, qty, supplier_id: supplierId },
  })
  notifyTwinChange()
}

/** Le salon prépare puis livre une commande, une étape à la fois. La cliente le voit dans ses achats. */
export async function advanceOrder(orderId: string, status: 'prepared' | 'delivered') {
  await request('POST', `/orders/${orderId}/status`, { body: { status } })
  notifyTwinChange()
}

/** Enregistre les poids du score dans le profil : ils deviennent ceux de ses recommandations. */
export async function saveWeights(clientId: string, weights: Weights) {
  await request('PUT', `/clients/${clientId}/profile`, { body: { weights } })
  notifyTwinChange()
}
