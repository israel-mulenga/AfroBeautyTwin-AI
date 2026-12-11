// Formes échangées avec l'API, d'après docs/DESIGN_TWINS.md (§3, §4 et §8) et backend/app/reco/models.py.
// À remplacer par les types générés quand openapi.json sera publié (tâche G1).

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
  /** Bienfaits visés : « hydratation », « sans-parfum »… */
  tags: string[]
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

/** Poids du score R = w1·M + w2·E + w3·U. */
export type Weights = { w1: number; w2: number; w3: number }

export type ClientProfile = {
  hair_type: string
  porosity: string
  sensitive_skin: boolean
  allergies: string[]
  goals: string[]
  budget_max: number | null
  prefers_african_makers: boolean
}

/** Entrée du moteur de recommandation. */
export type ClientTwin = ClientProfile & {
  id: string
  /** Ingrédients suspects appris par les retours. */
  disliked_ingredients?: string[]
}

export type Exclusion = {
  kind: 'allergy' | 'avoid_ingredient' | 'avoid_product'
  /** Ingrédient en minuscules, ou identifiant du produit. */
  value: string
  source_event_id: number
}

export type Feedback = {
  product_id: string
  /** De 1 à 5. */
  rating: number
  irritation: boolean
  comment?: string
}

type EventOf<Twin, Type, Payload> = {
  id: number
  twin: Twin
  entity_id: string
  type: Type
  payload: Payload
  created_at: string
}

export type ClientEvent =
  | EventOf<'client', 'profile_created', ClientProfile>
  | EventOf<'client', 'profile_updated', Partial<ClientProfile>>
  | EventOf<'client', 'purchase_recorded', { order_id: string; product_ids: string[] }>
  | EventOf<'client', 'feedback_submitted', Omit<Feedback, 'comment'>>

export type OrderItem = { product_id: string; qty: number }

export type CommercialEvent = EventOf<
  'commercial',
  'order_placed',
  { order_id: string; client_id: string; items: OrderItem[] }
>

export type TwinEvent = ClientEvent | CommercialEvent

/** Réponse de GET /twins/client/{id}. */
export type ClientTwinState = {
  client_id: string
  version: number
  profile: ClientProfile
  exclusions: Exclusion[]
  versions: { version: number; snapshot: ClientProfile; event_id: number; created_at: string }[]
  events: ClientEvent[]
}

export type Order = {
  id: string
  client_id: string
  status: 'paid' | 'prepared' | 'delivered' | 'cancelled'
  total: number
  items: (OrderItem & { unit_price: number })[]
  created_at: string
}

/** Réponse de GET /twins/commercial. */
export type CommercialTwinState = {
  inventory: {
    product_id: string
    quantity: number
    low_stock: boolean
    sold_7_days: number
    /** null = aucune vente récente, durée impossible à estimer. */
    days_left: number | null
  }[]
  orders: Order[]
}

/** Réponse de POST /simulate. */
export type Simulation = { before: Recommendation[]; after: Recommendation[]; changes: string[] }

export class ApiError extends Error {
  status: number

  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}
