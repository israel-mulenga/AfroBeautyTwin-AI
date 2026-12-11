// Ingrédients que le moteur sait écarter. La liste vient de l'API (GET /ingredients) : api.ts la charge
// une fois, et les textes de l'écran y retrouvent les noms courants.
import type { KnownIngredient } from './contract'

let known: KnownIngredient[] = []

export const setIngredients = (list: KnownIngredient[]) => {
  known = list
}

/**
 * Identifiants proposés au questionnaire, avec ceux déjà cochés. L'eau n'est pas proposée : presque tous
 * les soins en contiennent, la cocher par erreur viderait le catalogue.
 */
export const avoidableIngredients = (chosen: string[]) =>
  [...new Set([...known.map(({ id }) => id).filter((id) => id !== 'eau'), ...chosen])]

export const ingredientLabel = (id: string) => known.find((item) => item.id === id)?.label ?? id

const findByTerm = (term: string) => known.find(({ terms }) => terms.some((name) => term.includes(name)))

/** Nom d'étiquette → identifiant : « fragrance » → « parfum ». Un nom inconnu est gardé tel quel. */
export const termId = (term: string) => findByTerm(term)?.id ?? term

/** Nom d'étiquette → nom courant : « ricinus communis » → « ricin ». */
export const termName = (term: string) => findByTerm(term)?.label.toLowerCase() ?? term

/** Nom courant, puis celui de l'étiquette : « ricin (ricinus communis) ». */
export function termLabel(term: string): string {
  const name = termName(term)
  return name === term ? term : `${name} (${term})`
}
