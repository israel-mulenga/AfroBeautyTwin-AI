import { describe, expect, it } from 'vitest'
import type { ApiOrder } from './contract'
import { countByTab, describeItems, filterOrders } from './orders'

const order = (id: string, status: ApiOrder['status'], who: string, day: number): ApiOrder => ({
  order_id: id,
  client_id: who,
  client_name: who,
  status,
  total: 10,
  created_at: `2026-12-0${day}T10:00:00Z`,
  items: [{ product_id: 'p01', product_name: 'Crème karité', qty: 2, unit_price: 5 }],
})

const orders = [
  order('a', 'paid', 'Aïcha', 1),
  order('b', 'prepared', 'Mireille', 2),
  order('c', 'delivered', 'Aïcha', 3),
  order('d', 'cancelled', 'Fatou', 4),
]

describe('commandes du salon', () => {
  it('compte les commandes de chaque onglet', () => {
    expect(countByTab(orders)).toEqual({ toutes: 4, 'à préparer': 1, 'à livrer': 1, livrées: 1, annulées: 1 })
  })

  it('filtre par étape, du plus récent au plus ancien', () => {
    expect(filterOrders(orders, 'toutes', '').map((o) => o.order_id)).toEqual(['d', 'c', 'b', 'a'])
    expect(filterOrders(orders, 'à livrer', '').map((o) => o.order_id)).toEqual(['b'])
  })

  it('cherche une cliente sans tenir compte des accents ni des majuscules', () => {
    expect(filterOrders(orders, 'toutes', 'aicha').map((o) => o.order_id)).toEqual(['c', 'a'])
    expect(filterOrders(orders, 'à préparer', 'AÏCHA').map((o) => o.order_id)).toEqual(['a'])
    expect(filterOrders(orders, 'toutes', 'zzz')).toEqual([])
  })

  it('décrit les lignes avec la quantité, et le nom du catalogue sans nom dans la réponse', () => {
    expect(describeItems(orders[0], () => 'x')).toBe('Crème karité × 2')
    const bare = { ...orders[0], items: [{ product_id: 'p02', qty: 1, unit_price: 5 }] }
    expect(describeItems(bare, (id) => `Produit ${id}`)).toBe('Produit p02')
  })
})
