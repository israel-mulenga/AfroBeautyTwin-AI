import { describe, expect, it } from 'vitest'
import catalog from '../mocks/catalog.json'
import {
  EMPTY_PROFILE,
  firstIncompleteStep,
  ingredientTerms,
  parseBudget,
  parseIngredients,
  resolveIngredient,
  stepErrors,
  toClientProfile,
  toClientTwin,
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

describe('ingrédients à éviter', () => {
  it('reconnaît les noms courants, avec ou sans accent', () => {
    expect(resolveIngredient('Beurre de karité')).toBe('karite')
    expect(resolveIngredient(' huile de RICIN ')).toBe('ricin')
    expect(resolveIngredient('Moringa')).toBe('moringa')
  })

  it('ne confond pas les noms courts avec un morceau de mot', () => {
    expect(resolveIngredient('Protéines de blé')).toBe('ble')
    expect(resolveIngredient('Aloès')).toBe('aloe')
    expect(resolveIngredient('poudre soluble')).toBe('poudre soluble')
    expect(resolveIngredient('cocoa')).toBe('cocoa')
  })

  it('reconnaît chaque plante du catalogue par son nom courant', () => {
    const inci = catalog.flatMap(({ ingredients }) => ingredients ?? [])
    const typed = 'karité ricin coco mangue glycérine sulfate alcool aloe argan baobab blé cacao cire nigelle palme raisin rose silicone tournesol'
    for (const name of typed.split(' ')) {
      const terms = ingredientTerms(resolveIngredient(name))
      expect(inci.some((item) => terms.some((term) => item.includes(term))), name).toBe(true)
    }
    expect(ingredientTerms('alcool').some((term) => 'cetyl alcohol'.includes(term))).toBe(false)
  })

  it('les traduit dans les termes présents au catalogue', () => {
    const twin = toClientTwin('c1', { ...aicha, avoid: ['karite', 'ricin', 'mangue', 'moringa'] })
    const found = (inci: string) => twin.allergies.some((term) => inci.includes(term))
    expect(found('butyrospermum parkii')).toBe(true)
    expect(found('ricinus communis')).toBe(true)
    expect(found('mangifera indica')).toBe(true)
    expect(twin.allergies).toContain('moringa')
    expect(found('aqua')).toBe(false)
  })
})

describe('liste recopiée d’une étiquette', () => {
  it('traduit les noms courants, pour que les exclusions les retrouvent', () => {
    expect(parseIngredients('Ingrédients : Eau, Beurre de karité, huile de coco, Parfum, eau.')).toEqual([
      'aqua',
      'butyrospermum parkii',
      'cocos nucifera',
      'parfum',
    ])
  })

  it('garde tel quel ce qu’elle ne reconnaît pas sûrement', () => {
    const list = 'Glycerin, 1,2-hexanediol; cire de soja\nalcool cétylique • argile rose,'
    expect(parseIngredients(list)).toEqual(['glycerin', '1,2-hexanediol', 'cire de soja', 'alcool cétylique', 'argile rose'])
    expect(parseIngredients('cire d’abeille, eau de rose, alcool')).toEqual(['cera alba', 'rosa damascena', 'alcohol denat.'])
  })

  it('chaque nom traduit est bien trouvé par les termes d’exclusion', () => {
    for (const name of 'parfum karité ricin coco mangue arachide amande glycérine lanoline sulfate alcool aloe argan baobab blé cacao cire nigelle palme raisin rose silicone tournesol'.split(' ')) {
      const [inci] = parseIngredients(name)
      expect(ingredientTerms(resolveIngredient(name)).some((term) => inci.includes(term)), name).toBe(true)
    }
  })
})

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
    expect(() => toClientTwin('c1', EMPTY_PROFILE)).toThrow()
  })

  it('retrouve les réponses d’une personne qui se reconnecte', () => {
    const answers: Profile = { ...aicha, avoid: ['parfum', 'amande', 'moringa'], budget: '12,5' }
    expect(toProfile(toClientProfile(answers))).toEqual(answers)
    expect(toProfile(toClientProfile({ ...aicha, budget: '' })).budget).toBe('')
  })

  it('produit le ClientTwin attendu par le moteur', () => {
    expect(toClientTwin('c1', aicha)).toEqual({
      id: 'c1',
      hair_type: '4B',
      porosity: 'haute',
      sensitive_skin: true,
      allergies: ['parfum', 'fragrance'],
      goals: ['hydratation'],
      budget_max: 20,
      prefers_african_makers: false,
    })
  })
})
