// Fiche d'un article : ce que le salon saisit, les contrôles, et la fiche lue par le moteur.
import type { Product, ProductSheet } from './contract'
import { withAccents } from './french'
import { parseIngredients } from './ingredients'
import { GOAL_LABELS, parseBudget, type Goal, type Porosity } from './profile'
import { HAIR_TYPES, type HairType } from './strands'

/** Catégories du catalogue, telles que l'API les écrit. */
export const CATEGORIES = [
  'shampoing',
  'pre-shampoing',
  'apres-shampoing',
  'masque',
  'soin cheveux',
  'soin sans rincage',
  'creme coiffante',
  'coiffant',
  'gel',
  'spray',
  'serum',
  'huile',
  'beurre',
  'baume',
  'soin peau',
  'gommage',
  'nettoyant',
]

export const POROSITIES: Porosity[] = ['basse', 'moyenne', 'haute']

export type Draft = {
  name: string
  category: string | null
  price: string
  stock: string
  hairTypes: HairType[]
  porosities: Porosity[]
  goals: Goal[]
  /** Liste d'ingrédients recopiée de l'étiquette. */
  label: string
  /** Le salon n'a pas la liste : elle sera « inconnue », jamais « vide ». */
  labelMissing: boolean
  /** null = inconnu. */
  evidence: number | null
  africanMaker: boolean
}

export const EMPTY_DRAFT: Draft = {
  name: '',
  category: null,
  price: '',
  stock: '',
  hairTypes: [],
  porosities: [],
  goals: [],
  label: '',
  labelMissing: false,
  evidence: null,
  africanMaker: false,
}

const isGoal = (tag: string): tag is Goal => tag in GOAL_LABELS

/** ["*"] vaut pour toutes les valeurs. */
const expand = <T extends string>(values: string[], all: readonly T[]) =>
  all.filter((value) => values.includes('*') || values.includes(value))
const collapse = <T extends string>(values: T[], all: readonly T[]) =>
  values.length === all.length ? ['*'] : all.filter((value) => values.includes(value))

export const toDraft = (product: Product): Draft => ({
  name: withAccents(product.name),
  category: product.category,
  price: String(product.price).replace('.', ','),
  stock: String(product.stock),
  hairTypes: expand(product.hair_types, HAIR_TYPES),
  porosities: expand(product.porosities, POROSITIES),
  goals: product.tags.filter(isGoal),
  label: product.ingredients?.join(', ') ?? '',
  labelMissing: product.ingredients === null,
  evidence: product.evidence,
  africanMaker: product.african_maker,
})

export type DraftErrors = Partial<Record<keyof Draft, string>>

export function draftErrors(draft: Draft): DraftErrors {
  const errors: DraftErrors = {}
  if (!draft.name.trim()) errors.name = 'Donnez un nom à cet article.'
  if (!draft.category) errors.category = 'Choisissez le genre de produit.'
  if (!parseBudget(draft.price)) errors.price = 'Écrivez un prix, par exemple 12,50.'
  if (!/^\d+$/.test(draft.stock.trim())) errors.stock = 'Écrivez un nombre entier, ou 0 s’il n’est pas encore arrivé.'
  if (draft.hairTypes.length === 0) errors.hairTypes = 'Choisissez au moins un type de cheveux.'
  if (draft.porosities.length === 0) errors.porosities = 'Choisissez au moins une porosité.'
  if (!draft.labelMissing && parseIngredients(draft.label).length === 0) {
    errors.label = 'Recopiez la liste, ou cochez « Je n’ai pas la liste ».'
  }
  return errors
}

// Textes sans accents, comme ceux du catalogue et du moteur
const PERFUME = 'contient du parfum'
const SCENTS = 'contient des composes parfumes'
const ALCOHOL = "contient de l'alcool"

const has = (ingredients: string[] | null, pattern: RegExp) => ingredients?.some((item) => pattern.test(item)) ?? false

/** Ce que la liste permet d'affirmer. Une liste inconnue ne permet rien. */
export function scentOf(ingredients: string[] | null): 'inconnu' | 'parfum' | 'composés' | 'sans' {
  if (!ingredients || ingredients.length === 0) return 'inconnu'
  if (has(ingredients, /parfum|fragrance|aroma/)) return 'parfum'
  // Huiles essentielles et composés odorants à déclarer sur l'étiquette
  return has(ingredients, /linalool|limonene|geraniol|citronellol|citral|eugenol|coumarin|rosa |lavandula|mentha|citrus|essentielle|essential/)
    ? 'composés'
    : 'sans'
}

/**
 * Fiche à enregistrer. « Sans parfum » et les mises en garde sont déduits de la liste d'ingrédients :
 * le salon ne peut pas promettre le contraire de l'étiquette. Le reste de l'ancienne fiche est gardé.
 */
export function toSheet(draft: Draft, previous?: Product | null): ProductSheet {
  if (!draft.category || Object.keys(draftErrors(draft)).length > 0) throw new Error('Fiche incomplète')
  const ingredients = draft.labelMissing ? null : parseIngredients(draft.label)
  const scent = scentOf(ingredients)
  const otherTags = previous?.tags.filter((tag) => !isGoal(tag) && tag !== 'sans-parfum') ?? []
  const otherWarnings = previous?.warnings.filter((text) => ![PERFUME, SCENTS, ALCOHOL].includes(text)) ?? []
  return {
    name: draft.name.trim(),
    category: draft.category,
    price: parseBudget(draft.price)!,
    stock: Number(draft.stock),
    hair_types: collapse(draft.hairTypes, HAIR_TYPES),
    porosities: collapse(draft.porosities, POROSITIES),
    tags: [...draft.goals, ...(scent === 'sans' ? ['sans-parfum'] : []), ...otherTags],
    ingredients,
    evidence: draft.evidence,
    african_maker: draft.africanMaker,
    warnings: [
      ...(scent === 'parfum' ? [PERFUME] : scent === 'composés' ? [SCENTS] : []),
      ...(has(ingredients, /alcohol denat/) ? [ALCOHOL] : []),
      ...otherWarnings,
    ],
  }
}
