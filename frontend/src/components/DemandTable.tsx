import { Link } from 'react-router'
import type { ApiDemand } from '../lib/contract'
import { withAccents } from '../lib/french'
import { plural } from '../lib/salon'

const SHOWN = 6

/**
 * Ce que les jumeaux des clientes attendent, face au stock : les soins placés en tête pour le plus de
 * clientes, et ceux qui manquent alors qu'ils l'auraient été.
 */
export default function DemandTable({ demand }: { demand: ApiDemand }) {
  const lines = demand.lines.slice(0, SHOWN)
  if (lines.length === 0) {
    return <p className="mt-3">Aucune cliente n’a encore de soins recommandés.</p>
  }

  return (
    <>
      <p className="mt-3 max-w-[60ch]">
        Les trois premiers soins du jumeau de chacune de vos {demand.clients} clientes, comparés à votre stock.
      </p>
      <ul className="mt-5 border-b border-trait">
        {lines.map(({ product_id, name, wanted_by, lost_to_stock_out, stock, low_stock, lead_time_days }) => {
          const short = wanted_by > 0 && stock < wanted_by
          return (
            <li key={product_id} className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1 border-t border-trait py-4">
              <div className="min-w-0">
                <Link to={`/salon/articles/${product_id}`} className="font-bold underline-offset-4 hover:underline">
                  {withAccents(name)}
                </Link>
                <p className="text-sm text-indigo-doux">
                  {stock === 0 ? 'Épuisé' : `Reste ${stock}`}
                  {lead_time_days !== null && `, livraison du fournisseur en ${plural(lead_time_days, 'jour')}`}
                </p>
              </div>
              <div className="text-right">
                <p className="font-bold">{wanted_by > 0 ? `En tête pour ${plural(wanted_by, 'cliente')}` : 'En tête pour personne'}</p>
                {lost_to_stock_out > 0 && (
                  <p className="font-bold text-bissap">
                    Manqué pour {plural(lost_to_stock_out, 'cliente')} : à réapprovisionner
                  </p>
                )}
                {lost_to_stock_out === 0 && (short || (low_stock && wanted_by > 0)) && (
                  <p className="font-bold text-bissap">Stock bas pour cette demande</p>
                )}
              </div>
            </li>
          )
        })}
      </ul>
    </>
  )
}
