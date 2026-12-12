// Les commandes vues par le salon : onglets par étape et recherche par cliente.
import type { ApiOrder } from './contract'
import { withAccents } from './french'
import { plainText } from './profile'

export type OrderTab = 'toutes' | 'à préparer' | 'à livrer' | 'livrées' | 'annulées'

export const ORDER_TABS: { id: OrderTab; label: string; status: ApiOrder['status'] | null }[] = [
  { id: 'toutes', label: 'Toutes', status: null },
  { id: 'à préparer', label: 'À préparer', status: 'paid' },
  { id: 'à livrer', label: 'À livrer', status: 'prepared' },
  { id: 'livrées', label: 'Livrées', status: 'delivered' },
  { id: 'annulées', label: 'Annulées', status: 'cancelled' },
]

/** Nombre de commandes de chaque onglet. */
export function countByTab(orders: ApiOrder[]): Record<OrderTab, number> {
  return Object.fromEntries(
    ORDER_TABS.map(({ id, status }) => [id, orders.filter((order) => status === null || order.status === status).length]),
  ) as Record<OrderTab, number>
}

/** Les commandes de l'onglet dont la cliente contient la recherche, la plus récente d'abord. */
export function filterOrders(orders: ApiOrder[], tab: OrderTab, search: string): ApiOrder[] {
  const status = ORDER_TABS.find(({ id }) => id === tab)?.status ?? null
  const wanted = plainText(search.trim())
  return orders
    .filter((order) => status === null || order.status === status)
    .filter((order) => !wanted || plainText(order.client_name ?? '').includes(wanted))
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
}

/** « Crème karité × 2, Gel d'aloe ». */
export const describeItems = (order: ApiOrder, nameOf: (id: string) => string) =>
  order.items.map(({ product_id, product_name, qty }) => `${product_name ? withAccents(product_name) : nameOf(product_id)}${qty > 1 ? ` × ${qty}` : ''}`).join(', ')
