// Achats et avis, relus depuis le journal du jumeau client.
import type { ClientEvent, ClientTwinState, Product } from './contract'

export type FeedbackEvent = Extract<ClientEvent, { type: 'feedback_submitted' }>

export type Purchase = {
  product: Product
  boughtAt: string
  /** Dernier avis donné sur ce produit. */
  feedback: FeedbackEvent | null
}

/** Un produit par ligne, l'achat le plus récent d'abord. */
export function listPurchases(products: Product[], { events }: ClientTwinState): Purchase[] {
  const boughtAt = new Map<string, string>()
  for (const event of events.toReversed()) {
    if (event.type !== 'purchase_recorded') continue
    for (const id of event.payload.product_ids) {
      if (!boughtAt.has(id)) boughtAt.set(id, event.created_at)
    }
  }
  return [...boughtAt].flatMap(([id, date]) => {
    const product = products.find((item) => item.id === id)
    if (!product) return []
    const feedback = events.findLast(
      (event): event is FeedbackEvent =>
        event.type === 'feedback_submitted' && event.payload.product_id === id,
    )
    return [{ product, boughtAt: date, feedback: feedback ?? null }]
  })
}
