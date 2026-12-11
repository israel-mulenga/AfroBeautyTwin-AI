// Appels à l'API FastAPI. Les routes qu'elle ne sert pas encore sont jouées par src/mocks.
import { handle } from '../mocks/server'
import {
  ApiError,
  type ClientSession,
  type ClientTwinState,
  type CommercialTwinState,
  type Feedback,
  type Order,
  type Product,
  type ProductSheet,
  type Recommendation,
  type Session,
  type Weights,
} from './contract'
import type { TwinView } from './history'
import {
  inciName,
  ingredientLabel,
  ingredientTerms,
  toClientProfile,
  toClientTwin,
  toProfile,
  type Goal,
  type Profile,
} from './profile'
import { listPurchases } from './purchases'
import { notifyTwinChange } from './twinChanges'

export type Selection = {
  best: { recommendation: Recommendation; product: Product }[]
  /** Nombre de produits du catalogue comparés. */
  compared: number
  excluded: ExcludedProduct[]
  /** Envies qu'aucun des meilleurs soins ne vise. */
  uncovered: Goal[]
}

export type ExcludedProduct = {
  product: Product
  motive: 'avis' | 'évité' | 'suspect' | 'rupture' | 'inconnu'
  /** Ingrédients en cause, quand c'est le motif. */
  detail: string | null
}

export const WEIGHTS: Weights = { w1: 0.5, w2: 0.2, w3: 0.3 }

const BASE = import.meta.env.VITE_API_URL ?? '/api'
const BEST_COUNT = 3

/**
 * Routes envoyées à la vraie API avec `npm run dev:api`. Ajouter ici chaque route livrée par le
 * backend. `/products` attend `/orders` : le stock affiché doit baisser après une commande.
 */
const SERVED = import.meta.env.MODE === 'api' ? ['POST /recommendations'] : []
const isServed = (method: string, path: string) =>
  SERVED.some((route) => `${method} ${path}`.startsWith(route))

/** Vrai tant que les commandes et les retours ne quittent pas le navigateur. */
export const SIMULATED = !isServed('POST', '/orders')

async function request<T>(
  method: 'GET' | 'POST' | 'PUT' | 'DELETE',
  path: string,
  { body, signal }: { body?: unknown; signal?: AbortSignal } = {},
): Promise<T> {
  if (!isServed(method, path)) return handle(method, path, body) as T
  const response = await fetch(BASE + path, {
    method,
    headers: body === undefined ? undefined : { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
    signal,
  })
  if (!response.ok) throw new ApiError(response.status, `${method} ${path} : réponse ${response.status}`)
  return response.json()
}

export const register = (name: string, code: string) =>
  request<Session>('POST', '/auth/register', { body: { name, code } })

type Credentials = { role: 'client'; name: string; code: string } | { role: 'salon'; code: string }

/** Ouvre une session, avec les réponses déjà enregistrées si la personne a un jumeau. */
export async function logIn(credentials: Credentials): Promise<{ session: Session; profile: Profile | null }> {
  const session = await request<Session>('POST', '/auth/login', { body: credentials })
  if (session.role !== 'client' || !session.client_id) return { session, profile: null }
  const twin = await request<ClientTwinState>('GET', `/twins/client/${session.client_id}`)
  return { session, profile: toProfile(twin.profile) }
}

/** Crée le jumeau, ou met à jour celui qui existe. Renvoie son identifiant. */
export async function saveTwin(
  { account_id, name, client_id: clientId }: ClientSession,
  profile: Profile,
): Promise<string> {
  const body = toClientProfile(profile)
  if (clientId) {
    await request('PUT', `/clients/${clientId}/profile`, { body })
    notifyTwinChange()
    return clientId
  }
  const created = await request<ClientTwinState>('POST', '/clients', {
    body: { ...body, display_name: name, account_id },
  })
  return created.client_id
}

/** Vrai si le compte ou le jumeau n'existe plus, par exemple après une remise à zéro. */
export const isGone = (error: unknown) => error instanceof ApiError && error.status === 404

export const eraseTwin = (clientId: string) => request<null>('DELETE', `/clients/${clientId}`)

export async function placeOrder(clientId: string, productId: string) {
  await request<Order>('POST', '/orders', {
    body: { client_id: clientId, items: [{ product_id: productId, qty: 1 }] },
  })
  notifyTwinChange()
}

export async function sendFeedback(clientId: string, feedback: Feedback) {
  await request<Feedback>('POST', '/feedback', { body: { client_id: clientId, ...feedback } })
  notifyTwinChange()
}

export const fetchProducts = (signal: AbortSignal) => request<Product[]>('GET', '/products', { signal })
const fetchTwin = (clientId: string, signal: AbortSignal) =>
  request<ClientTwinState>('GET', `/twins/client/${clientId}`, { signal })

export async function fetchTwinView(clientId: string, signal: AbortSignal): Promise<TwinView> {
  const [products, twin] = await Promise.all([fetchProducts(signal), fetchTwin(clientId, signal)])
  return { products, twin }
}

export type SalonView = { products: Product[]; salon: CommercialTwinState }

export async function fetchSalon(signal: AbortSignal): Promise<SalonView> {
  const [products, salon] = await Promise.all([
    fetchProducts(signal),
    request<CommercialTwinState>('GET', '/twins/commercial', { signal }),
  ])
  return { products, salon }
}

/** Met un article en rayon, ou modifie celui qui porte cet identifiant. */
export async function saveProduct(id: string | null, sheet: ProductSheet & { stock: number }): Promise<Product> {
  const saved = id
    ? await request<Product>('PUT', `/products/${id}`, { body: sheet })
    : await request<Product>('POST', '/products', { body: sheet })
  notifyTwinChange()
  return saved
}

export async function restock(productId: string, qty: number) {
  await request<Product>('POST', '/stock/restock', { body: { product_id: productId, qty } })
  notifyTwinChange()
}

export async function fetchPurchases(clientId: string, signal: AbortSignal) {
  const { products, twin } = await fetchTwinView(clientId, signal)
  return { twin, purchases: listPurchases(products, twin) }
}

/** Ce que le jumeau a appris des avis, en plus des réponses au questionnaire. */
type Learned = Pick<ClientTwinState, 'exclusions' | 'events'>

const isAvoided = ({ exclusions }: Learned, product: Product) =>
  exclusions.some(({ kind, value }) => kind === 'avoid_product' && value === product.id)

const suspectIngredients = ({ exclusions }: Learned) =>
  exclusions.filter(({ kind }) => kind === 'avoid_ingredient')

/** Explique un refus. C'est le moteur qui décide : ici on retrouve seulement le motif. */
function exclusionReason(product: Product, profile: Profile, learned: Learned): Omit<ExcludedProduct, 'product'> {
  if (isAvoided(learned, product)) return { motive: 'avis', detail: null }
  if (product.stock <= 0) return { motive: 'rupture', detail: null }

  const contains = (term: string) =>
    product.ingredients?.some((ingredient) => ingredient.toLowerCase().includes(term))
  const declared = profile.avoid.filter((item) => ingredientTerms(item).some(contains))
  if (declared.length > 0) {
    return { motive: 'évité', detail: declared.map(ingredientLabel).join(', ').toLowerCase() }
  }
  const suspects = suspectIngredients(learned).filter(({ value }) => contains(value))
  if (suspects.length > 0) {
    return { motive: 'suspect', detail: suspects.map(({ value }) => inciName(value)).join(', ') }
  }
  return { motive: 'inconnu', detail: null }
}

export function buildSelection(
  products: Product[],
  ranking: Recommendation[],
  profile: Profile,
  learned: Learned,
): Selection {
  const byId = new Map(products.map((product) => [product.id, product]))
  const ranked = ranking.map((recommendation) => {
    const product = byId.get(recommendation.product_id)
    if (!product) throw new Error(`Produit ${recommendation.product_id} absent du catalogue`)
    return { recommendation, product }
  })
  // Le moteur ne connaît pas encore les produits à éviter (tâche J6), et en mode « api » son stock
  // ne suit pas les commandes simulées : on applique ces deux règles dures ici.
  const eligible = ranked.filter(({ product }) => product.stock > 0 && !isAvoided(learned, product))
  const eligibleIds = new Set(eligible.map(({ product }) => product.id))
  const best = eligible.slice(0, BEST_COUNT)
  return {
    best,
    compared: products.length,
    excluded: products
      .filter(({ id }) => !eligibleIds.has(id))
      .map((product) => ({ product, ...exclusionReason(product, profile, learned) })),
    uncovered: profile.goals.filter((goal) => !best.some(({ product }) => product.tags.includes(goal))),
  }
}

export async function fetchSelection(
  clientId: string,
  profile: Profile,
  signal: AbortSignal,
): Promise<Selection> {
  const { products, twin } = await fetchTwinView(clientId, signal)
  // On demande tout le classement : un produit absent a donc été écarté par le moteur
  const query = new URLSearchParams({
    w1: String(WEIGHTS.w1),
    w2: String(WEIGHTS.w2),
    w3: String(WEIGHTS.w3),
    k: String(Math.max(products.length, BEST_COUNT)),
  })
  const ranking = await request<Recommendation[]>('POST', `/recommendations?${query}`, {
    body: {
      ...toClientTwin(clientId, profile),
      disliked_ingredients: suspectIngredients(twin).map(({ value }) => value),
    },
    signal,
  })
  return buildSelection(products, ranking, profile, twin)
}
