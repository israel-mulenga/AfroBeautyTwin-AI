// Profil saisi à l'écran, et sa traduction vers le ClientTwin du moteur (backend/app/reco/models.py).
import type { ClientProfile, ClientTwin } from './contract'
import type { HairType } from './strands'

export type Porosity = 'basse' | 'moyenne' | 'haute'
/** Identifiants des bienfaits cités dans les `tags` du catalogue. */
export type Goal =
  | 'hydratation'
  | 'nutrition'
  | 'definition'
  | 'demelage'
  | 'brillance'
  | 'nettoyage-doux'
  | 'croissance'
  | 'reparation'

export type Profile = {
  hairType: HairType | null
  porosity: Porosity | null
  sensitiveSkin: boolean | null
  /** Identifiants de KNOWN_INGREDIENTS, ou texte libre. */
  avoid: string[]
  goals: Goal[]
  /** Texte du champ ; vide = pas de limite. */
  budget: string
  africanMakers: boolean
}

export const EMPTY_PROFILE: Profile = {
  hairType: null,
  porosity: null,
  sensitiveSkin: null,
  avoid: [],
  goals: [],
  budget: '',
  africanMakers: false,
}

/** Le catalogue n'indique pas de devise : à confirmer avec l'équipe, à changer ici seulement. */
export const CURRENCY = '$'
export const formatPrice = (price: number) =>
  `${price.toLocaleString('fr-FR', { minimumFractionDigits: 2 })} ${CURRENCY}`

export const GOAL_LABELS: Record<Goal, string> = {
  hydratation: 'Hydratation',
  nutrition: 'Nutrition',
  definition: 'Définition',
  demelage: 'Démêlage',
  brillance: 'Brillance',
  'nettoyage-doux': 'Lavage doux',
  croissance: 'Longueur',
  reparation: 'Réparation',
}

/** `inci` : nom d'étiquette complet. `terms` : morceaux à chercher dans une liste. */
type Ingredient = { id: string; label: string; inci: string; terms: string[] }

/**
 * Le moteur cherche chaque terme dans les listes d'ingrédients, écrites en nomenclature INCI.
 * « karité » n'y apparaît jamais : sans ces tables, l'exclusion serait ignorée en silence.
 */
export const COMMON_INGREDIENTS: Ingredient[] = [
  { id: 'parfum', label: 'Parfum', inci: 'parfum', terms: ['parfum', 'fragrance'] },
  { id: 'karite', label: 'Karité', inci: 'butyrospermum parkii', terms: ['butyrospermum'] },
  { id: 'ricin', label: 'Ricin', inci: 'ricinus communis', terms: ['ricinus'] },
  { id: 'coco', label: 'Coco', inci: 'cocos nucifera', terms: ['cocos nucifera'] },
  { id: 'mangue', label: 'Mangue', inci: 'mangifera indica', terms: ['mangifera'] },
  { id: 'arachide', label: 'Arachide', inci: 'arachis hypogaea', terms: ['arachis'] },
  { id: 'amande', label: 'Amande', inci: 'prunus amygdalus dulcis', terms: ['prunus amygdalus', 'prunus dulcis'] },
  { id: 'glycerine', label: 'Glycérine', inci: 'glycerin', terms: ['glycerin'] },
  { id: 'lanoline', label: 'Lanoline', inci: 'lanolin', terms: ['lanolin'] },
  { id: 'sulfate', label: 'Sulfates', inci: 'sulfate', terms: ['sulfate'] },
]

/** Reconnus quand la personne les écrit elle-même. */
const OTHER_INGREDIENTS: Ingredient[] = [
  { id: 'alcool', label: 'Alcool', inci: 'alcohol denat.', terms: ['alcohol denat'] }, // pas « cetyl alcohol », un corps gras
  { id: 'aloe', label: 'Aloe vera', inci: 'aloe barbadensis', terms: ['aloe barbadensis'] },
  { id: 'argan', label: 'Argan', inci: 'argania spinosa', terms: ['argania'] },
  { id: 'baobab', label: 'Baobab', inci: 'adansonia digitata', terms: ['adansonia'] },
  { id: 'ble', label: 'Blé', inci: 'triticum vulgare', terms: ['wheat', 'triticum'] },
  { id: 'cacao', label: 'Cacao', inci: 'theobroma cacao', terms: ['theobroma cacao'] },
  { id: 'cire', label: 'Cire d’abeille', inci: 'cera alba', terms: ['cera alba'] },
  { id: 'nigelle', label: 'Nigelle', inci: 'nigella sativa', terms: ['nigella'] },
  { id: 'palme', label: 'Palme', inci: 'elaeis guineensis', terms: ['elaeis'] },
  { id: 'raisin', label: 'Raisin', inci: 'vitis vinifera', terms: ['vitis vinifera'] },
  { id: 'rose', label: 'Rose', inci: 'rosa damascena', terms: ['rosa '] },
  { id: 'silicone', label: 'Silicones', inci: 'dimethicone', terms: ['siloxane', 'dimethicon'] },
  { id: 'tournesol', label: 'Tournesol', inci: 'helianthus annuus', terms: ['helianthus'] },
]

const KNOWN_INGREDIENTS = [...COMMON_INGREDIENTS, ...OTHER_INGREDIENTS]

/** Sans accents ni majuscules, pour comparer deux textes. */
export const plainText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

/** Un nom court doit être un mot entier : « ble » ne se cherche pas dans « soluble ». */
const mentions = (text: string, id: string) =>
  id.length > 4 ? text.includes(id) : new RegExp(`\\b${id}s?\\b`).test(text)

/** « Beurre de karité » → « karite ». Un ingrédient inconnu garde le texte saisi. */
export function resolveIngredient(text: string): string {
  const value = plainText(text)
  return KNOWN_INGREDIENTS.find(({ id }) => mentions(value, id))?.id ?? value
}

export const isKnownIngredient = (id: string) => KNOWN_INGREDIENTS.some((i) => i.id === id)

export const ingredientLabel = (id: string) =>
  KNOWN_INGREDIENTS.find((i) => i.id === id)?.label ?? id.charAt(0).toUpperCase() + id.slice(1)

/** Termes à chercher dans une liste d'ingrédients pour un élément de `avoid`. */
export const ingredientTerms = (item: string) =>
  KNOWN_INGREDIENTS.find((i) => i.id === item)?.terms ?? [item]

/** Retrouve le nom à l'écran d'un terme envoyé au moteur : « fragrance » → « Parfum ». */
export const termLabel = (term: string) =>
  ingredientLabel(KNOWN_INGREDIENTS.find(({ terms }) => terms.includes(term))?.id ?? term)

/** Nom courant d'un ingrédient écrit comme sur l'étiquette : « ricinus communis » → « ricin ». */
export function inciName(inci: string): string {
  if (inci === 'aqua') return 'eau'
  const known = KNOWN_INGREDIENTS.find(({ terms }) => terms.some((term) => inci.includes(term)))
  return known?.label.toLowerCase() ?? inci
}

/** Nom courant, puis celui de l'étiquette : « ricin (ricinus communis) ». */
export function inciLabel(inci: string): string {
  const name = inciName(inci)
  return name === inci ? inci : `${name} (${inci})`
}

/** Ces mots désignent aussi autre chose : cire de soja, alcool cétylique, argile rose. */
const AMBIGUOUS: Record<string, RegExp> = {
  alcool: /^alcool( denature)?$/,
  cire: /^cire( d'abeilles?)?$/,
  rose: /(^|\bde )roses?$/,
}

/**
 * Ingrédient saisi par le salon → nom d'étiquette. Sans cela, « beurre de karité » ne serait jamais
 * retrouvé par une personne qui évite le karité.
 */
function toInci(text: string): string {
  const value = text.trim().toLowerCase()
  if (value === 'eau') return 'aqua'
  if (KNOWN_INGREDIENTS.some(({ terms }) => terms.some((term) => value.includes(term)))) return value
  const name = plainText(value).replace('’', "'")
  const known = KNOWN_INGREDIENTS.find(({ id }) => AMBIGUOUS[id]?.test(name) ?? mentions(name, id))
  return known?.inci ?? value
}

/** Liste recopiée d'une étiquette → noms d'ingrédients, sans doublon. */
export function parseIngredients(text: string): string[] {
  const items = text
    .replace(/^\s*ingr[ée]dients?\s*:/i, '')
    .split(/[;\n•]|,(?!\d)/) // la virgule de « 1,2-hexanediol » ne sépare rien
    .map((item) => toInci(item.replace(/(?<!denat)\.\s*$/i, ''))) // point final, pas « alcohol denat. »
  return [...new Set(items)].filter(Boolean)
}

/** null = champ vide (pas de limite), NaN = saisie invalide. */
export function parseBudget(text: string): number | null {
  const value = text.replace(/\s/g, '').replace(',', '.')
  if (value === '') return null
  return /^\d+(\.\d+)?$/.test(value) && Number(value) > 0 ? Number(value) : NaN
}

export const STEPS = [
  { slug: 'cheveux', label: 'Cheveux' },
  { slug: 'peau', label: 'Peau' },
  { slug: 'envies', label: 'Envies' },
  { slug: 'bilan', label: 'Bilan' },
] as const
export type StepSlug = (typeof STEPS)[number]['slug']

export type Errors = Partial<Record<keyof Profile, string>>

export function stepErrors(step: StepSlug, profile: Profile): Errors {
  const errors: Errors = {}
  if (step === 'cheveux') {
    if (!profile.hairType) errors.hairType = 'Choisissez le dessin qui ressemble le plus à votre chevelure.'
    if (!profile.porosity) errors.porosity = 'Choisissez comment vos cheveux réagissent à l’eau.'
  }
  if (step === 'peau' && profile.sensitiveSkin === null) {
    errors.sensitiveSkin = 'Répondez oui ou non pour continuer.'
  }
  if (step === 'envies') {
    if (profile.goals.length === 0) errors.goals = 'Choisissez au moins une envie.'
    if (Number.isNaN(parseBudget(profile.budget))) {
      errors.budget = 'Écrivez un montant supérieur à zéro, par exemple 20.'
    }
  }
  return errors
}

/** Première étape incomplète, ou null si tout est rempli. */
export function firstIncompleteStep(profile: Profile): StepSlug | null {
  return STEPS.find(({ slug }) => Object.keys(stepErrors(slug, profile)).length > 0)?.slug ?? null
}

export function toClientProfile(profile: Profile): ClientProfile {
  const { hairType, porosity, sensitiveSkin } = profile
  if (!hairType || !porosity || sensitiveSkin === null || firstIncompleteStep(profile)) {
    throw new Error('Profil incomplet')
  }
  return {
    hair_type: hairType,
    porosity,
    sensitive_skin: sensitiveSkin,
    allergies: profile.avoid.flatMap(ingredientTerms),
    goals: profile.goals,
    budget_max: parseBudget(profile.budget),
    prefers_african_makers: profile.africanMakers,
  }
}

export const toClientTwin = (id: string, profile: Profile): ClientTwin => ({
  id,
  ...toClientProfile(profile),
})

/** Profil enregistré → réponses à l'écran, quand une personne se reconnecte. */
export const toProfile = (saved: ClientProfile): Profile => ({
  hairType: saved.hair_type as HairType,
  porosity: saved.porosity as Porosity,
  sensitiveSkin: saved.sensitive_skin,
  avoid: [
    ...new Set(
      saved.allergies.map((term) => KNOWN_INGREDIENTS.find(({ terms }) => terms.includes(term))?.id ?? term),
    ),
  ],
  goals: saved.goals.filter((goal): goal is Goal => goal in GOAL_LABELS),
  budget: saved.budget_max === null ? '' : String(saved.budget_max).replace('.', ','),
  africanMakers: saved.prefers_african_makers,
})
