import { describe, expect, it } from 'vitest'
import catalog from '../mocks/catalog.json'
import { CATEGORIES, EMPTY_DRAFT, draftErrors, scentOf, toDraft, toSheet, type Draft } from './article'
import { withAccents } from './french'

const beurre: Draft = {
  ...EMPTY_DRAFT,
  name: ' Beurre fouetté ',
  category: 'beurre',
  price: '14,5',
  stock: '6',
  hairTypes: ['4B', '4A'],
  porosities: ['basse', 'moyenne', 'haute'],
  goals: ['nutrition'],
  label: 'Beurre de karité, huile de coco',
}

describe('fiche d’article', () => {
  it('traduit la saisie du salon pour le moteur', () => {
    expect(toSheet(beurre)).toEqual({
      name: 'Beurre fouetté',
      category: 'beurre',
      price: 14.5,
      stock: 6,
      hair_types: ['4A', '4B'],
      porosities: ['*'],
      tags: ['nutrition', 'sans-parfum'],
      ingredients: ['butyrospermum parkii', 'cocos nucifera'],
      evidence: null,
      african_maker: false,
      warnings: [],
    })
  })

  it('n’affirme rien quand la liste d’ingrédients manque', () => {
    const sheet = toSheet({ ...beurre, labelMissing: true })
    expect(sheet.ingredients).toBeNull()
    expect(sheet.tags).toEqual(['nutrition'])
    expect(scentOf(null)).toBe('inconnu')
  })

  it('déduit les mises en garde de la liste', () => {
    expect(toSheet({ ...beurre, label: 'eau, parfum, alcohol denat.' })).toMatchObject({
      tags: ['nutrition'],
      warnings: ['contient du parfum', "contient de l'alcool"],
    })
    expect(toSheet({ ...beurre, label: 'eau de rose' }).warnings).toEqual(['contient des composes parfumes'])
  })

  it('signale ce qui manque', () => {
    expect(Object.keys(draftErrors(EMPTY_DRAFT))).toEqual([
      'name',
      'category',
      'price',
      'stock',
      'hairTypes',
      'porosities',
      'label',
    ])
    expect(Object.keys(draftErrors({ ...beurre, price: '0', stock: '2,5' }))).toEqual(['price', 'stock'])
    expect(() => toSheet(EMPTY_DRAFT)).toThrow()
  })

  it('rouvre et enregistre chaque article du catalogue sans l’abîmer', () => {
    for (const product of catalog) {
      const { tags, warnings, porosities, name, ...rest } = product
      const saved = toSheet(toDraft(product), product)
      const { id: _id, ...expected } = rest
      expect(saved, name).toMatchObject(expected)
      expect(saved.name).toBe(withAccents(name))
      expect(saved.porosities.toSorted()).toEqual(porosities.toSorted())
      expect(saved.warnings.toSorted()).toEqual(warnings.toSorted())
      // Seul ajout possible : « sans-parfum », quand la liste le prouve
      expect(saved.tags.filter((tag) => tag !== 'sans-parfum').toSorted()).toEqual(
        tags.filter((tag) => tag !== 'sans-parfum').toSorted(),
      )
      expect(CATEGORIES).toContain(product.category)
    }
  })
})
