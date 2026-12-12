import { useState } from 'react'
import { Link } from 'react-router'
import { withAccents } from '../lib/french'
import { formatPrice } from '../lib/profile'
import { plural, type StockLine } from '../lib/salon'
import ProductPhoto from './ProductPhoto'
import Restock from './Restock'

/** Articles du salon. Ceux qui manquent se réapprovisionnent sans ouvrir leur fiche. */
export default function ArticleList({ lines }: { lines: StockLine[] }) {
  const [message, setMessage] = useState('')

  return (
    <>
      {/* Reste affiché même quand l'article, réapprovisionné, quitte la liste */}
      <p role="status" className="min-h-7 font-bold">
        {message}
      </p>
      <ul className="cascade border-b border-trait">
        {lines.map((line) => (
          <Article key={line.product.id} line={line} onRestocked={setMessage} />
        ))}
      </ul>
    </>
  )
}

type Props = { line: StockLine; onRestocked: (message: string) => void }

function Article({ line: { product, low, sold }, onRestocked }: Props) {
  const { id, category, price, stock, ingredients } = product
  const name = withAccents(product.name)

  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 gap-y-3 border-t border-trait py-5 sm:grid-cols-[88px_minmax(0,1fr)_auto]">
      <ProductPhoto category={category} className="w-full rounded-lg max-sm:self-start" />
      <div>
        <h3 className="titre text-xl">{name}</h3>
        <p className="text-indigo-doux">
          {withAccents(category)}, {formatPrice(price)}
        </p>
        <p>
          <span className={`font-bold ${stock === 0 ? 'text-bissap' : ''}`}>
            {stock === 0 ? 'Épuisé' : low ? `Plus que ${stock} en stock` : `${stock} en stock`}
          </span>
          {sold > 0 && `, ${plural(sold, 'vendu')} en 7 jours`}
        </p>
        {ingredients === null && <p className="text-indigo-doux">Liste d’ingrédients non vérifiée</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 max-sm:col-span-2 min-[360px]:max-sm:col-span-1 min-[360px]:max-sm:col-start-2 sm:justify-end">
        {low && <Restock productId={id} name={name} onDone={onRestocked} />}
        <Link to={`/salon/articles/${id}`} className="lien" aria-label={`Modifier : ${name}`}>
          Modifier
        </Link>
      </div>
    </li>
  )
}
