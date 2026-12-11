// Profil saisi à l'écran, et sa traduction vers celui de l'API (backend/app/shemas/profile.py).
import type { ClientProfile } from './contract'
import type { HairType } from './strands'

export type Porosity = 'basse' | 'moyenne' | 'haute'
/** Les seules envies que l'API accepte. Ce sont aussi des `tags` du catalogue. */
export type Goal = 'hydratation' | 'definition' | 'croissance' | 'reparation'

export type Profile = {
  hairType: HairType | null
  porosity: Porosity | null
  sensitiveSkin: boolean | null
  /** Identifiants de GET /ingredients. */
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
  definition: 'Définition',
  croissance: 'Longueur',
  reparation: 'Réparation',
}

/** Sans accents ni majuscules, pour comparer deux textes. */
export const plainText = (text: string) =>
  text
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim()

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
    // Triées : cocher dans un autre ordre n'est pas un changement
    allergies: profile.avoid.toSorted(),
    goals: profile.goals.toSorted(),
    budget_max: parseBudget(profile.budget),
    prefers_african_makers: profile.africanMakers,
  }
}

/** Profil enregistré → réponses à l'écran. */
export const toProfile = (saved: ClientProfile): Profile => ({
  hairType: saved.hair_type as HairType,
  porosity: saved.porosity as Porosity,
  sensitiveSkin: saved.sensitive_skin,
  avoid: saved.allergies,
  goals: saved.goals.filter((goal): goal is Goal => goal in GOAL_LABELS),
  budget: saved.budget_max === null ? '' : String(saved.budget_max).replace('.', ','),
  africanMakers: saved.prefers_african_makers,
})
