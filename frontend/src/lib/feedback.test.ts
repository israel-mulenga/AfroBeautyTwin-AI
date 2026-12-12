import { describe, expect, it } from 'vitest'
import type { ApiFeedback } from './contract'
import { countFeedback, filterFeedback } from './feedback'

const item = (id: number, rating: number, irritation: boolean, who: string, comment: string | null = null): ApiFeedback => ({
  feedback_id: id,
  client_name: who,
  product_id: 'p01',
  product_name: 'Crème karité',
  rating,
  irritation,
  comment,
  created_at: `2026-12-0${id}T10:00:00Z`,
})

const items = [item(1, 5, false, 'Aïcha', 'Très douce'), item(2, 1, true, 'Mireille', 'Ça pique'), item(3, 2, false, 'Fatou'), item(4, 4, false, 'Aïcha')]

describe('avis du salon', () => {
  it('compte les avis de chaque onglet', () => {
    expect(countFeedback(items)).toEqual({ tous: 4, irritations: 1, 'notes basses': 2, 'bien notés': 2 })
  })

  it('filtre par type, le plus récent d’abord', () => {
    expect(filterFeedback(items, 'tous', '').map((i) => i.feedback_id)).toEqual([4, 3, 2, 1])
    expect(filterFeedback(items, 'irritations', '').map((i) => i.feedback_id)).toEqual([2])
    expect(filterFeedback(items, 'bien notés', '').map((i) => i.feedback_id)).toEqual([4, 1])
  })

  it('cherche dans la cliente, le produit et le commentaire, sans tenir compte des accents', () => {
    expect(filterFeedback(items, 'tous', 'aicha').map((i) => i.feedback_id)).toEqual([4, 1])
    expect(filterFeedback(items, 'tous', 'pique').map((i) => i.feedback_id)).toEqual([2])
    expect(filterFeedback(items, 'tous', 'creme').length).toBe(4)
    expect(filterFeedback(items, 'irritations', 'aicha')).toEqual([])
  })
})
