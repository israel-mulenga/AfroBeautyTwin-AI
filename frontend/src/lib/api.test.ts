import { beforeEach, describe, expect, it } from 'vitest'
import { resetMocks } from '../mocks/server'
import {
  buildSelection,
  eraseTwin,
  fetchPurchases,
  fetchSelection,
  logIn,
  placeOrder,
  register,
  saveTwin,
  sendFeedback,
} from './api'
import type { ClientSession, Product, Recommendation } from './contract'
import { formatReason, withAccents } from './french'
import { EMPTY_PROFILE, type Goal, type Profile } from './profile'

const product = (id: string, changes: Partial<Product> = {}): Product => ({
  id,
  name: id,
  category: 'soin cheveux',
  price: 10,
  stock: 5,
  hair_types: ['*'],
  porosities: ['*'],
  ingredients: ['aqua'],
  evidence: 1,
  african_maker: false,
  tags: [],
  warnings: [],
  ...changes,
})

const ranked = (id: string): Recommendation => ({
  product_id: id,
  name: id,
  score: 0.5,
  m: 0.5,
  e: 0.5,
  u: 0.5,
  reasons: [],
  warnings: [],
})

const profile = { ...EMPTY_PROFILE, avoid: ['parfum', 'karite'] }
const nothingLearned = { exclusions: [], events: [] }

describe('sélection', () => {
  it('garde l’ordre du moteur et se limite à trois produits', () => {
    const products = ['a', 'b', 'c', 'd'].map((id) => product(id))
    const { best, compared, excluded } = buildSelection(
      products,
      ['d', 'b', 'a', 'c'].map(ranked),
      profile,
      nothingLearned,
    )
    expect(best.map(({ product }) => product.id)).toEqual(['d', 'b', 'a'])
    expect(compared).toBe(4)
    expect(excluded).toEqual([])
  })

  it('explique pourquoi un produit est écarté', () => {
    const { excluded } = buildSelection(
      [
        product('rupture', { stock: 0 }),
        product('karite', { ingredients: ['Butyrospermum Parkii', 'aqua'] }),
        product('mystere'),
      ],
      [],
      profile,
      nothingLearned,
    )
    expect(excluded.map(({ motive, detail }) => [motive, detail])).toEqual([
      ['rupture', null],
      ['évité', 'karité'],
      ['inconnu', null],
    ])
  })

  it('signale les envies qu’aucun des trois soins ne vise', () => {
    const products = [product('a', { tags: ['hydratation'] }), product('b'), product('c'), product('d', { tags: ['definition'] })]
    const wanting = { ...profile, goals: ['hydratation', 'definition'] as Goal[] }
    const { uncovered } = buildSelection(products, ['a', 'b', 'c', 'd'].map(ranked), wanting, nothingLearned)
    expect(uncovered).toEqual(['definition'])
  })

  it('refuse une réponse incohérente', () => {
    expect(() => buildSelection([], [ranked('a')], profile, nothingLearned)).toThrow()
  })
})

describe('boucle de retour, avec les mocks', () => {
  beforeEach(resetMocks)

  const aicha: Profile = {
    hairType: '4B',
    porosity: 'haute',
    sensitiveSkin: true,
    avoid: ['parfum'],
    goals: ['hydratation'],
    budget: '20',
    africanMakers: true,
  }
  const { signal } = new AbortController()
  const createTwin = async () => saveTwin((await register('Aïcha', '1234')) as ClientSession, aicha)
  const ids = (list: { product: Product }[]) => list.map(({ product }) => product.id)

  it('change les soins proposés après une irritation, et dit pourquoi', async () => {
    const id = await createTwin()
    const before = await fetchSelection(id, aicha, signal)
    expect(ids(before.best)).toEqual(['p01', 'p05', 'p09'])

    await placeOrder(id, 'p05')
    await placeOrder(id, 'p01')
    await sendFeedback(id, { product_id: 'p05', rating: 5, irritation: false })
    await sendFeedback(id, { product_id: 'p01', rating: 1, irritation: true })

    const { purchases } = await fetchPurchases(id, signal)
    expect(ids(purchases)).toEqual(['p01', 'p05'])
    expect(purchases[0].feedback?.payload).toMatchObject({ rating: 1, irritation: true })

    const after = await fetchSelection(id, aicha, signal)
    // p01 a irrité ; p09 contient aussi du karité et de la glycérine, devenus suspects
    expect(after.best).toHaveLength(3)
    expect(ids(after.best)[0]).toBe('p05')
    expect(ids(after.excluded)).toEqual(expect.arrayContaining(['p01', 'p09']))
    expect(after.excluded.find(({ product }) => product.id === 'p01')?.motive).toBe('avis')
  })

  it('explique un ingrédient devenu suspect', async () => {
    const id = await createTwin()
    await sendFeedback(id, { product_id: 'p01', rating: 1, irritation: true })
    const { excluded } = await fetchSelection(id, aicha, signal)
    expect(excluded.find(({ product }) => product.id === 'p05')).toMatchObject({ motive: 'suspect', detail: 'eau' })
  })

  it('rend ses réponses à la personne qui se reconnecte, et les oublie si elle les efface', async () => {
    const id = await createTwin()
    const credentials = { role: 'client', name: 'aicha', code: '1234' } as const
    expect(await logIn(credentials)).toMatchObject({ session: { client_id: id }, profile: aicha })
    await eraseTwin(id)
    expect(await logIn(credentials)).toMatchObject({ session: { client_id: null }, profile: null })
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

  it('nomme les objectifs comme à l’écran', () => {
    expect(formatReason('repond a vos objectifs : croissance, hydratation')).toBe(
      'Répond à vos objectifs : longueur, hydratation',
    )
  })
})
