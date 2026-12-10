// Appels à l'API FastAPI. Types recopiés de backend/app/reco/models.py en attendant le contrat OpenAPI (tâche G1).
import { ingredientLabel, ingredientTerms, toClientTwin, type Profile } from './profile'

export type Product = {
  id: string
  name: string
  category: string
  price: number
  stock: number
  /** null = liste inconnue, à ne jamais présenter comme « sans risque ». */
  ingredients: string[] | null
  /** Niveau de preuve de 0 à 3, null = inconnu. */
  evidence: number | null
  african_maker: boolean
}

export type Recommendation = {
  product_id: string
  name: string
  score: number
  m: number
  e: number
  u: number
  reasons: string[]
  warnings: string[]
}

export type Selection = {
  best: { recommendation: Recommendation; product: Product }[]
  /** Nombre de produits du catalogue comparés. */
  compared: number
  excluded: { product: Product; reason: string }[]
}

/** Poids du score R = w1·M + w2·E + w3·U. */
export const WEIGHTS = { w1: 0.5, w2: 0.2, w3: 0.3 }

const BASE = import.meta.env.VITE_API_URL ?? '/api'
const BEST_COUNT = 3

async function request<T>(path: string, init: RequestInit): Promise<T> {
  const response = await fetch(BASE + path, init)
  if (!response.ok) throw new Error(`${path} : réponse ${response.status}`)
  return response.json()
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
  const products = await request<Product[]>('/products', { signal })
  // On demande tout le classement : un produit absent a donc été écarté par le moteur
  const query = new URLSearchParams({
    w1: String(WEIGHTS.w1),
    w2: String(WEIGHTS.w2),
    w3: String(WEIGHTS.w3),
    k: String(Math.max(products.length, BEST_COUNT)),
  })
  const ranking = await request<Recommendation[]>(`/recommendations?${query}`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(toClientTwin('local', profile)),
    signal,
  })
  return buildSelection(products, ranking, profile)
}
