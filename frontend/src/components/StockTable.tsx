import { useState } from 'react'
import { Link } from 'react-router'
import { withAccents } from '../lib/french'
import { byUrgency, reorder, type StockLine } from '../lib/salon'
import Live from './Live'
import ProductPhoto from './ProductPhoto'
import Restock from './Restock'
import StockState from './StockState'

const SHOWN = 10
const COLUMNS = ['Produit', 'Stock', 'Seuil', 'État', 'Vendus en 7\u00a0jours', 'Réapprovisionnement']

/**
 * Stock du salon, ce qui manque en premier. Sur téléphone, chaque ligne se replie en fiche : les rôles
 * sont écrits, car un tableau affiché autrement perd les siens.
 */
export default function StockTable({ lines }: { lines: StockLine[] }) {
  const [onlyLow, setOnlyLow] = useState(false)
  const [all, setAll] = useState(false)
  const [message, setMessage] = useState('')
  const found = lines.filter(({ low }) => low || !onlyLow).sort(byUrgency)
  const shown = all ? found : found.slice(0, SHOWN)

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-x-8">
        <label className="coche">
          <input type="checkbox" checked={onlyLow} onChange={() => setOnlyLow(!onlyLow)} />
          <span>Stock bas seulement</span>
        </label>
        {/* Reste affiché même quand l'article, réapprovisionné, change de place */}
        <p role="status" className="font-bold">
          {message}
        </p>
      </div>
      {found.length === 0 ? (
        <p className="mt-3">Rien ne manque en rayon.</p>
      ) : (
        <table role="table" className="stock mt-2">
          <thead role="rowgroup">
            <tr role="row">
              {COLUMNS.map((label) => (
                <th key={label} role="columnheader" scope="col">
                  {label}
                </th>
              ))}
              <th role="columnheader" scope="col">
                <span className="sr-only">Réapprovisionner</span>
              </th>
            </tr>
          </thead>
          <tbody role="rowgroup">
            {shown.map((line) => (
              <Row key={line.product.id} line={line} onRestocked={setMessage} />
            ))}
          </tbody>
        </table>
      )}
      <div className="mt-3 flex flex-wrap items-center justify-between gap-x-8 gap-y-1">
        {found.length > SHOWN && (
          <button type="button" className="lien" aria-expanded={all} onClick={() => setAll(!all)}>
            {all ? `Voir les ${SHOWN} premiers` : `Voir les ${found.length} produits`}
          </button>
        )}
        <p className="text-sm text-indigo-doux">
          « À commander maintenant » : l’article est épuisé, ou, au rythme des ventes des 7 derniers jours, il sera épuisé
          avant la livraison de son fournisseur.
        </p>
      </div>
    </>
  )
}

function Row({ line, onRestocked }: { line: StockLine; onRestocked: (message: string) => void }) {
  const { product, low, threshold, sold, supplier } = line
  const signal = reorder(line)
  const name = withAccents(product.name)

  return (
    <tr role="row">
      <th role="rowheader" scope="row">
        <div className="flex items-center gap-4">
          <ProductPhoto category={product.category} className="w-13 shrink-0 rounded-md" />
          <div className="min-w-0">
            <Link to={`/salon/articles/${product.id}`} className="font-bold underline-offset-4 hover:underline">
              {name}
            </Link>
            {supplier && (
              <span className="block text-sm text-indigo-doux">
                {supplier.name}
                {supplier.days !== null && `, livraison en ${supplier.days} j`}
              </span>
            )}
            {product.ingredients === null && (
              <span className="block text-sm text-indigo-doux">Liste d’ingrédients non vérifiée</span>
            )}
          </div>
        </div>
      </th>
      <td role="cell" data-label="Stock" className="font-bold">
        <Live value={product.stock} />
      </td>
      <td role="cell" data-label="Seuil">
        {threshold}
      </td>
      <td role="cell" data-label="État">
        <StockState stock={product.stock} low={low} />
      </td>
      <td role="cell" data-label="Vendus en 7 jours">
        {sold}
      </td>
      <td role="cell" data-label="Réapprovisionnement">
        {signal.now ? <span className="font-bold text-bissap">{signal.text}</span> : <span className="text-indigo-doux">Rien à faire</span>}
      </td>
      <td role="cell" className="geste">
        {(low || signal.now) && <Restock productId={product.id} name={name} onDone={onRestocked} />}
      </td>
    </tr>
  )
}
