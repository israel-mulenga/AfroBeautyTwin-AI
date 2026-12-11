// Ingrédients que le moteur sait écarter. La liste vient de l'API (GET /ingredients) : api.ts la charge
// une fois, et les textes de l'écran y retrouvent les noms courants.
import type { KnownIngredient } from './contract'
import { plainText } from './profile'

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

/**
 * Ingrédient saisi par le salon → nom d'étiquette. Sans cela, « beurre de karité » ne serait jamais
 * retrouvé par une personne qui évite le karité.
 */
function toTerm(text: string): string {
  const value = text.trim().toLowerCase()
  if (findByTerm(value)) return value
  const name = plainText(value)
  const found = known.find(({ id, label }) =>
    // « Eau de rose » n'est pas de l'eau
    id === 'eau' ? name === 'eau' : new RegExp(`\\b${plainText(label)}s?\\b`).test(name),
  )
  return found?.terms[0] ?? value
}

/** Liste recopiée d'une étiquette → noms que le moteur sait retrouver. */
export function parseIngredients(text: string): string[] {
  const items = text
    .replace(/^\s*ingr[ée]dients?\s*:/i, '')
    .split(/[;\n•]|,(?!\d)/) // la virgule de « 1,2-hexanediol » ne sépare rien
    .map((item) => toTerm(item.replace(/(?<!denat)\.\s*$/i, ''))) // point final, pas « alcohol denat. »
  return [...new Set(items)].filter(Boolean)
}
