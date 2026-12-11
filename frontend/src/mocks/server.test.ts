// Les chiffres attendus sont ceux de docs/DESIGN_TWINS.md (§1 bis, exemples A à F). Le document
// raisonne sur 5 produits : ce sont les 5 premiers du catalogue, on ne compare que ceux-là.
import { beforeEach, describe, expect, it } from 'vitest'
import type {
  ClientProfile,
  ClientTwinState,
  CommercialTwinState,
  Order,
  Product,
  Recommendation,
  ProductSheet,
  Session,
  Simulation,
} from '../lib/contract'
import { handle, resetMocks, SALON_DEMO_CODE } from './server'

const AICHA: ClientProfile = {
  hair_type: '4B',
  porosity: 'haute',
  sensitive_skin: true,
  allergies: ['parfum'],
  goals: ['hydratation'],
  budget_max: 20,
  prefers_african_makers: true,
}

const MIREILLE: ClientProfile = {
  hair_type: '3C',
  porosity: 'moyenne',
  sensitive_skin: false,
  allergies: [],
  goals: ['definition'],
  budget_max: 10,
  prefers_african_makers: false,
}

const register = (name: string, code = '1234') => handle('POST', '/auth/register', { name, code }) as Session
const logIn = (body: object) => handle('POST', '/auth/login', body) as Session
let people = 0
function create(profile: ClientProfile, display_name = `Cliente ${++people}`): string {
  const session = register(display_name)
  if (session.role !== 'client') throw new Error('compte cliente attendu')
  const body = { ...profile, display_name, account_id: session.account_id }
  return (handle('POST', '/clients', body) as ClientTwinState).client_id
}
const salon = () => handle('GET', '/twins/commercial') as CommercialTwinState
const twin = (id: string) => handle('GET', `/twins/client/${id}`) as ClientTwinState
const order = (client_id: string, product_id: string, qty = 1) =>
  handle('POST', '/orders', { client_id, items: [{ product_id, qty }] }) as Order
const stock = (id: string) => (handle('GET', '/products') as Product[]).find((p) => p.id === id)?.stock
const feedback = (client_id: string, product_id: string, rating: number, irritation: boolean) =>
  handle('POST', '/feedback', { client_id, product_id, rating, irritation })
const DOCUMENTED = ['p01', 'p02', 'p03', 'p04', 'p05']
const documented = (list: Recommendation[]) => list.filter((r) => DOCUMENTED.includes(r.product_id))
const scores = (list: Recommendation[]) =>
  documented(list).map((r) => [r.product_id, Number(r.score.toFixed(2))])
const rank = (profile: ClientProfile, weights = '') =>
  documented(handle('POST', `/recommendations?k=40${weights}`, { id: 'x', ...profile }) as Recommendation[])

beforeEach(resetMocks)

describe('classement', () => {
  it('retrouve les scores du document pour Aïcha et Mireille', () => {
    expect(scores(rank(AICHA))).toEqual([['p01', 0.93], ['p05', 0.93], ['p04', 0.33]])
    expect(scores(rank(MIREILLE))).toEqual([['p02', 0.87], ['p05', 0.6], ['p01', 0.43], ['p04', 0.17]])
  })

  it('change d’ordre quand les preuves pèsent plus', () => {
    const ranking = rank(MIREILLE, '&w1=0.2&w2=0.6&w3=0.2')
    expect(scores(ranking).slice(0, 3)).toEqual([['p05', 0.62], ['p02', 0.6], ['p01', 0.55]])
  })

  it('renvoie les mêmes textes que l’API', () => {
    const [first, , third] = rank(AICHA)
    expect(first).toMatchObject({ score: 0.9333, m: 1, e: 0.667, u: 1, warnings: [] })
    expect(first.reasons).toEqual([
      'adapte aux cheveux 4B',
      'convient a la porosite haute',
      'repond a vos objectifs : hydratation',
      'sans parfum (peau sensible)',
      'niveau de preuve 2/3',
      'dans votre budget',
      'fabricant africain',
    ])
    expect(third.warnings).toEqual(["liste d'ingredients non verifiee", 'niveau de preuve inconnu'])
  })
})

describe('connexion', () => {
  it('reconnaît une personne malgré les accents et les majuscules', () => {
    const id = create(AICHA, 'Aïcha')
    expect(logIn({ role: 'client', name: ' aicha ', code: '1234' })).toMatchObject({ name: 'Aïcha', client_id: id })
  })

  it('refuse un mauvais code, et un prénom déjà pris', () => {
    register('Aïcha')
    expect(() => logIn({ role: 'client', name: 'Aïcha', code: '9999' })).toThrow()
    expect(() => logIn({ role: 'salon', code: '1234' })).toThrow()
    expect(() => register('aïcha', '5678')).toThrow()
    expect(() => register('Mireille', '12')).toThrow()
    expect(logIn({ role: 'salon', code: SALON_DEMO_CODE })).toEqual({ role: 'salon' })
  })

  it('efface un jumeau sans toucher aux autres ni aux ventes', () => {
    const aicha = create(AICHA, 'Aïcha')
    const mireille = create(MIREILLE, 'Mireille')
    order(aicha, 'p01')
    handle('DELETE', `/clients/${aicha}`)
    expect(() => twin(aicha)).toThrow()
    expect(twin(mireille).version).toBe(1)
    expect(logIn({ role: 'client', name: 'Aïcha', code: '1234' })).toMatchObject({ client_id: null })
    expect(salon().recent_orders.map(({ client_name }) => client_name)).toEqual(['Compte effacé'])
    expect(stock('p01')).toBe(13)
  })
})

describe('articles du salon', () => {
  const BEURRE: ProductSheet = {
    name: 'Beurre fouetté',
    category: 'beurre',
    price: 14,
    hair_types: ['4A', '4B'],
    porosities: ['*'],
    tags: ['hydratation', 'sans-parfum'],
    ingredients: ['butyrospermum parkii'],
    evidence: 3,
    african_maker: true,
    warnings: [],
  }

  it('met un article en rayon, que le moteur propose aussitôt', () => {
    const { id } = handle('POST', '/products', { ...BEURRE, stock: 6 }) as Product
    expect(id).toBe('p41')
    expect(stock(id)).toBe(6)
    const [first] = handle('POST', '/recommendations?k=1', { id: 'x', ...AICHA }) as Recommendation[]
    expect(first.product_id).toBe(id)
  })

  it('modifie un article et réapprovisionne son stock', () => {
    handle('PUT', '/products/p03', { ...BEURRE, name: 'Huile de ricin', stock: 2 })
    handle('POST', '/stock/restock', { product_id: 'p03', qty: 10 })
    const products = handle('GET', '/products') as Product[]
    expect(products).toHaveLength(40)
    expect(products[2]).toMatchObject({ id: 'p03', name: 'Huile de ricin', stock: 12 })
  })

  it('refuse une fiche ou une quantité invalide', () => {
    expect(() => handle('POST', '/products', { ...BEURRE, name: ' ', stock: 1 })).toThrow()
    expect(() => handle('POST', '/products', { ...BEURRE, stock: -1 })).toThrow()
    expect(() => handle('PUT', '/products/p99', { ...BEURRE, stock: 1 })).toThrow()
    expect(() => handle('POST', '/stock/restock', { product_id: 'p01', qty: 0 })).toThrow()
    expect(handle('GET', '/products')).toHaveLength(40)
  })
})

describe('commande', () => {
  it('baisse le stock et alimente les deux jumeaux', () => {
    const id = create(AICHA)
    expect(order(id, 'p01')).toMatchObject({ client_id: id, status: 'paid', total: 12 })
    expect(stock('p01')).toBe(13)
    expect(twin(id).events.map(({ type }) => type)).toEqual(['profile_created', 'purchase_recorded'])
    const { inventory, recent_orders } = salon()
    expect(recent_orders).toHaveLength(1)
    expect(inventory.find((line) => line.product_id === 'p01')).toMatchObject({ quantity: 13, sales_7d: 1 })
  })

  it('signale le stock bas dès que le seuil est atteint, et les jours restants', () => {
    const id = create(AICHA)
    const line = () => salon().inventory.find(({ product_id }) => product_id === 'p01')
    const before = salon().low_stock_count
    order(id, 'p01', 8)
    expect(line()).toMatchObject({ quantity: 6, low_stock: false })
    order(id, 'p01')
    expect(line()).toMatchObject({ quantity: 5, low_stock_threshold: 5, low_stock: true, sales_7d: 9 })
    expect(line()?.days_of_stock).toBeCloseTo(5 / (9 / 7), 1)
    expect(salon().low_stock_count).toBe(before + 1)
    handle('POST', '/stock/restock', { product_id: 'p01', qty: 10 })
    expect(salon().low_stock_count).toBe(before)
  })

  it('refuse sans rien enregistrer quand le stock manque', () => {
    const id = create(AICHA)
    expect(() => order(id, 'p03')).toThrow('stock insuffisant')
    expect(() => order(id, 'p01', 15)).toThrow('stock insuffisant')
    expect(stock('p01')).toBe(14)
    expect(twin(id).events).toHaveLength(1)
  })
})

describe('retour', () => {
  const learned = (id: string) =>
    twin(id)
      .exclusions.filter(({ kind }) => kind !== 'allergy')
      .map(({ kind, value }) => [kind, value])

  it('écarte le produit irritant et ses ingrédients suspects', () => {
    const id = create(AICHA)
    feedback(id, 'p05', 5, false)
    feedback(id, 'p01', 1, true)
    expect(learned(id)).toEqual([
      ['avoid_product', 'p01'],
      ['avoid_ingredient', 'butyrospermum parkii'],
      ['avoid_ingredient', 'glycerin'],
    ])
    const { version, versions, events, exclusions } = twin(id)
    expect(version).toBe(2)
    expect(versions).toHaveLength(2)
    expect(events.find((e) => e.id === exclusions.at(-1)?.source_event_id)?.type).toBe('feedback_submitted')
  })

  it('ne crée aucune exclusion sans irritation', () => {
    const id = create(MIREILLE)
    feedback(id, 'p02', 2, false)
    expect(learned(id)).toEqual([])
    expect(twin(id).version).toBe(1)
  })

  it('refuse une note hors limites', () => {
    const id = create(AICHA)
    expect(() => feedback(id, 'p01', 6, false)).toThrow()
    expect(twin(id).events).toHaveLength(1)
  })
})

describe('profil', () => {
  it('garde une version par changement, et seulement les champs modifiés', () => {
    const id = create(AICHA)
    const update = (profile: ClientProfile) => handle('PUT', `/clients/${id}/profile`, profile)
    update(AICHA)
    expect(twin(id).version).toBe(1)
    update({ ...AICHA, budget_max: 15, allergies: ['lanolin'] })
    const { version, events, exclusions } = twin(id)
    expect(version).toBe(2)
    expect(events.at(-1)?.payload).toEqual({ budget_max: 15, allergies: ['lanolin'] })
    expect(exclusions.map(({ value }) => value)).toEqual(['lanolin'])
  })
})

describe('simulation', () => {
  it('compare avant et après une rupture, sans toucher au stock', () => {
    const client_id = create(AICHA)
    const result = handle('POST', '/simulate', { client_id, set_stock: { p01: 0 } }) as Simulation
    expect(scores(result.before)).toEqual([['p01', 0.93], ['p05', 0.93], ['p04', 0.33]])
    expect(scores(result.after)).toEqual([['p05', 0.93], ['p04', 0.33]])
    expect(result.changes).toEqual(['p01 exclu : rupture de stock'])
    expect(stock('p01')).toBe(14)
  })
})
