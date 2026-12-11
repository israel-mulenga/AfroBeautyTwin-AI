// Copie du moteur backend/app/reco/engine.py, pour travailler sans l'API.
// Mêmes calculs et mêmes textes sans accents : toute évolution du moteur est à reporter ici.
import type { ClientTwin, Product, Recommendation, Weights } from '../lib/contract'

export type CatalogProduct = Product & {
  hair_types: string[]
  porosities: string[]
  tags: string[]
  warnings: string[]
}

const norm = (items: string[]) => items.map((item) => item.trim().toLowerCase())

const blockedIngredients = (client: ClientTwin) =>
  norm([...client.allergies, ...(client.disliked_ingredients ?? [])])

/** Motif d'exclusion, ou null si le produit peut être proposé. */
export function exclusion(client: ClientTwin, product: CatalogProduct): string | null {
  if (product.stock <= 0) return 'rupture de stock'
  const present = norm(product.ingredients ?? [])
  const bad = blockedIngredients(client).find((term) => present.some((item) => item.includes(term)))
  return bad ? `contient ${bad}` : null
}

const matches = (values: string[], wanted: string) =>
  values.includes('*') || norm(values).includes(wanted.trim().toLowerCase())

function compatibility(client: ClientTwin, product: CatalogProduct): [number, string[]] {
  const reasons: string[] = []
  const tags = norm(product.tags)
  let score = 0
  if (matches(product.hair_types, client.hair_type)) {
    score += 0.35
    reasons.push(`adapte aux cheveux ${client.hair_type}`)
  }
  if (matches(product.porosities, client.porosity)) {
    score += 0.25
    reasons.push(`convient a la porosite ${client.porosity}`)
  }
  const goals = norm(client.goals)
  const covered = goals.filter((goal) => tags.includes(goal)).sort()
  if (covered.length > 0) {
    score += (0.3 * covered.length) / goals.length
    reasons.push(`repond a vos objectifs : ${covered.join(', ')}`)
  }
  if (!client.sensitive_skin) {
    score += 0.1
  } else if (tags.includes('sans-parfum')) {
    score += 0.1
    reasons.push('sans parfum (peau sensible)')
  }
  // Ingrédients inconnus alors que la cliente a des exclusions : prudence
  if (product.ingredients === null && blockedIngredients(client).length > 0) score *= 0.5
  return [Math.min(score, 1), reasons]
}

function preferences(client: ClientTwin, product: CatalogProduct): [number, string[]] {
  const reasons: string[] = []
  let score = 0
  if (client.budget_max === null) {
    score += 0.6
  } else if (product.price <= client.budget_max) {
    score += 0.6
    reasons.push('dans votre budget')
  }
  if (!client.prefers_african_makers) {
    score += 0.4
  } else if (product.african_maker) {
    score += 0.4
    reasons.push('fabricant africain')
  }
  return [Math.min(score, 1), reasons]
}

const round = (value: number, digits: number) => Number(value.toFixed(digits))

export function recommend(
  client: ClientTwin,
  products: CatalogProduct[],
  { w1, w2, w3 }: Weights,
  k: number,
): Recommendation[] {
  return products
    .filter((product) => exclusion(client, product) === null)
    .map((product) => {
      const [m, compatibilityReasons] = compatibility(client, product)
      const [u, preferenceReasons] = preferences(client, product)
      const e = (product.evidence ?? 0) / 3
      const warnings = [...product.warnings]
      if (product.ingredients === null) warnings.push("liste d'ingredients non verifiee")
      if (product.evidence === null) warnings.push('niveau de preuve inconnu')
      return {
        product_id: product.id,
        name: product.name,
        score: round(w1 * m + w2 * e + w3 * u, 4),
        m: round(m, 3),
        e: round(e, 3),
        u: round(u, 3),
        reasons: [
          ...compatibilityReasons,
          ...(product.evidence === null ? [] : [`niveau de preuve ${product.evidence}/3`]),
          ...preferenceReasons,
        ],
        warnings,
      }
    })
    .sort((a, b) => b.score - a.score)
    .slice(0, k)
}
