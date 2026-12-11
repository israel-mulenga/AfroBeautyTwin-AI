import { Link } from 'react-router'
import { withAccents } from '../lib/french'
import { plural, type StockLine } from '../lib/salon'

const SHOWN = 8

/** Ventes en forme de peigne couché : une dent par article, d'autant plus longue qu'il s'est vendu. */
export default function SalesComb({ lines }: { lines: StockLine[] }) {
  const sales = lines.filter(({ sold }) => sold > 0).sort((a, b) => b.sold - a.sold)
  const others = sales.slice(SHOWN).reduce((sum, { sold }) => sum + sold, 0)
  const longest = sales[0]?.sold ?? 1

  return (
    <>
      <ul className="peigne-ventes mt-5">
        {sales.slice(0, SHOWN).map(({ product, sold, daysLeft }) => (
          <li key={product.id}>
            <div className="min-w-0 py-2.5 pr-4 leading-snug">
              <Link to={`/salon/articles/${product.id}`} className="font-bold underline-offset-4 hover:underline">
                {withAccents(product.name)}
              </Link>
              <span className="block text-sm text-indigo-doux">
                {product.stock === 0 ? 'Épuisé' : `Reste ${product.stock}`}
                {daysLeft !== null && daysLeft > 0 && (
                  <span className="max-sm:hidden">, environ {plural(Math.ceil(daysLeft), 'jour')} à ce rythme</span>
                )}
              </span>
            </div>
            <div className="dos flex items-center gap-2.5">
              <span className="dent" style={{ width: `calc((100% - 3rem) * ${sold / longest})` }} />
              <span className="font-bold">
                {sold}
                <span className="sr-only"> {sold > 1 ? 'vendus' : 'vendu'}</span>
              </span>
            </div>
          </li>
        ))}
      </ul>
      {others > 0 && <p className="mt-3 text-indigo-doux">Et {plural(others, 'autre vente')}.</p>}
    </>
  )
}
