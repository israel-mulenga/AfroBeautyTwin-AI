import { POROSITIES, scentOf, type Draft } from '../lib/article'
import { withAccents } from '../lib/french'
import { parseIngredients, termName } from '../lib/ingredients'
import { GOAL_LABELS, formatPrice, parseBudget } from '../lib/profile'
import { plural } from '../lib/salon'
import { HAIR_TYPES } from '../lib/strands'
import CombEdge from './CombEdge'
import Facts from './Facts'
import ProductPhoto from './ProductPhoto'

const SCENT = {
  inconnu: null,
  parfum: 'contient du parfum',
  composés: 'contient des composés parfumés',
  sans: 'sans parfum',
}

const SHOWN = 6

/** Les premiers de la liste sont les plus présents dans le produit. */
function summary(ingredients: string[]): string {
  const rest = ingredients.length - SHOWN
  return ingredients.slice(0, SHOWN).map(termName).join(', ') + (rest > 0 ? ` et ${plural(rest, 'autre')}` : '')
}

/** Moitié droite de la fiche : le jumeau de l'article, tel que les jumeaux des personnes le liront. */
export default function ArticlePanel({ draft }: { draft: Draft }) {
  const { name, category, hairTypes, porosities, goals, labelMissing, evidence, africanMaker } = draft
  const price = parseBudget(draft.price)
  const ingredients = labelMissing ? null : parseIngredients(draft.label)
  const title = name.trim() || 'Votre article'
  const kind = category && withAccents(category)

  return (
    <div className="flex h-28 items-center gap-4 overflow-hidden px-5 lg:h-full lg:flex-col lg:items-stretch lg:px-0">
      <div className="max-lg:order-2 lg:px-10 lg:pt-10 xl:px-14">
        <h2 className="line-clamp-2 text-lg break-words lg:text-2xl">{title}</h2>
        <p className="text-sm text-indigo-clair lg:hidden">{kind ?? 'Il prend forme au fil de la fiche.'}</p>
        <div className="max-lg:hidden">
          <Facts
            rows={[
              ['Genre', kind],
              ['Prix', price ? formatPrice(price) : null],
              ['En stock', draft.stock.trim() || null],
              ['Cheveux', hairTypes.length === HAIR_TYPES.length ? 'tous les types' : hairTypes.join(', ') || null],
              ['Porosité', porosities.length === POROSITIES.length ? 'toutes' : porosities.join(', ') || null],
              ['Aide à', goals.map((goal) => GOAL_LABELS[goal]).join(', ') || null],
              ['Contient', ingredients ? summary(ingredients) || null : 'liste inconnue, ce sera signalé'],
              ['Parfum', SCENT[scentOf(ingredients)] ?? (labelMissing ? 'inconnu' : null)],
              ['Fabrication', africanMaker ? 'africaine' : 'non précisée'],
              ['Preuves', evidence === null ? 'inconnues, ce sera signalé' : `${evidence} sur 3`],
            ]}
          />
        </div>
      </div>
      {/* Fond blanc : les dents du peigne débouchent sur la page */}
      <div className="relative shrink-0 max-lg:w-20 lg:mt-7 lg:min-h-0 lg:flex-1 lg:bg-white">
        <ProductPhoto
          category={category ?? 'soin cheveux'}
          className="w-full max-lg:rounded-lg lg:absolute lg:inset-0 lg:aspect-auto lg:h-full"
        />
        <CombEdge
          cutout
          className="absolute inset-x-0 -bottom-px aspect-[576/208] max-h-[30%] w-full text-white max-lg:hidden"
        />
      </div>
    </div>
  )
}
