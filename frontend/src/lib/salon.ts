// Lecture du jumeau commercial : le stock et les ventes de chaque article.
import type { SalonView } from './api'
import type { Product } from './contract'

/** Pages du salon, dans la barre latérale comme dans le menu du téléphone. */
export const SALON_PAGES = [
  { to: '/salon', label: 'Tableau de bord' },
  { to: '/salon/commandes', label: 'Commandes' },
  { to: '/salon/avis', label: 'Avis' },
  { to: '/salon/articles', label: 'Mes articles' },
]
export const NEW_ARTICLE = { to: '/salon/articles/nouveau', label: 'Placer un article' }

export type StockLine = {
  product: Product
  /** Stock bas : au seuil d'alerte ou en dessous, épuisé compris. */
  low: boolean
  threshold: number
  sold: number
  /** null = aucune vente récente. */
  daysLeft: number | null
  /** Fournisseur de l'article et son délai de livraison, null s'il n'en a pas. */
  supplier: { name: string; days: number | null } | null
}

export function stockLines({ products, salon }: SalonView): StockLine[] {
  const byId = new Map(salon.inventory.map((line) => [line.product_id, line]))
  return products.map((product) => {
    const line = byId.get(product.id)
    return {
      product,
      low: line?.low_stock ?? product.stock === 0,
      threshold: line?.low_stock_threshold ?? 0,
      sold: line?.sales_7d ?? 0,
      daysLeft: line?.days_of_stock ?? null,
      supplier: line?.supplier_name ? { name: line.supplier_name, days: line.lead_time_days ?? null } : null,
    }
  })
}

/** Ce qui demande un geste d'abord : le stock bas, puis ce qui partira le plus vite. */
export const byUrgency = (a: StockLine, b: StockLine) =>
  Number(b.low) - Number(a.low) ||
  (a.low ? a.product.stock - b.product.stock : 0) ||
  (a.daysLeft ?? Number.MAX_SAFE_INTEGER) - (b.daysLeft ?? Number.MAX_SAFE_INTEGER) ||
  a.product.stock - b.product.stock

export const plural = (count: number, singular: string, many = `${singular}s`) =>
  `${count} ${count > 1 ? many : singular}`
