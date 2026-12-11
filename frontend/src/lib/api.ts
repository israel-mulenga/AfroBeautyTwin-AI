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
import {
  ingredientLabel,
  ingredientTerms,
  toClientProfile,
  toClientTwin,
  type Profile,
} from './profile'
import { listPurchases } from './purchases'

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
      return clientId
    } catch (error) {
      // Base remise à zéro : le jumeau n'existe plus, on le recrée
      if (!(error instanceof ApiError && error.status === 404)) throw error
    }
  }
  const created = await request<ClientTwinState>('POST', '/clients', { body })
  return created.client_id
}

export const placeOrder = (clientId: string, productId: string) =>
  request<Order>('POST', '/orders', {
    body: { client_id: clientId, items: [{ product_id: productId, qty: 1 }] },
  })

export const sendFeedback = (clientId: string, feedback: Feedback) =>
  request<Feedback>('POST', '/feedback', { body: { client_id: clientId, ...feedback } })

const fetchProducts = (signal: AbortSignal) => request<Product[]>('GET', '/products', { signal })
const fetchTwin = (clientId: string, signal: AbortSignal) =>
  request<ClientTwinState>('GET', `/twins/client/${clientId}`, { signal })

export async function fetchPurchases(clientId: string, signal: AbortSignal) {
  const [products, twin] = await Promise.all([fetchProducts(signal), fetchTwin(clientId, signal)])
  return { twin, purchases: listPurchases(products, twin) }
}

/** Explique un refus du moteur. C'est lui qui décide : ici on retrouve seulement le motif. */
function exclusionReason(product: Product, profile: Profile): string {
  if (product.stock <= 0) return 'en rupture de stock'
  const found = profile.avoid.filter((item) =>
    ingredientTerms(item).some((term) =>
      product.ingredients?.some((ingredient) => ingredient.toLowerCase().includes(term)),
    ),
  )
  if (found.length > 0) {
    return `contient un ingrédient à éviter : ${found.map(ingredientLabel).join(', ').toLowerCase()}`
  }
  return 'motif non précisé par le moteur'
}

export function buildSelection(
  products: Product[],
  ranking: Recommendation[],
  profile: Profile,
): Selection {
  const byId = new Map(products.map((product) => [product.id, product]))
  const eligible = new Set(ranking.map((r) => r.product_id))
  return {
    best: ranking.slice(0, BEST_COUNT).map((recommendation) => {
      const product = byId.get(recommendation.product_id)
      if (!product) throw new Error(`Produit ${recommendation.product_id} absent du catalogue`)
      return { recommendation, product }
    }),
    compared: products.length,
    excluded: products
      .filter((product) => !eligible.has(product.id))
      .map((product) => ({ product, reason: exclusionReason(product, profile) })),
  }
}

export async function fetchSelection(profile: Profile, signal: AbortSignal): Promise<Selection> {
  const products = await fetchProducts(signal)
  // On demande tout le classement : un produit absent a donc été écarté par le moteur
  const query = new URLSearchParams({
    w1: String(WEIGHTS.w1),
    w2: String(WEIGHTS.w2),
    w3: String(WEIGHTS.w3),
    k: String(Math.max(products.length, BEST_COUNT)),
  })
  const ranking = await request<Recommendation[]>('POST', `/recommendations?${query}`, {
    body: toClientTwin('local', profile),
    signal,
  })
  return buildSelection(products, ranking, profile)
}
