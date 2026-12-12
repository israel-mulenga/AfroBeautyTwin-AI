// Les avis vus par le salon : filtres par type et recherche par produit ou cliente.
import type { ApiFeedback } from './contract'
import { plainText } from './profile'

export type FeedbackTab = 'tous' | 'irritations' | 'notes basses' | 'bien notés'

export const FEEDBACK_TABS: { id: FeedbackTab; label: string; keep: (item: ApiFeedback) => boolean }[] = [
  { id: 'tous', label: 'Tous', keep: () => true },
  { id: 'irritations', label: 'Irritations', keep: (item) => item.irritation },
  { id: 'notes basses', label: 'Notes de 1 à 2', keep: (item) => item.rating <= 2 },
  { id: 'bien notés', label: 'Notes de 4 à 5', keep: (item) => item.rating >= 4 },
]

export function countFeedback(items: ApiFeedback[]): Record<FeedbackTab, number> {
  return Object.fromEntries(FEEDBACK_TABS.map(({ id, keep }) => [id, items.filter(keep).length])) as Record<FeedbackTab, number>
}

/** Les avis de l'onglet dont la cliente, le produit ou le commentaire contient la recherche, le plus récent d'abord. */
export function filterFeedback(items: ApiFeedback[], tab: FeedbackTab, search: string): ApiFeedback[] {
  const keep = FEEDBACK_TABS.find(({ id }) => id === tab)?.keep ?? (() => true)
  const wanted = plainText(search.trim())
  return items
    .filter(keep)
    .filter(
      (item) =>
        !wanted || plainText(`${item.client_name} ${item.product_name} ${item.comment ?? ''}`).includes(wanted),
    )
    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
}
