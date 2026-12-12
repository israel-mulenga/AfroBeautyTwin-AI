import { describe, expect, it } from 'vitest'
import type { Product } from './contract'
import { byUrgency, type StockLine } from './salon'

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
