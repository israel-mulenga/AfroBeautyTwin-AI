import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest'
import { saveProduct } from './api'
import { captured, replayApi } from './api.testing'
import { CATEGORIES, EMPTY_DRAFT, draftErrors, scentOf, toDraft, toSheet, type Draft } from './article'
import { withAccents } from './french'
import { termLabel } from './ingredients'
import { PHOTOS } from './photos'

const catalog = captured['GET /products']

const beurre: Draft = {
  ...EMPTY_DRAFT,
  name: ' Beurre fouetté ',
  category: 'beurre',
  price: '14,5',
  stock: '6',
  hairTypes: ['4B', '4A'],
  porosities: ['basse', 'moyenne', 'haute'],
  goals: ['hydratation'],
  label: 'Beurre de karité, huile de coco',
}

beforeEach(() => void replayApi())
afterEach(() => vi.unstubAllGlobals())

describe('fiche d’article', () => {
  it('traduit la saisie du salon pour le moteur', () => {
    expect(toSheet(beurre)).toEqual({
      name: 'Beurre fouetté',
      category: 'beurre',
      price: 14.5,
      stock: 6,
      hair_types: ['4A', '4B'],
      porosities: ['*'],
      tags: ['hydratation', 'sans-parfum'],
      ingredients: ['butyrospermum parkii', 'huile de coco'],
      evidence: null,
      african_maker: false,
      warnings: [],
    })
  })

  it('n’affirme rien quand la liste d’ingrédients manque', () => {
    const sheet = toSheet({ ...beurre, labelMissing: true })
    expect(sheet.ingredients).toBeNull()
    expect(sheet.tags).toEqual(['hydratation'])
    expect(scentOf(null)).toBe('inconnu')
  })

  it('déduit les mises en garde de la liste', () => {
    expect(toSheet({ ...beurre, label: 'eau, parfum, alcohol denat.' })).toMatchObject({
      tags: ['hydratation'],
      warnings: ['contient du parfum', "contient de l'alcool"],
    })
    expect(toSheet({ ...beurre, label: 'eau, linalool' }).warnings).toEqual(['contient des composes parfumes'])
  })

  it('retrouve les noms d’étiquette que le moteur sait écarter', () => {
    const { ingredients } = toSheet({
      ...beurre,
      label: 'Ingrédients : Eau, eau de rose, Huile de ricin, glycérine, Parfum, 1,2-hexanediol, alcohol denat.',
    })
    expect(ingredients).toEqual([
      'aqua',
      'eau de rose',
      'ricinus communis',
      'glycerin',
      'parfum',
      '1,2-hexanediol',
      'alcohol denat.',
    ])
    expect(termLabel('ricinus communis')).toBe('ricin (ricinus communis)')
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
      // Le fournisseur reste celui que l'API connaît
      const { id: _id, supplier: _supplier, ...expected } = rest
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

  it('crée ou modifie l’article dans l’API', async () => {
    const writes = replayApi()
    const sheet = toSheet(beurre)
    await saveProduct(null, sheet)
    await saveProduct('p01', sheet)
    expect(writes).toEqual([
      { method: 'POST', path: '/products', body: sheet },
      { method: 'PUT', path: '/products/p01', body: sheet },
    ])
  })

  it('a une photo pour chaque genre de produit', () => {
    expect(Object.keys(PHOTOS).sort()).toEqual(CATEGORIES.toSorted())
  })
})
