import { useId, useState, type FormEvent } from 'react'
import { Link } from 'react-router'
import { restock } from '../lib/api'
import { withAccents } from '../lib/french'
import { formatPrice } from '../lib/profile'
import { plural, type StockLine } from '../lib/salon'
import ProductFigure from './ProductFigure'

/** Articles du salon. Ceux qui manquent se réassortissent sans ouvrir leur fiche. */
export default function ArticleList({ lines }: { lines: StockLine[] }) {
  const [message, setMessage] = useState('')

  return (
    <>
      {/* Reste affiché même quand l'article, réassorti, quitte la liste */}
      <p role="status" className="min-h-7 font-bold">
        {message}
      </p>
      <ul className="border-b border-trait">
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
    <li className="grid grid-cols-[64px_minmax(0,1fr)] items-center gap-x-5 gap-y-3 border-t border-trait py-5 sm:grid-cols-[72px_minmax(0,1fr)_auto]">
      <ProductFigure category={category} className="w-full max-sm:self-start" />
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
        {ingredients === null && <p className="text-indigo-doux">Liste d’ingrédients à compléter</p>}
      </div>
      <div className="flex flex-wrap items-center gap-x-5 max-sm:col-start-2 sm:justify-end">
        {low && <Restock productId={id} name={name} onDone={onRestocked} />}
        <Link to={`/salon/articles/${id}`} className="lien" aria-label={`Modifier : ${name}`}>
          Modifier
        </Link>
      </div>
    </li>
  )
}

function Restock({ productId, name, onDone }: { productId: string; name: string; onDone: (message: string) => void }) {
  const [quantity, setQuantity] = useState('10')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const id = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const received = /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0
    if (received === 0) return setError('Écrivez une quantité.')
    setError('')
    setSending(true)
    try {
      await restock(productId, received)
      onDone(`${name} : ${plural(received, 'article reçu', 'articles reçus')}.`)
    } catch (failure) {
      console.error(failure)
      setError('Réessayez dans un instant.')
    }
    setSending(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          Quantité reçue : {name}
        </label>
        <input
          id={id}
          className="champ w-16 px-2 text-center"
          inputMode="numeric"
          autoComplete="off"
          value={quantity}
          aria-invalid={!!error}
          aria-describedby={`${id}-erreur`}
          onChange={(event) => setQuantity(event.target.value)}
        />
        <button className="champ px-4 font-bold hover:border-indigo" aria-label={`Réassortir : ${name}`} disabled={sending}>
          Réassortir
        </button>
      </div>
      <p id={`${id}-erreur`} className="erreur" role="alert">
        {error}
      </p>
    </form>
  )
}
