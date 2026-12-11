import { describe, expect, it } from 'vitest'
import type { Recommendation } from './contract'
import { conclusion, movement, moveSlider, toSliders, toWhatIf, type Trial } from './whatIf'

const today: Trial = { soldOut: [], sliders: toSliders({ w1: 0.5, w2: 0.2, w3: 0.3 }), budget: '20' }

describe('et si ?', () => {
  it('garde un total de 100 quand un curseur bouge, et la proportion des deux autres', () => {
    const start = today.sliders
    expect(moveSlider(start, 'w2', 60)).toEqual({ w1: 25, w2: 60, w3: 15 })
    expect(moveSlider(start, 'w1', 100)).toEqual({ w1: 100, w2: 0, w3: 0 })
    expect(moveSlider({ w1: 100, w2: 0, w3: 0 }, 'w1', 75)).toEqual({ w1: 75, w2: 13, w3: 12 })
    for (const key of ['w1', 'w2', 'w3'] as const) {
      for (let value = 0; value <= 100; value += 5) {
        const { w1, w2, w3 } = moveSlider(start, key, value)
        expect([w1 + w2 + w3, Math.min(w1, w2, w3) >= 0]).toEqual([100, true])
      }
    }
  })

  it('ne demande rien tant que rien n’a changé', () => {
    expect(toWhatIf(today, today)).toBeNull()
    expect(toWhatIf({ ...today, budget: '20,0' }, today)).toBeNull()
    expect(toWhatIf({ ...today, budget: 'vingt' }, today)).toBeNull()
    expect(toWhatIf({ ...today, budget: '' }, today)).toBeNull()
  })

  it('ne retient que les changements', () => {
    expect(toWhatIf({ ...today, soldOut: ['p01'] }, today)).toEqual({ soldOut: ['p01'], weights: null, budget: null })
    expect(toWhatIf({ ...today, budget: '12,5' }, today)).toEqual({ soldOut: [], weights: null, budget: 12.5 })
    expect(toWhatIf({ ...today, sliders: { w1: 0, w2: 100, w3: 0 } }, today)?.weights).toEqual({ w1: 0, w2: 1, w3: 0 })
  })

  const list = (...names: string[]) => names.map((name) => ({ product_id: name, name }) as Recommendation)

  it('dit où chaque soin est passé', () => {
    const before = list('a', 'b', 'c')
    expect(movement('b', 1, before)).toEqual({ direction: 'monte', text: 'était 2e' })
    expect(movement('a', 3, before)).toEqual({ direction: 'descend', text: 'était 1er' })
    expect(movement('c', 3, before)).toBeNull()
    expect(movement('d', 2, before)).toEqual({ direction: 'nouveau', text: 'nouveau' })
  })

  it('résume le résultat en une phrase', () => {
    const before = list('a', 'b', 'c')
    expect(conclusion(before, null)).toBe('Rien n’a changé pour l’instant.')
    expect(conclusion(before, [])).toBe('Plus aucun soin ne passe vos critères.')
    expect(conclusion(before, list('a', 'b', 'c'))).toBe('Le classement ne bouge pas.')
    expect(conclusion(before, list('b', 'c'))).toBe('B prend la première place.')
    expect(conclusion(before, list('a', 'c', 'b'))).toBe('Le premier garde sa place, la suite change.')
    expect(conclusion([], list('b'))).toBe('B prend la première place.')
  })
})
