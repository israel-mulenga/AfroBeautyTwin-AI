import { describe, expect, it } from 'vitest'
import {
  EMPTY_PROFILE,
  firstIncompleteStep,
  parseBudget,
  stepErrors,
  toClientProfile,
  toProfile,
  type Profile,
} from './profile'

// Aïcha, le profil de démonstration (docs/TASKS.md)
const aicha: Profile = {
  hairType: '4B',
  porosity: 'haute',
  sensitiveSkin: true,
  avoid: ['parfum'],
  goals: ['hydratation'],
  budget: '20',
  africanMakers: false,
}

describe('budget', () => {
  it('accepte la virgule et le champ vide, refuse le reste', () => {
    expect(parseBudget('12,5')).toBe(12.5)
    expect(parseBudget('  ')).toBeNull()
    for (const bad of ['0', '-4', 'vingt', '1e3']) expect(parseBudget(bad)).toBeNaN()
  })
})

describe('étapes', () => {
  it('signale les réponses manquantes', () => {
    expect(Object.keys(stepErrors('cheveux', EMPTY_PROFILE))).toEqual(['hairType', 'porosity'])
    expect(firstIncompleteStep(EMPTY_PROFILE)).toBe('cheveux')
    expect(firstIncompleteStep({ ...aicha, sensitiveSkin: null })).toBe('peau')
    expect(firstIncompleteStep({ ...aicha, budget: 'abc' })).toBe('envies')
    expect(firstIncompleteStep(aicha)).toBeNull()
  })

  it('refuse de créer un jumeau incomplet', () => {
    expect(() => toClientProfile(EMPTY_PROFILE)).toThrow()
  })

  it('retrouve les réponses enregistrées', () => {
    const answers: Profile = { ...aicha, avoid: ['mangue', 'parfum'], budget: '12,5' }
    expect(toProfile(toClientProfile(answers))).toEqual(answers)
    expect(toProfile(toClientProfile({ ...aicha, budget: '' })).budget).toBe('')
  })

  it('produit le profil attendu par l’API, toujours dans le même ordre', () => {
    expect(toClientProfile({ ...aicha, avoid: ['ricin', 'karite'], goals: ['hydratation', 'croissance'] })).toEqual({
      hair_type: '4B',
      porosity: 'haute',
      sensitive_skin: true,
      allergies: ['karite', 'ricin'],
      goals: ['croissance', 'hydratation'],
      budget_max: 20,
      prefers_african_makers: false,
    })
  })
})
