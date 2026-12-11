import { describe, expect, it } from 'vitest'
import { buildSelection } from './api'
import type { Product, Recommendation } from './contract'
import { formatReason, withAccents } from './french'
import { EMPTY_PROFILE } from './profile'

const product = (id: string, changes: Partial<Product> = {}): Product => ({
  id,
  name: id,
  category: 'soin cheveux',
  price: 10,
  stock: 5,
  ingredients: ['aqua'],
  evidence: 1,
  african_maker: false,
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

describe('sélection', () => {
  it('garde l’ordre du moteur et se limite à trois produits', () => {
    const products = ['a', 'b', 'c', 'd'].map((id) => product(id))
    const { best, compared, excluded } = buildSelection(
      products,
      ['d', 'b', 'a', 'c'].map(ranked),
      profile,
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
    )
    expect(excluded.map(({ reason }) => reason)).toEqual([
      'en rupture de stock',
      'contient un ingrédient à éviter : karité',
      'motif non précisé par le moteur',
    ])
  })

  it('refuse une réponse incohérente', () => {
    expect(() => buildSelection([], [ranked('a')], profile)).toThrow()
  })
})

describe('textes du moteur', () => {
  it('rétablit les accents sans toucher aux textes déjà corrects', () => {
    expect(withAccents('convient a la porosite haute')).toBe('Convient à la porosité haute')
    expect(withAccents("liste d'ingredients non verifiee")).toBe('Liste d’ingrédients non vérifiée')
    expect(withAccents('Creme hydratante karite')).toBe('Crème hydratante karité')
    expect(withAccents('Crème au karité')).toBe('Crème au karité')
  })

  it('nomme les objectifs comme à l’écran', () => {
    expect(formatReason('repond a vos objectifs : croissance, hydratation')).toBe(
      'Répond à vos objectifs : longueur, hydratation',
    )
  })
})
