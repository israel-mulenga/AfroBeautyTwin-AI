// Lecture du jumeau commercial : le stock et les ventes de chaque article.
import type { SalonView } from './api'
import type { Product } from './contract'

export type StockLine = {
  product: Product
  /** À réassortir : épuisé ou presque. */
  low: boolean
  sold: number
  /** null = aucune vente récente. */
  daysLeft: number | null
}

export function stockLines({ products, salon }: SalonView): StockLine[] {
  const byId = new Map(salon.inventory.map((line) => [line.product_id, line]))
  return products.map((product) => {
    const line = byId.get(product.id)
    return {
      product,
      low: line?.low_stock ?? product.stock === 0,
      sold: line?.sold_7_days ?? 0,
      daysLeft: line?.days_left ?? null,
    }
  })
}

export const plural = (count: number, singular: string, many = `${singular}s`) =>
  `${count} ${count > 1 ? many : singular}`
