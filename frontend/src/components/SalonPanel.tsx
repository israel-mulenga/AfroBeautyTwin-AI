import type { SalonView } from '../lib/api'
import { plural, stockLines } from '../lib/salon'
import Facts from './Facts'
import Shelf from './Shelf'

/** Moitié droite du salon : son jumeau commercial, et les derniers articles placés sur le peigne. */
export default function SalonPanel({ view }: { view: SalonView }) {
  const lines = stockLines(view)
  const out = lines.filter(({ product }) => product.stock === 0).length
  const low = lines.filter((line) => line.low).length - out
  const unlabelled = lines.filter(({ product }) => product.ingredients === null).length
  const sold = lines.reduce((sum, line) => sum + line.sold, 0)

  return (
    <div className="flex h-28 items-center gap-4 overflow-hidden px-5 lg:h-full lg:flex-col lg:items-stretch lg:px-0">
      <div className="max-lg:order-2 lg:px-10 lg:pt-12 xl:px-14">
        <h2 className="text-lg lg:text-2xl">
          <span className="lg:hidden">Le jumeau du salon</span>
          <span className="max-lg:hidden">Ce que le jumeau du salon sait</span>
        </h2>
        <p className="text-sm text-indigo-clair lg:hidden">
          {plural(lines.length - out, 'article')} en rayon, {plural(out, 'épuisé')}
        </p>
        <div className="max-lg:hidden" aria-live="polite">
          <Facts
            rows={[
              ['En rayon', plural(lines.length - out, 'article')],
              ['Épuisés', plural(out, 'article')],
              ['Presque épuisés', plural(low, 'article')],
              ['Sans liste d’ingrédients', plural(unlabelled, 'article')],
              ['Vendus en 7 jours', plural(sold, 'article')],
            ]}
          />
        </div>
      </div>
      <Shelf categories={lines.slice(-4).map(({ product }) => product.category)} />
    </div>
  )
}
