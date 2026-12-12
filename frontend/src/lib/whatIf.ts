// Page « Et si ? » : ce que la personne change pour voir, et l'écart entre les deux classements.
import type { WhatIf } from './api'
import type { Recommendation, Weights } from './contract'
import { withAccents } from './french'
import { parseBudget } from './profile'

/** Poids en pourcentage, un par curseur. Le total fait toujours 100. */
export type Sliders = Weights

export const toSliders = ({ w1, w2, w3 }: Weights): Sliders => ({
  w1: Math.round(w1 * 100),
  w2: Math.round(w2 * 100),
  w3: Math.round(w3 * 100),
})

export const toWeights = ({ w1, w2, w3 }: Sliders): Weights => ({ w1: w1 / 100, w2: w2 / 100, w3: w3 / 100 })

/**
 * Déplace un curseur : les deux autres se partagent le reste, dans leur proportion de départ. Chaque
 * curseur montre ainsi exactement le pourcentage écrit à côté de lui.
 */
export function moveSlider(start: Sliders, key: keyof Sliders, value: number): Sliders {
  const [first, second] = (Object.keys(start) as (keyof Sliders)[]).filter((other) => other !== key)
  const total = start[first] + start[second]
  const rest = 100 - value
  const share = Math.round(total === 0 ? rest / 2 : (rest * start[first]) / total)
  return { ...start, [key]: value, [first]: share, [second]: rest - share }
}

export type Trial = { soldOut: string[]; sliders: Sliders; budget: string }

/** Seulement ce qui diffère d'aujourd'hui, ou null si rien n'a changé. Un budget mal écrit est ignoré. */
export function toWhatIf(trial: Trial, today: Trial): WhatIf | null {
  const budget = parseBudget(trial.budget)
  const changed: WhatIf = {
    soldOut: trial.soldOut,
    weights: JSON.stringify(trial.sliders) === JSON.stringify(today.sliders) ? null : toWeights(trial.sliders),
    budget: budget === parseBudget(today.budget) || Number.isNaN(budget) ? null : budget,
  }
  return changed.soldOut.length > 0 || changed.weights || changed.budget !== null ? changed : null
}

const ordinal = (rank: number) => (rank === 1 ? '1er' : `${rank}e`)

export type Movement = { direction: 'monte' | 'descend' | 'nouveau'; text: string }

/** Ce qui est arrivé à ce soin, ou null s'il garde sa place. */
export function movement(productId: string, rank: number, before: Recommendation[]): Movement | null {
  const old = before.findIndex(({ product_id }) => product_id === productId) + 1
  if (old === 0) return { direction: 'nouveau', text: 'nouveau' }
  if (old === rank) return null
  return { direction: old > rank ? 'monte' : 'descend', text: `était ${ordinal(old)}` }
}

/** Le résultat en une phrase. `after` est null tant que rien n'a changé. */
export function conclusion(before: Recommendation[], after: Recommendation[] | null): string {
  if (!after) return 'Rien n’a changé pour l’instant.'
  if (after.length === 0) return 'Plus aucun soin ne passe vos critères.'
  const ids = (list: Recommendation[]) => list.map(({ product_id }) => product_id).join()
  if (ids(after) === ids(before)) return 'Le classement ne bouge pas.'
  if (after[0].product_id !== before[0]?.product_id) return `${withAccents(after[0].name)} prend la première place.`
  return 'Le premier garde sa place, la suite change.'
}
