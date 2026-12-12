// Formes renvoyées par l'API (backend/app/shemas), et celles que lisent les écrans.

/* ---------- Réponses de l'API ---------- */

/** GET /ingredients : ce que le moteur sait écarter. */
export type KnownIngredient = {
  id: string
  label: string
  /** Noms possibles sur une étiquette. */
  terms: string[]
}

/** GET /products */
export type Product = {
  id: string
  name: string
  category: string
  price: number
  stock: number
  /** ["*"] = tous. */
  hair_types: string[]
  /** ["*"] = toutes. */
  porosities: string[]
  tags: string[]
  /** null = liste inconnue, à ne jamais présenter comme « sans risque ». */
  ingredients: string[] | null
  /** Niveau de preuve de 0 à 3, null = inconnu. */
  evidence: number | null
  african_maker: boolean
  warnings: string[]
}

/** POST /products et PUT /products/{id}. Pour un article déjà en rayon, sans `stock` le stock ne change pas. */
export type ProductSheet = Omit<Product, 'id' | 'stock'> & { stock?: number }

export type ClientProfile = {
  hair_type: string
  porosity: string
  sensitive_skin: boolean
  /** Identifiants de GET /ingredients. */
  allergies: string[]
  goals: string[]
  budget_max: number | null
  prefers_african_makers: boolean
}

export type Exclusion = {
  kind: 'allergy' | 'avoid_ingredient' | 'avoid_product'
  /** Ingrédient en minuscules, ou identifiant du produit. */
  value: string
  source_event_id: number
}

/** GET /twins/client/{id}. Les instantanés ne portent pas les allergies. */
export type ApiTwin = {
  twin: {
    client_id: string
    version: number
    /** `weights` : poids du score choisis par la personne, leur somme fait 1. */
    profile: ClientProfile & { display_name: string; weights?: Weights }
    exclusions: Exclusion[]
  }
  versions: {
    version: number
    snapshot: Omit<ClientProfile, 'allergies'>
    event_id: number
    created_at: string
  }[]
}

/** GET /events, du plus récent au plus ancien. */
export type ApiEvent = { id: number; type: string; payload: Record<string, unknown>; created_at: string }

/** Poids du score R = w1·M + w2·E + w3·U. */
export type Weights = { w1: number; w2: number; w3: number }

export type Recommendation = {
  product_id: string
  name: string
  score: number
  m: number
  e: number
  u: number
  reasons: string[]
  warnings: string[]
  /** Un autre soin a exactement le même score : l’ordre vient du niveau de preuve, puis du prix. */
  tied?: boolean
}

/** GET /clients/{id}/recommendations */
export type ApiRanking = {
  weights: Weights
  compared: number
  recommendations: Recommendation[]
  excluded: {
    product_id: string
    name: string
    /** « contient parfum », ou « contient parfum (linalool) » quand un composé proche est en cause. */
    reason: string
    code: 'out_of_stock' | 'allergen' | 'avoid_ingredient' | 'avoid_product'
  }[]
}

/** POST /simulate : les classements avant et après, calculés en mémoire, sans rien enregistrer. */
export type ApiSimulation = Record<'before' | 'after', Pick<ApiRanking, 'recommendations' | 'excluded'>>

export type OrderItem = { product_id: string; qty: number }

/** GET /orders */
export type ApiOrder = {
  order_id: string
  client_id: string
  status: 'paid' | 'prepared' | 'delivered' | 'cancelled'
  total: number
  created_at: string
  /** Prénom de la cliente. */
  client_name?: string
  items: (OrderItem & { unit_price: number; product_name?: string })[]
}

/** GET /twins/commercial */
export type ApiCommercialTwin = {
  inventory: {
    product_id: string
    name: string
    price: number
    quantity: number
    low_stock_threshold: number
    low_stock: boolean
    sales_7d: number
    /** null = aucune vente récente, durée impossible à estimer. */
    days_of_stock: number | null
    supplier_id?: number | null
    supplier_name?: string | null
    supplier_is_african?: boolean | null
    lead_time_days?: number | null
    feedback_count?: number
    irritation_count?: number
    /** null = aucun avis. */
    avg_rating?: number | null
    /** Au moins deux irritations signalées. */
    irritation_alert?: boolean
  }[]
  /** Les 15 dernières, de la plus récente à la plus ancienne. */
  recent_orders: Omit<ApiOrder, 'items'>[]
  low_stock_count: number
  /** Part des ventes de 7 jours venant de fabricants africains, null sans vente. */
  african_share_7d?: number | null
}

/** GET /salon/demand : ce que les jumeaux clients attendent, face au stock. */
export type ApiDemand = {
  clients: number
  lines: {
    product_id: string
    name: string
    /** Clientes qui ont ce soin dans leurs trois premiers. */
    wanted_by: number
    /** Clientes qui l'auraient eu sans la rupture de stock. */
    lost_to_stock_out: number
    stock: number
    low_stock: boolean
    lead_time_days: number | null
  }[]
}

/** GET /demo/example : public, le profil d'Aïcha (fictive) et ses soins. */
export type ApiDemoExample = { profile: ClientProfile & { display_name: string }; ranking: ApiRanking }

/** GET /salon/feedback */
export type ApiFeedback = {
  feedback_id: number
  client_name: string
  product_id: string
  product_name: string
  /** De 1 à 5. */
  rating: number
  irritation: boolean
  comment: string | null
  created_at: string
}

/** GET /suppliers */
export type Supplier = { id: number; name: string; country: string; is_african: boolean; lead_time_days: number }

/** POST /auth/login et POST /auth/register */
export type ApiToken = { access_token: string; role: 'client' | 'salon'; client_id: string | null; expires_in: number }

/** POST /feedback */
export type Feedback = {
  product_id: string
  /** De 1 à 5. */
  rating: number
  irritation: boolean
  comment?: string
  /** Commande par laquelle le produit a été acheté. */
  order_id?: string
}

export class ApiError extends Error {
  status: number
  /** Code d'erreur de l'API (« email_taken », « invalid_transition »…), quand elle en donne un. */
  code: string | null

  constructor(status: number, message: string, code: string | null = null) {
    super(message)
    this.status = status
    this.code = code
  }
}

/* ---------- Formes lues par les écrans ---------- */

type EventOf<Type, Payload> = { id: number; type: Type; payload: Payload; created_at: string }

export type ClientEvent =
  | EventOf<'profile_created', ClientProfile>
  /** Seulement les réponses changées. */
  | EventOf<'profile_updated', Partial<ClientProfile>>
  | EventOf<'purchase_recorded', { order_id: string; product_ids: string[] }>
  | EventOf<'feedback_submitted', Omit<Feedback, 'comment' | 'order_id'>>

/** Jumeau client, avec ses versions complètes et son journal dans l'ordre. */
export type ClientTwinState = {
  client_id: string
  name: string
  version: number
  profile: ClientProfile
  /** Poids du score choisis par la personne. */
  weights: Weights
  exclusions: Exclusion[]
  versions: { version: number; snapshot: ClientProfile; event_id: number; created_at: string }[]
  events: ClientEvent[]
}

/** Jumeau commercial, avec le prénom et le contenu de chaque commande. */
export type CommercialTwinState = Omit<ApiCommercialTwin, 'recent_orders'> & {
  /** Ce qui a été payé en 7 jours, même si un prix a changé depuis. */
  income_7d: number
  recent_orders: (Omit<ApiOrder, 'items'> & { client_name: string; items: OrderItem[] })[]
}
