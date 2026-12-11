// Faux serveur : il répond aux routes de docs/DESIGN_TWINS.md §8 que l'API ne sert pas encore.
// Comme dans le document, seul un événement modifie un jumeau. L'état est gardé dans le navigateur.
import {
  ApiError,
  type ClientEvent,
  type ClientProfile,
  type ClientTwin,
  type ClientTwinState,
  type CommercialTwinState,
  type Exclusion,
  type Feedback,
  type Order,
  type OrderItem,
  type Simulation,
  type TwinEvent,
  type Weights,
} from '../lib/contract'
import { readStored, writeStored } from '../lib/storage'
import catalog from './catalog.json'
import { exclusion, recommend, type CatalogProduct } from './engine'

type ClientRow = Omit<ClientTwinState, 'events'> & { feedback: Feedback[] }

type State = {
  stock: Record<string, number>
  clients: Record<string, ClientRow>
  orders: Order[]
  events: TwinEvent[]
}

const KEY = 'afrobeautytwin.mocks'
const LOW_STOCK = 5
const WEEK = 7 * 24 * 60 * 60 * 1000
const DEFAULT_WEIGHTS: Weights = { w1: 0.5, w2: 0.2, w3: 0.3 }

const initialState = (): State => ({
  stock: Object.fromEntries(catalog.map(({ id, stock }) => [id, stock])),
  clients: {},
  orders: [],
  events: [],
})

let memory = initialState()

export function resetMocks() {
  memory = initialState()
  writeStored(KEY, memory)
}

/* ---------- Lecture ---------- */

const productsOf = (state: State): CatalogProduct[] =>
  catalog.map((product) => ({ ...product, stock: state.stock[product.id] }))

function clientOf(state: State, id: string): ClientRow {
  const client = state.clients[id]
  if (!client) throw new ApiError(404, `cliente ${id} inconnue`)
  return client
}

function productOf(state: State, id: string): CatalogProduct {
  const product = productsOf(state).find((item) => item.id === id)
  if (!product) throw new ApiError(404, `produit ${id} inconnu`)
  return product
}

function readClientTwin(state: State, id: string): ClientTwinState {
  const { feedback: _, ...client } = clientOf(state, id)
  const events = state.events.filter(
    (event): event is ClientEvent => event.twin === 'client' && event.entity_id === id,
  )
  return { ...client, events }
}

function readCommercialTwin({ stock, orders }: State): CommercialTwinState {
  const recent = orders.filter(
    ({ status, created_at }) => status !== 'cancelled' && Date.now() - Date.parse(created_at) < WEEK,
  )
  return {
    inventory: Object.entries(stock).map(([product_id, quantity]) => {
      const sold = recent
        .flatMap(({ items }) => items)
        .filter((item) => item.product_id === product_id)
        .reduce((sum, { qty }) => sum + qty, 0)
      return {
        product_id,
        quantity,
        low_stock: quantity <= LOW_STOCK,
        sold_7_days: sold,
        days_left: sold > 0 ? quantity / (sold / 7) : null,
      }
    }),
    orders: orders.toReversed(),
  }
}

/* ---------- Écriture ---------- */

type NewEvent<E = TwinEvent> = E extends TwinEvent ? Omit<E, 'id' | 'created_at'> : never

function record(state: State, event: NewEvent): TwinEvent {
  const saved = { ...event, id: state.events.length + 1, created_at: new Date().toISOString() } as TwinEvent
  state.events.push(saved)
  return saved
}

/** Nouvelle version du jumeau, liée à l'événement qui l'a produite. */
function addVersion(client: ClientRow, event: TwinEvent) {
  client.version += 1
  client.versions.push({
    version: client.version,
    snapshot: { ...client.profile },
    event_id: event.id,
    created_at: event.created_at,
  })
}

function exclude(client: ClientRow, kind: Exclusion['kind'], values: string[], event: TwinEvent) {
  for (const value of values) {
    const known = client.exclusions.some((item) => item.kind === kind && item.value === value)
    if (!known) client.exclusions.push({ kind, value, source_event_id: event.id })
  }
}

function createClient(state: State, profile: ClientProfile): ClientTwinState {
  const id = `c${Object.keys(state.clients).length + 1}`
  const client: ClientRow = { client_id: id, version: 0, profile, exclusions: [], versions: [], feedback: [] }
  state.clients[id] = client
  const event = record(state, { twin: 'client', entity_id: id, type: 'profile_created', payload: profile })
  exclude(client, 'allergy', profile.allergies, event)
  addVersion(client, event)
  return readClientTwin(state, id)
}

function updateClient(state: State, id: string, changes: Partial<ClientProfile>): ClientTwinState {
  const client = clientOf(state, id)
  const payload = Object.fromEntries(
    Object.entries(changes).filter(
      ([key, value]) => JSON.stringify(value) !== JSON.stringify(client.profile[key as keyof ClientProfile]),
    ),
  ) as Partial<ClientProfile>
  if (Object.keys(payload).length === 0) return readClientTwin(state, id)

  const event = record(state, { twin: 'client', entity_id: id, type: 'profile_updated', payload })
  client.profile = { ...client.profile, ...payload }
  if (payload.allergies) {
    const { allergies } = payload
    client.exclusions = client.exclusions.filter(
      ({ kind, value }) => kind !== 'allergy' || allergies.includes(value),
    )
    exclude(client, 'allergy', allergies, event)
  }
  addVersion(client, event)
  return readClientTwin(state, id)
}

function placeOrder(state: State, { client_id, items }: { client_id: string; items: OrderItem[] }): Order {
  clientOf(state, client_id)
  const lines = items.map(({ product_id, qty }) => {
    const product = productOf(state, product_id)
    if (product.stock < qty) throw new ApiError(409, `stock insuffisant pour ${product_id}`)
    return { product_id, qty, unit_price: product.price }
  })

  // Tout est vérifié : la commande baisse le stock et alimente les deux jumeaux
  const order_id = `o${state.orders.length + 1}`
  for (const { product_id, qty } of lines) state.stock[product_id] -= qty
  const { created_at } = record(state, {
    twin: 'commercial',
    entity_id: 'salon',
    type: 'order_placed',
    payload: { order_id, client_id, items },
  })
  record(state, {
    twin: 'client',
    entity_id: client_id,
    type: 'purchase_recorded',
    payload: { order_id, product_ids: lines.map(({ product_id }) => product_id) },
  })
  const order: Order = {
    id: order_id,
    client_id,
    status: 'paid',
    total: lines.reduce((sum, { qty, unit_price }) => sum + qty * unit_price, 0),
    items: lines,
    created_at,
  }
  state.orders.push(order)
  return order
}

/** Règles du §5 : seule une irritation crée des exclusions. */
function submitFeedback(state: State, { client_id, ...feedback }: Feedback & { client_id: string }) {
  const client = clientOf(state, client_id)
  const { product_id, rating, irritation } = feedback
  const { ingredients } = productOf(state, product_id)
  if (!Number.isInteger(rating) || rating < 1 || rating > 5) {
    throw new ApiError(422, 'la note va de 1 à 5')
  }

  client.feedback.push(feedback)
  const event = record(state, {
    twin: 'client',
    entity_id: client_id,
    type: 'feedback_submitted',
    payload: { product_id, rating, irritation },
  })
  if (irritation) {
    // Un ingrédient présent dans un soin bien noté et bien supporté n'est pas suspect
    const trusted = client.feedback
      .filter((item) => item.rating >= 4 && !item.irritation)
      .flatMap((item) => productOf(state, item.product_id).ingredients ?? [])
    exclude(client, 'avoid_product', [product_id], event)
    exclude(client, 'avoid_ingredient', (ingredients ?? []).filter((item) => !trusted.includes(item)), event)
    addVersion(client, event)
  }
  return feedback
}

/* ---------- Simulation : sur une copie, rien n'est enregistré ---------- */

type SimulationRequest = {
  client_id: string
  set_stock?: Record<string, number>
  weights?: [number, number, number]
  budget_max?: number | null
}

function simulate(state: State, { client_id, set_stock, weights, budget_max }: SimulationRequest): Simulation {
  const { profile, exclusions } = clientOf(state, client_id)
  const valuesOf = (kind: Exclusion['kind']) =>
    exclusions.filter((item) => item.kind === kind).map(({ value }) => value)
  const client: ClientTwin = { ...profile, id: client_id, disliked_ingredients: valuesOf('avoid_ingredient') }
  const avoided = valuesOf('avoid_product')
  const products = productsOf(state).filter(({ id }) => !avoided.includes(id))

  const changedClient = budget_max === undefined ? client : { ...client, budget_max }
  const changedProducts = products.map((product) => ({
    ...product,
    stock: set_stock?.[product.id] ?? product.stock,
  }))
  const [w1, w2, w3] = weights ?? [DEFAULT_WEIGHTS.w1, DEFAULT_WEIGHTS.w2, DEFAULT_WEIGHTS.w3]

  return {
    before: recommend(client, products, DEFAULT_WEIGHTS, products.length),
    after: recommend(changedClient, changedProducts, { w1, w2, w3 }, products.length),
    changes: products.flatMap((product, i) => {
      const reason = exclusion(changedClient, changedProducts[i])
      return reason && !exclusion(client, product) ? [`${product.id} exclu : ${reason}`] : []
    }),
  }
}

/* ---------- Routes ---------- */

type Handler = (state: State, request: { id: string; query: URLSearchParams; body: never }) => unknown

const ROUTES: [method: string, path: RegExp, handler: Handler][] = [
  ['GET', /^\/products$/, (state) => productsOf(state)],
  [
    'POST',
    /^\/recommendations$/,
    (state, { query, body }) => {
      const read = (name: string, fallback: number) => Number(query.get(name) ?? fallback)
      const weights = {
        w1: read('w1', DEFAULT_WEIGHTS.w1),
        w2: read('w2', DEFAULT_WEIGHTS.w2),
        w3: read('w3', DEFAULT_WEIGHTS.w3),
      }
      return recommend(body, productsOf(state), weights, read('k', 3))
    },
  ],
  ['POST', /^\/clients$/, (state, { body }) => createClient(state, body)],
  ['PUT', /^\/clients\/([^/]+)\/profile$/, (state, { id, body }) => updateClient(state, id, body)],
  ['GET', /^\/twins\/client\/([^/]+)$/, (state, { id }) => readClientTwin(state, id)],
  ['GET', /^\/twins\/commercial$/, (state) => readCommercialTwin(state)],
  ['POST', /^\/orders$/, (state, { body }) => placeOrder(state, body)],
  ['POST', /^\/feedback$/, (state, { body }) => submitFeedback(state, body)],
  ['POST', /^\/simulate$/, (state, { body }) => simulate(state, body)],
]

export function handle(method: string, url: string, body?: unknown): unknown {
  const { pathname, searchParams } = new URL(url, 'http://mocks')
  for (const [verb, path, handler] of ROUTES) {
    const match = verb === method && path.exec(pathname)
    if (!match) continue
    // Copie de travail : si la requête échoue, rien n'est enregistré. Relue à chaque fois, car un
    // autre onglet a pu passer une commande.
    const state = structuredClone(readStored<State>(KEY) ?? memory)
    const response = structuredClone(
      handler(state, { id: match[1], query: searchParams, body: structuredClone(body) as never }),
    )
    if (method !== 'GET') {
      memory = state
      writeStored(KEY, state)
    }
    return response
  }
  throw new ApiError(404, `route inconnue : ${method} ${pathname}`)
}
