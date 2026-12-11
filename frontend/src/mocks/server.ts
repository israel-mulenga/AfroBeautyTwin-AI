// Faux serveur : il répond aux routes de docs/DESIGN_TWINS.md §8 que l'API ne sert pas encore, et à
// celles que le front demande en plus (connexion, articles du salon, effacement d'un jumeau).
// Comme dans le document, seul un événement modifie un jumeau. L'état est gardé dans le navigateur.
import {
  ApiError,
  type ClientEvent,
  type ClientProfile,
  type ClientSession,
  type ClientTwin,
  type ClientTwinState,
  type CommercialTwinState,
  type Exclusion,
  type Feedback,
  type Order,
  type OrderItem,
  type Product,
  type ProductSheet,
  type Session,
  type Simulation,
  type TwinEvent,
  type Weights,
} from '../lib/contract'
import { readStored, writeStored } from '../lib/storage'
import catalog from './catalog.json'
import { exclusion, recommend } from './engine'

type ClientRow = Omit<ClientTwinState, 'events'> & { name: string; feedback: Feedback[] }

/** Le code est gardé en clair : c'est une démonstration. La vraie vérification revient au backend. */
type Account = { id: string; name: string; code: string; client_id: string | null }

type State = {
  accounts: Account[]
  products: (ProductSheet & { id: string })[]
  stock: Record<string, number>
  clients: Record<string, ClientRow>
  orders: Order[]
  events: TwinEvent[]
  /** Derniers numéros attribués : un numéro effacé n'est jamais réutilisé. */
  last: { client: number; event: number }
}

/** À changer quand la forme de l'état change, pour ne pas relire un ancien état. */
export const MOCKS_KEY = 'afrobeautytwin.mocks.2'
export const SALON_DEMO_CODE = '2026'
const LOW_STOCK = 5
const RECENT_ORDERS = 15
const WEEK = 7 * 24 * 60 * 60 * 1000
const DEFAULT_WEIGHTS: Weights = { w1: 0.5, w2: 0.2, w3: 0.3 }

const initialState = (): State => ({
  accounts: [],
  products: catalog.map(({ stock: _stock, ...product }) => product),
  stock: Object.fromEntries(catalog.map(({ id, stock }) => [id, stock])),
  clients: {},
  orders: [],
  events: [],
  last: { client: 0, event: 0 },
})

let memory = initialState()

export function resetMocks() {
  memory = initialState()
  writeStored(MOCKS_KEY, memory)
}

/* ---------- Connexion ---------- */

/** « Aïcha » et « aicha » désignent la même personne. */
const sameName = (a: string, b: string) =>
  a.trim().localeCompare(b.trim(), 'fr', { sensitivity: 'base' }) === 0

const sessionOf = ({ id, name, client_id }: Account): ClientSession => ({
  role: 'client',
  account_id: id,
  name,
  client_id,
})

function register(state: State, { name, code }: { name: string; code: string }): Session {
  if (name.trim().length < 2 || !/^\d{4}$/.test(code)) throw new ApiError(422, 'prénom ou code invalide')
  if (state.accounts.some((account) => sameName(account.name, name))) {
    throw new ApiError(409, 'prénom déjà utilisé')
  }
  const account = { id: `a${state.accounts.length + 1}`, name: name.trim(), code, client_id: null }
  state.accounts.push(account)
  return sessionOf(account)
}

type Credentials = { role: 'client'; name: string; code: string } | { role: 'salon'; code: string }

function logIn(state: State, credentials: Credentials): Session {
  if (credentials.role === 'salon') {
    if (credentials.code === SALON_DEMO_CODE) return { role: 'salon' }
  } else {
    const account = state.accounts.find(({ name }) => sameName(name, credentials.name))
    if (account && account.code === credentials.code) return sessionOf(account)
  }
  throw new ApiError(401, 'identifiants incorrects')
}

/* ---------- Lecture ---------- */

const productsOf = (state: State): Product[] =>
  state.products.map((product) => ({ ...product, stock: state.stock[product.id] }))

function clientOf(state: State, id: string): ClientRow {
  const client = state.clients[id]
  if (!client) throw new ApiError(404, `cliente ${id} inconnue`)
  return client
}

function productOf(state: State, id: string): Product {
  const product = productsOf(state).find((item) => item.id === id)
  if (!product) throw new ApiError(404, `produit ${id} inconnu`)
  return product
}

function readClientTwin(state: State, id: string): ClientTwinState {
  const { feedback: _feedback, name: _name, ...client } = clientOf(state, id)
  const events = state.events.filter(
    (event): event is ClientEvent => event.twin === 'client' && event.entity_id === id,
  )
  return { ...client, events }
}

function readCommercialTwin({ products, stock, orders, clients }: State): CommercialTwinState {
  const recent = orders.filter(
    ({ status, created_at }) => status !== 'cancelled' && Date.now() - Date.parse(created_at) < WEEK,
  )
  const inventory = products.map(({ id, name, price }) => {
    const quantity = stock[id]
    const sales_7d = recent
      .flatMap(({ items }) => items)
      .filter((item) => item.product_id === id)
      .reduce((sum, { qty }) => sum + qty, 0)
    return {
      product_id: id,
      name,
      price,
      quantity,
      low_stock_threshold: LOW_STOCK,
      low_stock: quantity <= LOW_STOCK,
      sales_7d,
      days_of_stock: sales_7d > 0 ? Math.round((quantity / (sales_7d / 7)) * 10) / 10 : null,
    }
  })
  return {
    inventory,
    recent_orders: orders
      .toReversed()
      .slice(0, RECENT_ORDERS)
      .map(({ id, client_id, status, total, created_at, items }) => ({
        order_id: id,
        client_id,
        status,
        total,
        created_at,
        client_name: clients[client_id]?.name ?? 'Compte effacé',
        items: items.map(({ product_id, qty }) => ({ product_id, qty })),
      })),
    low_stock_count: inventory.filter(({ low_stock }) => low_stock).length,
  }
}

/* ---------- Écriture ---------- */

type NewEvent<E = TwinEvent> = E extends TwinEvent ? Omit<E, 'id' | 'created_at'> : never

function record(state: State, event: NewEvent): TwinEvent {
  const saved = { ...event, id: ++state.last.event, created_at: new Date().toISOString() } as TwinEvent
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

type NewClient = ClientProfile & { display_name: string; account_id: string }

function createClient(state: State, { display_name, account_id, ...profile }: NewClient): ClientTwinState {
  const account = state.accounts.find((item) => item.id === account_id)
  if (!account) throw new ApiError(404, `compte ${account_id} inconnu`)
  const id = `c${++state.last.client}`
  account.client_id = id
  const client: ClientRow = {
    client_id: id,
    name: display_name,
    version: 0,
    profile,
    exclusions: [],
    versions: [],
    feedback: [],
  }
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

/** Efface le jumeau, ses réponses et son histoire. Les ventes restent dans les comptes du salon. */
function deleteClient(state: State, id: string) {
  clientOf(state, id)
  delete state.clients[id]
  state.events = state.events.filter((event) => event.twin !== 'client' || event.entity_id !== id)
  for (const account of state.accounts) if (account.client_id === id) account.client_id = null
  return null
}

/* ---------- Articles du salon ---------- */

/** Crée ou modifie un article. Le stock passe par son propre événement, comme dans le document. */
function saveProduct(state: State, { stock, ...sheet }: ProductSheet & { stock: number }, id?: string): Product {
  if (!sheet.name.trim() || !(sheet.price > 0) || !Number.isInteger(stock) || stock < 0) {
    throw new ApiError(422, 'fiche incomplète')
  }
  if (id) productOf(state, id)
  const product_id = id ?? `p${Math.max(...state.products.map((item) => Number(item.id.slice(1)))) + 1}`
  state.products = id
    ? state.products.map((item) => (item.id === id ? { id, ...sheet } : item))
    : [...state.products, { id: product_id, ...sheet }]
  record(state, { twin: 'product', entity_id: product_id, type: 'product_upserted', payload: sheet })
  if (state.stock[product_id] !== stock) {
    state.stock[product_id] = stock
    const reason = id ? 'inventaire' : 'mise en rayon'
    record(state, {
      twin: 'commercial',
      entity_id: 'salon',
      type: 'stock_adjusted',
      payload: { product_id, new_quantity: stock, reason },
    })
  }
  return productOf(state, product_id)
}

function restock(state: State, { product_id, qty }: { product_id: string; qty: number }): Product {
  productOf(state, product_id)
  if (!Number.isInteger(qty) || qty <= 0) throw new ApiError(422, 'quantité invalide')
  state.stock[product_id] += qty
  record(state, { twin: 'commercial', entity_id: 'salon', type: 'restock', payload: { product_id, qty } })
  return productOf(state, product_id)
}

/* ---------- Commandes et avis ---------- */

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
  ['POST', /^\/auth\/register$/, (state, { body }) => register(state, body)],
  ['POST', /^\/auth\/login$/, (state, { body }) => logIn(state, body)],
  ['GET', /^\/products$/, (state) => productsOf(state)],
  ['POST', /^\/products$/, (state, { body }) => saveProduct(state, body)],
  ['PUT', /^\/products\/([^/]+)$/, (state, { id, body }) => saveProduct(state, body, id)],
  ['POST', /^\/stock\/restock$/, (state, { body }) => restock(state, body)],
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
  ['DELETE', /^\/clients\/([^/]+)$/, (state, { id }) => deleteClient(state, id)],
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
    const state = structuredClone(readStored<State>(MOCKS_KEY) ?? memory)
    const response = structuredClone(
      handler(state, { id: match[1], query: searchParams, body: structuredClone(body) as never }),
    )
    if (method !== 'GET') {
      memory = state
      writeStored(MOCKS_KEY, state)
    }
    return response
  }
  throw new ApiError(404, `route inconnue : ${method} ${pathname}`)
}
