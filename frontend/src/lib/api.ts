// Appels à l'API FastAPI. Les routes qu'elle ne sert pas encore sont jouées par src/mocks.
import { handle } from '../mocks/server'
import {
  ApiError,
  type ClientTwinState,
  type Feedback,
  type Order,
  type Product,
  type Recommendation,
  type Weights,
} from './contract'
import { withAccents } from './french'
import type { TwinView } from './history'
import {
  inciLabel,
  ingredientLabel,
  ingredientTerms,
  toClientProfile,
  toClientTwin,
  type Profile,
} from './profile'
import { listPurchases } from './purchases'
import { notifyTwinChange } from './twinChanges'

export type Selection = {
  best: { recommendation: Recommendation; product: Product }[]
  /** Nombre de produits du catalogue comparés. */
  compared: number
  excluded: { product: Product; reason: string }[]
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
  method: 'GET' | 'POST' | 'PUT',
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

/** Crée le jumeau, ou met à jour celui qui existe. Renvoie son identifiant. */
export async function saveTwin(clientId: string | null, profile: Profile): Promise<string> {
  const body = toClientProfile(profile)
  if (clientId) {
    try {
      await request('PUT', `/clients/${clientId}/profile`, { body })
      notifyTwinChange()
      return clientId
    } catch (error) {
      // Base remise à zéro : le jumeau n'existe plus, on le recrée
      if (!(error instanceof ApiError && error.status === 404)) throw error
    }
  }
  const created = await request<ClientTwinState>('POST', '/clients', { body })
  return created.client_id
}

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

const fetchProducts = (signal: AbortSignal) => request<Product[]>('GET', '/products', { signal })
const fetchTwin = (clientId: string, signal: AbortSignal) =>
  request<ClientTwinState>('GET', `/twins/client/${clientId}`, { signal })

export async function fetchTwinView(clientId: string, signal: AbortSignal): Promise<TwinView> {
  const [products, twin] = await Promise.all([fetchProducts(signal), fetchTwin(clientId, signal)])
  return { products, twin }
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
function exclusionReason(product: Product, products: Product[], profile: Profile, learned: Learned): string {
  if (isAvoided(learned, product)) return 'suite à votre avis : irritation signalée'
  if (product.stock <= 0) return 'en rupture de stock'

  const contains = (term: string) =>
    product.ingredients?.some((ingredient) => ingredient.toLowerCase().includes(term))
  const declared = profile.avoid.filter((item) => ingredientTerms(item).some(contains))
  if (declared.length > 0) {
    return `contient un ingrédient à éviter : ${declared.map(ingredientLabel).join(', ').toLowerCase()}`
  }

  const suspects = suspectIngredients(learned).filter(({ value }) => contains(value))
  if (suspects.length > 0) {
    const source = learned.events.find(({ id }) => id === suspects[0].source_event_id)
    const origin =
      source?.type === 'feedback_submitted' &&
      products.find(({ id }) => id === source.payload.product_id)?.name
    const names = suspects.map(({ value }) => inciLabel(value)).join(', ')
    return `contient un ingrédient suspect depuis votre avis${origin ? ` sur « ${withAccents(origin)} »` : ''} : ${names}`
  }
  return 'motif non précisé par le moteur'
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
  return {
    best: eligible.slice(0, BEST_COUNT),
    compared: products.length,
    excluded: products
      .filter(({ id }) => !eligibleIds.has(id))
      .map((product) => ({ product, reason: exclusionReason(product, products, profile, learned) })),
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
