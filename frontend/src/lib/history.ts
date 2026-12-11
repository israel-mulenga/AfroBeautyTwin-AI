// Histoire du jumeau, racontée à partir de son journal d'événements et de ses versions.
import type { ApiOrder, ClientEvent, ClientProfile, ClientTwinState, Product } from './contract'
import { withAccents } from './french'
import { ingredientLabel, termLabel, termName } from './ingredients'
import { CURRENCY, GOAL_LABELS, type Goal } from './profile'
import { isCancelled } from './purchases'

export type TwinView = { twin: ClientTwinState; products: Product[]; orders: ApiOrder[] }

export type HistoryEntry = {
  id: number
  date: string
  kind: 'profil' | 'achat' | 'avis'
  title: string
  details: string[]
  /** Version du jumeau créée par cet événement, null s'il ne l'a pas changé. */
  version: number | null
}

const names = (items: string[]) => items.join(', ').toLowerCase()

const FIELDS: { [Key in keyof ClientProfile]: [label: string, format: (value: ClientProfile[Key]) => string] } = {
  hair_type: ['Cheveux', (value) => value],
  porosity: ['Porosité', (value) => value],
  sensitive_skin: ['Peau', (value) => (value ? 'sensible' : 'peu sensible')],
  allergies: ['À éviter', (value) => names(value.map(ingredientLabel)) || 'rien de déclaré'],
  goals: ['Envies', (value) => names(value.map((goal) => GOAL_LABELS[goal as Goal] ?? goal))],
  budget_max: ['Budget', (value) => (value === null ? 'pas de limite' : `${value.toLocaleString('fr-FR')} ${CURRENCY}`)],
  prefers_african_makers: ['Fabricants', (value) => (value ? 'africains d’abord' : 'sans préférence')],
}

function describeChange<Key extends keyof ClientProfile>(
  key: Key,
  value: ClientProfile[Key],
  before?: ClientProfile,
): string {
  const [label, format] = FIELDS[key]
  return `${label} : ${format(value)}${before ? ` (avant : ${format(before[key])})` : ''}`
}

const productName = (products: Product[], id: string) =>
  withAccents(products.find((product) => product.id === id)?.name ?? id)

function tell(event: ClientEvent, { twin, products, orders }: TwinView): Pick<HistoryEntry, 'kind' | 'title' | 'details'> {
  switch (event.type) {
    case 'profile_created': {
      const { hair_type, porosity, sensitive_skin } = event.payload
      const skin = sensitive_skin ? 'peau sensible' : 'peau peu sensible'
      return {
        kind: 'profil',
        title: 'Votre jumeau est né',
        details: [`Cheveux ${hair_type}, porosité ${porosity}, ${skin}.`],
      }
    }
    case 'profile_updated': {
      const version = twin.versions.find(({ event_id }) => event_id === event.id)?.version ?? 0
      const before = twin.versions.find((item) => item.version === version - 1)?.snapshot
      const changed = Object.keys(event.payload) as (keyof ClientProfile)[]
      return {
        kind: 'profil',
        title: 'Vous avez changé votre profil',
        details: changed.map((key) => describeChange(key, event.payload[key]!, before)),
      }
    }
    case 'purchase_recorded': {
      const bought = event.payload.product_ids.map((id) => productName(products, id))
      const cancelled = orders.some((order) => order.order_id === event.payload.order_id && isCancelled(order))
      return {
        kind: 'achat',
        title: `Vous avez commandé ${bought.join(', ')}`,
        details: cancelled ? ['Commande annulée ensuite.'] : [],
      }
    }
    case 'feedback_submitted': {
      const { product_id, rating, irritation } = event.payload
      const learned = twin.exclusions.filter(({ source_event_id }) => source_event_id === event.id)
      const suspects = learned.filter(({ kind }) => kind === 'avoid_ingredient')
      const details = [irritation ? 'Irritation signalée.' : 'Pas d’irritation.']
      if (learned.some(({ kind }) => kind === 'avoid_product')) {
        details.push('Depuis, il ne vous propose plus ce produit.')
      }
      if (suspects.length > 0) {
        details.push(`Il évite aussi : ${suspects.map(({ value }) => termLabel(value)).join(', ')}.`)
      }
      return {
        kind: 'avis',
        title: `Vous avez donné ${rating} sur 5 à ${productName(products, product_id)}`,
        details,
      }
    }
  }
}

/** Du plus récent au plus ancien. */
export const buildHistory = (view: TwinView): HistoryEntry[] =>
  view.twin.events
    .map((event) => ({
      id: event.id,
      date: event.created_at,
      version: view.twin.versions.find(({ event_id }) => event_id === event.id)?.version ?? null,
      ...tell(event, view),
    }))
    .toReversed()

/** Produits et ingrédients que les avis lui ont appris à éviter. */
export function learnedFromFeedback({ twin, products }: TwinView) {
  const valuesOf = (wanted: string) =>
    twin.exclusions.filter(({ kind }) => kind === wanted).map(({ value }) => value)
  return {
    products: valuesOf('avoid_product').map((id) => productName(products, id)),
    ingredients: valuesOf('avoid_ingredient').map(termName),
  }
}
