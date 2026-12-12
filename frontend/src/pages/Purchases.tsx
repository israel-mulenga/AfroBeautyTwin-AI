import { useCallback, useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import Loader from '../components/Loader'
import { STATUS_LABELS } from '../components/OrderStep'
import ProductPhoto from '../components/ProductPhoto'
import { cancelOrder, fetchPurchases } from '../lib/api'
import type { ApiOrder } from '../lib/contract'
import { withAccents } from '../lib/french'
import { describeItems } from '../lib/orders'
import { formatPrice } from '../lib/profile'
import { plural } from '../lib/salon'
import { isCancellable, isCancelled, type Purchase } from '../lib/purchases'

/** Quand le salon prépare ou livre une commande, elle le voit en moins de cinq secondes. */
const REFRESH_MS = 4000

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export default function Purchases() {
  const clientId = useOutletContext<string>()
  const load = useCallback((signal: AbortSignal) => fetchPurchases(clientId, signal), [clientId])

  return (
    <>
      <title>Mes achats | AfroBeautyTwin</title>
      <Loader
        load={load}
        every={REFRESH_MS}
        waiting="Nous cherchons vos achats…"
        failure="Vos achats n’ont pas pu être chargés."
      >
        {({ purchases, orders, products }) => (
          <div className="max-w-[860px] py-8 lg:py-4">
            <h1 className="text-4xl sm:text-5xl">Mes achats</h1>
            <p className="mt-4 max-w-[60ch] text-lg">
              {purchases.length > 0
                ? 'Dites à votre jumeau comment chaque soin s’est passé : il en tiendra compte pour la suite.'
                : 'Vous n’avez encore rien commandé.'}
            </p>
            {purchases.length > 0 ? (
              <ul className="cascade mt-8 border-b border-trait">
                {purchases.map((purchase) => (
                  <PurchaseRow key={purchase.product.id} {...purchase} />
                ))}
              </ul>
            ) : (
              <Link to="/soins" className="bouton mt-8 max-sm:w-full">
                Voir mes soins
              </Link>
            )}

            {orders.length > 0 && (
              <section aria-labelledby="commandes" className="mt-14">
                <h2 id="commandes" className="text-2xl sm:text-3xl">
                  Mes commandes
                </h2>
                <p className="mt-3 text-indigo-doux">
                  {plural(orders.length, 'commande')}, la plus récente en haut. Le salon les prépare puis les livre.
                </p>
                <ul className="mt-5 border-b border-trait">
                  {orders
                    .toSorted((a, b) => b.created_at.localeCompare(a.created_at))
                    .map((order) => (
                      <OrderRow
                        key={order.order_id}
                        order={order}
                        nameOf={(id) => withAccents(products.find((product) => product.id === id)?.name ?? 'article retiré')}
                      />
                    ))}
                </ul>
              </section>
            )}
          </div>
        )}
      </Loader>
    </>
  )
}

function OrderRow({ order, nameOf }: { order: ApiOrder; nameOf: (id: string) => string }) {
  const lines = describeItems(order, nameOf)

  return (
    <li className="border-t border-trait py-5">
      <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
        <p className="min-w-0 break-words font-bold">{lines}</p>
        <p className="shrink-0 font-bold">{formatPrice(order.total)}</p>
      </div>
      <p className="mt-1 text-indigo-doux">Passée le {formatDate(order.created_at)}</p>
      <p className="mt-1 font-bold">{STATUS_LABELS[order.status]}</p>
      {isCancellable(order) && <CancelOrder orderId={order.order_id} name={lines} />}
    </li>
  )
}

function PurchaseRow({ product, order, feedback }: Purchase) {
  const name = withAccents(product.name)
  const cancelled = isCancelled(order)

  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 gap-y-4 border-t border-trait py-6 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-x-8">
      <ProductPhoto category={product.category} className={`w-full rounded-lg ${cancelled ? 'opacity-50' : ''}`} />
      <div>
        <h2 className="text-2xl">{name}</h2>
        <p className="mt-1 text-indigo-doux">Commandé le {formatDate(order.created_at)}</p>
        {/* L'état suit le salon : payée, préparée, livrée */}
        <p className="mt-1 font-bold">{cancelled ? 'Commande annulée' : `Commande ${STATUS_LABELS[order.status].toLowerCase()}`}</p>
        {feedback && (
          <p className="mt-1 font-bold">
            Votre note : {feedback.payload.rating} sur 5{feedback.payload.irritation && ', irritation signalée'}
          </p>
        )}
        {/* Après un avis, le produit a servi : il n'y a plus rien à annuler */}
        {!feedback && isCancellable(order) && <CancelOrder orderId={order.order_id} name={name} />}
      </div>
      {(feedback || !cancelled) && (
        <Link
          to={`/achats/${product.id}`}
          className={feedback ? 'lien max-sm:col-start-2' : 'bouton max-sm:col-span-2'}
          aria-label={`${feedback ? 'Voir mon avis' : 'Donner mon avis'} : ${name}`}
        >
          {feedback ? 'Voir mon avis' : 'Donner mon avis'}
        </Link>
      )}
    </li>
  )
}

function CancelOrder({ orderId, name }: { orderId: string; name: string }) {
  const [state, setState] = useState<'non' | 'à confirmer' | 'envoi' | 'échec'>('non')

  async function cancel() {
    setState('envoi')
    try {
      await cancelOrder(orderId)
    } catch (error) {
      console.error(error)
      setState('échec')
    }
  }

  return (
    <div>
      {state === 'à confirmer' || state === 'envoi' ? (
        <p className="flex flex-wrap items-center gap-x-5">
          <span>Annuler cette commande ?</span>
          <button type="button" autoFocus className="lien" disabled={state === 'envoi'} onClick={cancel}>
            Oui, l’annuler
          </button>
          <button type="button" className="lien" disabled={state === 'envoi'} onClick={() => setState('non')}>
            Non
          </button>
        </p>
      ) : (
        <button
          type="button"
          className="lien"
          aria-label={`Annuler la commande : ${name}`}
          onClick={() => setState('à confirmer')}
        >
          Annuler la commande
        </button>
      )}
      <p className="erreur" role="alert">
        {state === 'échec' && 'La commande n’a pas pu être annulée. Réessayez dans un instant.'}
      </p>
    </div>
  )
}
