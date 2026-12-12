import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import OrderStep from '../components/OrderStep'
import type { SalonView } from '../lib/api'
import { formatMoment, withAccents } from '../lib/french'
import { ORDER_TABS, countByTab, describeItems, filterOrders, type OrderTab } from '../lib/orders'
import { formatPrice, plainText } from '../lib/profile'
import { plural } from '../lib/salon'

/** Toutes les commandes du salon : à préparer, à livrer, livrées, annulées. Le geste suivant est sur chaque ligne. */
export default function SalonOrders() {
  const view = useOutletContext<SalonView>()
  const [tab, setTab] = useState<OrderTab>('à préparer')
  const [search, setSearch] = useState('')
  const counts = countByTab(view.orders)
  const shown = filterOrders(view.orders, tab, search)
  const nameOf = (id: string) => withAccents(view.products.find((product) => product.id === id)?.name ?? 'article retiré')

  return (
    <main className="max-w-[1000px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
      <title>Commandes | AfroBeautyTwin</title>
      <h1 className="text-4xl sm:text-5xl">Commandes</h1>
      <p className="mt-3 max-w-[60ch] text-lg">
        Préparez puis livrez : la cliente voit l’état de sa commande dans ses achats, sans recharger.
      </p>

      <div role="tablist" aria-label="Étape des commandes" className="mt-8 flex flex-wrap gap-x-7 gap-y-2 border-b border-trait">
        {ORDER_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`-mb-px border-b-2 py-2 font-bold ${tab === id ? 'border-bissap text-bissap' : 'border-transparent text-indigo-doux hover:text-indigo'}`}
            onClick={() => setTab(id)}
          >
            {label} <span className="font-normal">({counts[id]})</span>
          </button>
        ))}
      </div>

      <div className="mt-6 max-sm:w-full">
        <label htmlFor="recherche-commande" className="font-bold">
          Chercher une cliente
        </label>
        <input
          id="recherche-commande"
          type="search"
          className="champ mt-1.5 block w-full sm:w-72"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <p className="mt-4 text-indigo-doux" aria-live="polite">
        {shown.length === 0
          ? plainText(search).length > 0
            ? 'Aucune commande ne correspond.'
            : 'Aucune commande dans cet onglet.'
          : plural(shown.length, 'commande')}
      </p>

      <ul role="tabpanel" className="mt-2 border-b border-trait">
        {shown.map((order) => (
          <li key={order.order_id} className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 border-t border-trait py-5">
            <div className="min-w-0">
              <p className="break-words">
                <span className="font-bold">{order.client_name}</span>, {describeItems(order, nameOf)}
              </p>
              <p className="text-sm text-indigo-doux">{formatMoment(order.created_at)}</p>
              <OrderStep orderId={order.order_id} status={order.status} who={order.client_name ?? 'la cliente'} />
            </div>
            <p className="shrink-0 font-bold">{formatPrice(order.total)}</p>
          </li>
        ))}
      </ul>

      <p className="mt-8">
        <Link to="/salon" className="lien">
          Retour au tableau de bord
        </Link>
      </p>
    </main>
  )
}
