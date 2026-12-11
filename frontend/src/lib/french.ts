// Le moteur et le catalogue renvoient des textes sans accents. On les rétablit à l'affichage,
// sans changer le sens. À retirer quand l'API renverra des textes accentués (tâche J4).
import { termName } from './ingredients'
import { GOAL_LABELS } from './profile'

const WORDS: Record<string, string> = {
  adapte: 'adapté',
  apres: 'après',
  composes: 'composés',
  controle: 'contrôle',
  creme: 'crème',
  criteres: 'critères',
  definition: 'définition',
  demelage: 'démêlage',
  demelant: 'démêlant',
  eclat: 'éclat',
  evitez: 'évitez',
  ingredients: 'ingrédients',
  karite: 'karité',
  legere: 'légère',
  levres: 'lèvres',
  melange: 'mélange',
  parfume: 'parfumé',
  parfumes: 'parfumés',
  pepins: 'pépins',
  porosite: 'porosité',
  pre: 'pré',
  proteine: 'protéiné',
  proteines: 'protéines',
  reparateur: 'réparateur',
  reparation: 'réparation',
  repond: 'répond',
  rincage: 'rinçage',
  serum: 'sérum',
  vegetales: 'végétales',
  verifie: 'vérifié',
  verifiee: 'vérifiée',
}

/** « 11 décembre à 14:05 » */
export const formatMoment = (date: string) =>
  new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

const capitalize = (text: string) => text.charAt(0).toUpperCase() + text.slice(1)

export function withAccents(text: string): string {
  const accented = text
    .replace(/\p{L}+/gu, (word) => {
      const found = WORDS[word.toLowerCase()]
      if (!found) return word
      return word[0] === word[0].toUpperCase() ? capitalize(found) : found
    })
    .replace(/\ba (la|vos)\b/g, 'à $1')
    .replace(/'/g, '’')
    .replace(/ ([:?!])/g, ' $1')
  return capitalize(accented)
}

/** Les envies et les ingrédients y sont cités par identifiant : on remet le nom vu à l'écran. */
export function formatReason(reason: string): string {
  const [label, items] = reason.split(' : ')
  if (!items) return withAccents(reason)
  const names = items
    .split(', ')
    .map((item) => (item in GOAL_LABELS ? GOAL_LABELS[item as keyof typeof GOAL_LABELS].toLowerCase() : termName(item)))
  return `${withAccents(label)} : ${[...new Set(names)].join(', ')}`
}
