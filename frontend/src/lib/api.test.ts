import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  cancelOrder,
  fetchPurchases,
  fetchTwinView,
  fetchSalon,
  fetchSelection,
  isGone,
  isRefused,
  isTaken,
  logIn,
  advanceOrder,
  saveWeights,
  salonLogIn,
  placeOrder,
  restock,
  saveTwin,
  sendFeedback,
  simulate,
  toExcluded,
} from './api'
import { AICHA, captured, replayApi, signal } from './api.testing'
import type { ApiRanking } from './contract'
import { formatReason, withAccents } from './french'
import { toProfile } from './profile'
import { isCancellable, listPurchases } from './purchases'

afterEach(() => vi.unstubAllGlobals())

const profile = toProfile(captured['GET /twins/client'].twin.profile)

describe('soins recommandés', () => {
  it('garde le classement, les poids et les exclusions du moteur', async () => {
    replayApi()
    const { name, selection } = await fetchSelection(AICHA, signal)
    expect(name).toBe('Aïcha')
    expect(selection.best.map(({ product }) => product.id)).toEqual(['p05', 'p04'])
    expect(selection.compared).toBe(5)
    expect(selection.weights).toEqual({ w1: 0.5, w2: 0.2, w3: 0.3 })
    expect(selection.uncovered).toEqual([])
    expect(selection.excluded.map(({ id, motive, detail }) => [id, motive, detail])).toEqual([
      ['p02', 'évité', 'parfum'],
      ['p03', 'rupture', null],
      ['p01', 'avis', null],
    ])
  })

  it('distingue ce que la personne évite de ce que ses avis ont rendu suspect', () => {
    replayApi()
    const because = (reason: string, code: ApiRanking['excluded'][number]['code'] = 'avoid_ingredient') => {
      const { motive, detail } = toExcluded({ product_id: 'p', name: 'p', reason, code }, profile)
      return [motive, detail]
    }
    expect(because('Contient butyrospermum parkii')).toEqual(['suspect', 'karité'])
    expect(because('Contient ricinus communis', 'allergen')).toEqual(['évité', 'ricin'])
    expect(because('Contient parfum (linalool)')).toEqual(['évité', 'parfum (linalool)'])
    expect(because('Contient parfum (aroma)')).toEqual(['évité', 'parfum'])
    expect(because('contient parfum (linalool)')).toEqual(['évité', 'parfum (linalool)'])
  })
})

describe('achats et avis', () => {
  it('efface une commande annulée devant une vraie, et la garde quand elle est seule', async () => {
    replayApi()
    const view = await fetchTwinView(AICHA, signal)
    const [paid] = view.orders
    const cancelled = { ...paid, order_id: 'annulée', status: 'cancelled' as const, created_at: '2027-01-01T00:00:00Z' }
    const orderOf = (orders: typeof view.orders) => listPurchases({ ...view, orders }).map(({ order }) => order.order_id)
    expect(orderOf([cancelled, paid])).toEqual([paid.order_id])
    expect(orderOf([cancelled])).toEqual(['annulée'])
    expect([isCancellable(paid), isCancellable(cancelled)]).toEqual([true, false])
  })

  it('relit les achats dans le journal, avec le dernier avis', async () => {
    replayApi()
    const { purchases } = await fetchPurchases(AICHA, signal)
    expect(purchases.map(({ product, feedback }) => [product.id, feedback?.payload.irritation])).toEqual([['p01', true]])
  })

  it('envoie à l’API ce qu’elle attend', async () => {
    const writes = replayApi()
    await placeOrder(AICHA, 'p05')
    await sendFeedback(AICHA, { product_id: 'p05', rating: 4, irritation: false })
    await restock('p03', 10)
    await cancelOrder('c1')
    expect(writes).toEqual([
      { method: 'POST', path: '/orders', body: { client_id: AICHA, items: [{ product_id: 'p05', qty: 1 }] } },
      { method: 'POST', path: '/feedback', body: { client_id: AICHA, product_id: 'p05', rating: 4, irritation: false } },
      { method: 'POST', path: '/stock/restock', body: { product_id: 'p03', qty: 10 } },
      { method: 'POST', path: '/orders/c1/cancel', body: undefined },
    ])
  })
})

describe('profil enregistré', () => {
  it('crée le jumeau avec le prénom et les identifiants d’ingrédients', async () => {
    const writes = replayApi()
    expect(await saveTwin(null, 'Aïcha', profile)).toBe('nouveau')
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/auth/register',
        body: { ...captured['GET /twins/client'].twin.profile, allergies: ['parfum', 'ricin'] },
      },
    ])
  })

  it('envoie l’adresse et le mot de passe avec un nouveau jumeau', async () => {
    const writes = replayApi()
    await saveTwin(null, 'Aïcha', profile, { email: 'aicha@exemple.com', password: 'karite2026' })
    expect(writes[0].path).toBe('/auth/register')
    expect(writes[0].body).toMatchObject({ display_name: 'Aïcha', email: 'aicha@exemple.com', password: 'karite2026' })
  })

  it('n’envoie que les réponses changées, et rien si rien ne change', async () => {
    const writes = replayApi()
    await saveTwin(AICHA, 'Aïcha', { ...profile, avoid: profile.avoid.toReversed() })
    expect(writes).toEqual([])
    await saveTwin(AICHA, 'Aïcha', { ...profile, budget: '', goals: ['hydratation', 'definition'] })
    expect(writes).toEqual([
      { method: 'PUT', path: `/clients/${AICHA}/profile`, body: { goals: ['definition', 'hydratation'], budget_max: null } },
    ])
  })
})

describe('connexion', () => {
  it('ouvre le jumeau du compte', async () => {
    const writes = replayApi()
    const twin = await logIn({ email: 'aicha@exemple.com', password: 'karite2026' })
    expect(writes).toEqual([
      { method: 'POST', path: '/auth/login', body: { email: 'aicha@exemple.com', password: 'karite2026' } },
    ])
    expect(twin).toEqual({ clientId: 'nouveau', name: 'Aïcha', profile })
  })

  it('distingue un mot de passe refusé d’une adresse déjà prise', async () => {
    replayApi(401)
    const refused = await logIn({ email: 'aicha@exemple.com', password: 'faux' }).catch((error) => error)
    expect([isRefused(refused), isTaken(refused)]).toEqual([true, false])
    replayApi(409)
    const taken = await saveTwin(null, 'Aïcha', profile, { email: 'aicha@exemple.com', password: 'karite2026' }).catch(
      (error) => error,
    )
    expect([isRefused(taken), isTaken(taken)]).toEqual([false, true])
  })
})

describe('simulation', () => {
  it('n’envoie que ce qui change', async () => {
    const writes = replayApi()
    await simulate(AICHA, { soldOut: ['p01'], weights: null, budget: 15 }, signal)
    expect(writes).toEqual([
      {
        method: 'POST',
        path: '/simulate',
        body: { client_id: AICHA, set_stock: { p01: 0 }, weights: null, set_profile: { budget_max: 15 } },
      },
    ])
  })
})

describe('jumeau commercial', () => {
  it('sait si l’API peut enregistrer un article', async () => {
    replayApi()
    expect((await fetchSalon(signal)).canSaveProducts).toBe(false)
  })

  it('ajoute à chaque commande le prénom et les articles', async () => {
    replayApi()
    const { salon } = await fetchSalon(signal)
    expect(salon.low_stock_count).toBe(1)
    expect(salon.recent_orders.map(({ client_name, items, total }) => [client_name, items[0].product_id, total])).toEqual([
      ['Aïcha', 'p01', 12],
    ])
  })

  it('compte ce qui a été payé depuis 7 jours', async () => {
    replayApi()
    const paidAt = Date.parse(captured['GET /orders'][0].created_at)
    const day = 24 * 60 * 60 * 1000
    vi.setSystemTime(paidAt + 6 * day)
    expect((await fetchSalon(signal)).salon.income_7d).toBe(12)
    vi.setSystemTime(paidAt + 8 * day)
    expect((await fetchSalon(signal)).salon.income_7d).toBe(0)
    vi.useRealTimers()
  })
})

describe('pannes', () => {
  it('signale un jumeau absent, sans le confondre avec une panne', async () => {
    replayApi(404)
    expect(isGone(await fetchSelection(AICHA, signal).catch((error) => error))).toBe(true)
    replayApi(500)
    expect(isGone(await fetchSelection(AICHA, signal).catch((error) => error))).toBe(false)
  })
})

describe('textes du moteur', () => {
  it('rétablit les accents sans toucher aux textes déjà corrects', () => {
    expect(withAccents('convient a la porosite haute')).toBe('Convient à la porosité haute')
    expect(withAccents("liste d'ingredients non verifiee")).toBe('Liste d’ingrédients non vérifiée')
    expect(withAccents('Creme hydratante karite')).toBe('Crème hydratante karité')
    expect(withAccents('Crème au karité')).toBe('Crème au karité')
    expect(withAccents('Apres-shampoing demelant')).toBe('Après-shampoing démêlant')
    expect(withAccents('Masque reparateur proteines vegetales')).toBe('Masque réparateur protéines végétales')
    expect(withAccents('contient des composes parfumes')).toBe('Contient des composés parfumés')
  })

  it('nomme les envies et les ingrédients comme à l’écran', () => {
    replayApi()
    expect(formatReason('repond a vos objectifs : croissance, hydratation')).toBe(
      'Répond à vos objectifs : longueur, hydratation',
    )
    expect(formatReason('composition non verifiee alors que vous evitez : aroma, butyrospermum parkii, parfum')).toBe(
      'Composition non vérifiée alors que vous évitez : parfum, karité',
    )
  })
})

describe('espace salon et poids', () => {
  it('fait avancer une commande, enregistre des poids et envoie le fournisseur choisi', async () => {
    const writes = replayApi()
    await advanceOrder('c1', 'prepared')
    await saveWeights(AICHA, { w1: 0.8, w2: 0.1, w3: 0.1 })
    await restock('p03', 10, 4)
    expect(writes).toEqual([
      { method: 'POST', path: '/orders/c1/status', body: { status: 'prepared' } },
      { method: 'PUT', path: `/clients/${AICHA}/profile`, body: { weights: { w1: 0.8, w2: 0.1, w3: 0.1 } } },
      { method: 'POST', path: '/stock/restock', body: { product_id: 'p03', qty: 10, supplier_id: 4 } },
    ])
  })

  it('refuse un compte de cliente à la connexion du salon', async () => {
    replayApi()
    const refused = await salonLogIn({ email: 'aicha@exemple.com', password: 'karite2026' }).catch((error) => error)
    expect(isRefused(refused)).toBe(true)
  })
})
