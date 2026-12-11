// Achats et avis d'une personne : ses commandes, et les avis relus dans le journal de son jumeau.
import type { ApiOrder, ClientEvent, Product } from './contract'
import type { TwinView } from './history'

export type FeedbackEvent = Extract<ClientEvent, { type: 'feedback_submitted' }>

export type Purchase = {
  product: Product
  order: ApiOrder
  /** Dernier avis donné sur ce produit. */
  feedback: FeedbackEvent | null
}

export const isCancelled = ({ status }: ApiOrder) => status === 'cancelled'

/** L'API refuse d'annuler une commande livrée. */
export const isCancellable = ({ status }: ApiOrder) => status === 'paid' || status === 'prepared'

/** Un produit par ligne, l'achat le plus récent d'abord. Une commande annulée s'efface devant une vraie. */
export function listPurchases({ products, twin, orders }: TwinView): Purchase[] {
  const latest = new Map<string, ApiOrder>()
  for (const order of orders.toSorted((a, b) => b.created_at.localeCompare(a.created_at))) {
    for (const { product_id } of order.items) {
      const kept = latest.get(product_id)
      if (!kept || (isCancelled(kept) && !isCancelled(order))) latest.set(product_id, order)
    }
  }
  return [...latest]
    .flatMap(([id, order]) => {
      const product = products.find((item) => item.id === id)
      if (!product) return []
      const feedback = twin.events.findLast(
        (event): event is FeedbackEvent => event.type === 'feedback_submitted' && event.payload.product_id === id,
      )
      return [{ product, order, feedback: feedback ?? null }]
    })
    .sort((a, b) => b.order.created_at.localeCompare(a.order.created_at))
}
