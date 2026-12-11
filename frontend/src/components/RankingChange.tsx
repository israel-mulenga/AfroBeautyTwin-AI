import type { Product, Recommendation } from '../lib/contract'
import { withAccents } from '../lib/french'
import { conclusion, movement, type Movement } from '../lib/whatIf'
import ProductPhoto from './ProductPhoto'

type Props = {
  products: Product[]
  before: Recommendation[]
  /** null tant que rien n'a changé. */
  after: Recommendation[] | null
  failed: boolean
}

/**
 * Les deux classements côte à côte, reliés soin par soin : les mèches se croisent quand l'ordre change.
 * Sur téléphone, un bandeau garde le nouveau classement à l'écran pendant les réglages.
 */
export default function RankingChange({ products, before, after, failed }: Props) {
  const current = after ?? before
  const rows = Math.max(before.length, current.length, 1)
  const categoryOf = (id: string) => products.find((product) => product.id === id)?.category ?? ''
  const gone = before.filter(({ product_id }) => !current.some((item) => item.product_id === product_id))

  return (
    <div className="px-5 py-3.5 sm:px-8 lg:flex lg:h-full lg:flex-col lg:px-8 lg:pt-10 lg:pb-8 xl:px-12">
      {/* Sur téléphone, les flèches suffisent : une phrase de longueur variable ferait sauter la page */}
      <p
        role="status"
        className={`titre leading-snug lg:min-h-[2.6em] lg:text-2xl ${failed || current.length === 0 ? '' : 'max-lg:sr-only'}`}
      >
        {failed ? 'La simulation n’a pas répondu. Changez un réglage pour réessayer.' : conclusion(before, after)}
      </p>

      {/* Téléphone et tablette */}
      {!failed && current.length > 0 && (
        <p className="titre lg:hidden">{after ? 'Après ce changement' : 'Votre classement aujourd’hui'}</p>
      )}
      {/* Les noms vont à la ligne. Les plus longs du catalogue, invisibles, fixent la hauteur du bandeau :
          elle ne change pas pendant les réglages, et rien ne glisse sous le doigt */}
      <div className="mt-1 grid lg:hidden">
        <PhoneRanking items={longestNames(products, Math.max(3, rows))} hidden />
        <PhoneRanking items={current} before={before} />
      </div>

      {/* Grand écran */}
      <div className="mt-4 grid min-h-0 flex-1 grid-cols-[minmax(0,1fr)_44px_minmax(0,1fr)] grid-rows-[auto_minmax(0,1fr)] gap-x-3 max-lg:hidden 2xl:grid-cols-[minmax(0,1fr)_72px_minmax(0,1fr)]">
        <div className="col-span-3 grid grid-cols-subgrid border-b border-white/25 pb-2">
          <h2 className="font-sans text-base font-bold">Aujourd’hui</h2>
          <h2 className="col-start-3 font-sans text-base font-bold">Après</h2>
        </div>

        <Ranking rows={rows} items={before} categoryOf={categoryOf} faded={gone} />
        <Strands rows={rows} before={before} after={current} />
        <Ranking rows={rows} items={current} categoryOf={categoryOf} before={before} />
      </div>
      <p className="min-h-[1.55em] text-indigo-clair max-lg:hidden">
        {gone.length > 0 && `Plus proposé : ${gone.map(({ name }) => withAccents(name)).join(', ')}.`}
      </p>
    </div>
  )
}

type Named = Pick<Recommendation, 'product_id' | 'name'>

/** Les noms du catalogue qui prennent le plus de place. */
function longestNames(products: Product[], count: number): Named[] {
  return products
    .map(({ id, name }) => ({ product_id: id, name }))
    .toSorted((a, b) => b.name.length - a.name.length)
    .slice(0, count)
}

type PhoneRankingProps = { items: Named[]; before?: Recommendation[]; hidden?: boolean }

function PhoneRanking({ items, before = [], hidden = false }: PhoneRankingProps) {
  return (
    <ol className={`leading-snug [grid-area:1/1] max-sm:text-sm ${hidden ? 'invisible' : ''}`} aria-hidden={hidden || undefined}>
      {items.map(({ product_id, name }, i) => (
        // Un nom sur deux lignes reprend sous son début, pas sous le numéro
        <li key={product_id} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-baseline gap-x-1.5">
          <span>{i + 1}.</span>
          <span>{withAccents(name)}</span>
          <span className="ml-2.5">
            {/* La copie invisible réserve aussi la place du plus long repère */}
            <Moved movement={hidden ? { direction: 'monte', text: `était ${items.length}e` } : movement(product_id, i + 1, before)} />
          </span>
        </li>
      ))}
    </ol>
  )
}

type RankingProps = {
  rows: number
  items: Recommendation[]
  categoryOf: (productId: string) => string
  /** Donné pour le nouveau classement : chaque soin dit s'il a bougé. */
  before?: Recommendation[]
  faded?: Recommendation[]
}

function Ranking({ rows, items, categoryOf, before, faded = [] }: RankingProps) {
  return (
    // Lignes de même hauteur dans les deux listes, pour que les mèches tombent en face
    <ol className="grid" style={{ gridTemplateRows: `repeat(${rows}, minmax(0, 1fr))` }}>
      {items.map((item, i) => (
        <li
          key={item.product_id}
          className={`flex min-w-0 items-center gap-x-3 transition-opacity ${
            faded.includes(item) ? 'opacity-70' : ''
          }`}
        >
          <ProductPhoto category={categoryOf(item.product_id)} className="w-12 shrink-0 rounded-lg max-xl:hidden 2xl:w-16" />
          <div className="min-w-0 leading-snug">
            <p className="line-clamp-4 font-bold">
              {i + 1}. {withAccents(item.name)}
            </p>
            <p className="text-sm text-indigo-clair">{Math.round(item.score * 100)} sur 100</p>
            {before && <Moved movement={movement(item.product_id, i + 1, before)} />}
          </div>
        </li>
      ))}
    </ol>
  )
}

/** Une flèche et des mots : le sens ne dépend jamais de la couleur seule. */
function Moved({ movement: moved }: { movement: Movement | null }) {
  if (!moved) return null
  return (
    <span className="flex shrink-0 items-center gap-1.5 text-sm font-bold text-karite">
      {moved.direction !== 'nouveau' && (
        <svg viewBox="0 0 10 8" className={`w-2.5 ${moved.direction === 'descend' ? 'rotate-180' : ''}`} aria-hidden="true">
          <path d="M5 0 10 8H0Z" fill="currentColor" />
        </svg>
      )}
      <span>
        {moved.direction !== 'nouveau' && <span className="sr-only">{moved.direction}, </span>}
        {moved.text}
      </span>
    </span>
  )
}

/** Une mèche par soin, de son ancienne place à la nouvelle. Elle entre ou sort par le bas. */
function Strands({ rows, before, after }: { rows: number; before: Recommendation[]; after: Recommendation[] }) {
  const height = (rank: number) => ((rank + 0.5) / rows) * 100
  const rankIn = (list: Recommendation[], id: string) => list.findIndex(({ product_id }) => product_id === id)
  const ids = [...new Set([...before, ...after].map(({ product_id }) => product_id))]

  return (
    <svg viewBox="0 0 100 100" preserveAspectRatio="none" className="size-full overflow-hidden" fill="none" aria-hidden="true">
      {ids.map((id) => {
        const [from, to] = [rankIn(before, id), rankIn(after, id)]
        const start = from < 0 ? 110 : height(from)
        const end = to < 0 ? 110 : height(to)
        const color = to < 0 ? 'text-indigo-clair/50' : from === to ? 'text-indigo-clair' : 'text-karite'
        return (
          <path
            key={id}
            d={`M0 ${start}C55 ${start} 45 ${end} 100 ${end}`}
            className={`brin ${color}`}
            stroke="currentColor"
            strokeWidth={to === 0 ? 7 : 4}
            vectorEffect="non-scaling-stroke"
          />
        )
      })}
    </svg>
  )
}
