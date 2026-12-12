import { describe, expect, it } from 'vitest'
import type { Product } from './contract'
import { byUrgency, reorder, type StockLine } from './salon'

const line = (id: string, stock: number, daysLeft: number | null = null): StockLine => ({
  product: { id, stock } as Product,
  low: stock <= 5,
  threshold: 5,
  sold: 0,
  daysLeft,
  supplier: null,
})

describe('ordre du tableau des stocks', () => {
  it('met le stock bas en premier, puis ce qui partira le plus vite', () => {
    const lines = [line('calme', 8), line('rapide', 20, 3), line('bas', 4, 1), line('épuisé', 0), line('lent', 9, 12)]
    expect(lines.sort(byUrgency).map(({ product }) => product.id)).toEqual(['épuisé', 'bas', 'rapide', 'lent', 'calme'])
  })
})

describe('signal « à commander maintenant »', () => {
  const withSupplier = (stock: number, daysLeft: number | null, days: number | null): StockLine => ({
    ...line('x', stock, daysLeft),
    supplier: days === null ? null : { name: 'Fournisseur', days },
  })

  it('signale un article épuisé', () => {
    expect(reorder(line('x', 0))).toEqual({ now: true, text: 'À commander maintenant' })
  })

  it('signale un stock qui tombera à zéro avant la livraison', () => {
    const signal = reorder(withSupplier(20, 8, 14))
    expect(signal.now).toBe(true)
    expect(signal.text).toBe('À commander maintenant : rupture dans environ 8 j, livraison en 14 j')
  })

  it('ne dit rien quand le stock dépasse le délai, sans vente, ou sans fournisseur connu', () => {
    expect(reorder(withSupplier(50, 20, 14)).now).toBe(false)
    expect(reorder(withSupplier(50, 14, 14)).now).toBe(false)     // juste assez
    expect(reorder(withSupplier(50, null, 14)).now).toBe(false)   // aucune vente : rien à deviner
    expect(reorder(withSupplier(50, 3, null)).now).toBe(false)    // délai inconnu
  })

  it('place en haut ce qu’il faut commander avant la livraison', () => {
    const urgent = { ...withSupplier(30, 6, 14), product: { id: 'urgent', stock: 30 } as Product }
    const calm = { ...withSupplier(30, 40, 14), product: { id: 'calme', stock: 30 } as Product }
    expect([calm, urgent].sort(byUrgency).map(({ product }) => product.id)).toEqual(['urgent', 'calme'])
  })
})
