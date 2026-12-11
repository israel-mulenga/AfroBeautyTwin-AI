import { useCallback } from 'react'
import { Link, Navigate } from 'react-router'
import Loader from '../components/Loader'
import ProductFigure from '../components/ProductFigure'
import { fetchPurchases } from '../lib/api'
import { withAccents } from '../lib/french'
import { useProfile } from '../lib/profileStore'
import type { Purchase } from '../lib/purchases'

const formatDate = (date: string) =>
  new Date(date).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' })

export default function Purchases() {
  const { clientId } = useProfile()
  if (!clientId) return <Navigate to="/profil" replace />
  return <PurchaseList clientId={clientId} />
}

function PurchaseList({ clientId }: { clientId: string }) {
  const load = useCallback((signal: AbortSignal) => fetchPurchases(clientId, signal), [clientId])

  return (
    <>
      <title>Mes achats | AfroBeautyTwin</title>
      <Loader load={load} waiting="Nous cherchons vos achats…" failure="Vos achats n’ont pas pu être chargés.">
        {({ purchases }) => (
          <div className="max-w-[860px] py-8 lg:py-4">
            <h1 className="text-4xl sm:text-5xl">Mes achats</h1>
            <p className="mt-4 max-w-[60ch] text-lg">
              {purchases.length > 0
                ? 'Dites à votre jumeau comment chaque soin s’est passé : il en tiendra compte pour la suite.'
                : 'Vous n’avez encore rien commandé.'}
            </p>
            {purchases.length > 0 ? (
              <ul className="mt-8 border-b border-trait">
                {purchases.map((purchase) => (
                  <PurchaseRow key={purchase.product.id} {...purchase} />
                ))}
              </ul>
            ) : (
              <Link to="/soins" className="bouton mt-8 max-sm:w-full">
                Voir mes soins
              </Link>
            )}
          </div>
        )}
      </Loader>
    </>
  )
}

function PurchaseRow({ product, boughtAt, feedback }: Purchase) {
  const name = withAccents(product.name)

  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] items-center gap-x-5 gap-y-4 border-t border-trait py-6 sm:grid-cols-[88px_minmax(0,1fr)_auto] sm:gap-x-8">
      <ProductFigure category={product.category} className="w-full" />
      <div>
        <h2 className="text-2xl">{name}</h2>
        <p className="mt-1 text-indigo-doux">Commandé le {formatDate(boughtAt)}</p>
        {feedback && (
          <p className="mt-1 font-bold">
            Votre note : {feedback.payload.rating} sur 5{feedback.payload.irritation && ', irritation signalée'}
          </p>
        )}
      </div>
      <Link
        to={`/achats/${product.id}`}
        className={feedback ? 'lien max-sm:col-start-2' : 'bouton max-sm:col-span-2'}
        aria-label={`${feedback ? 'Voir mon avis' : 'Donner mon avis'} : ${name}`}
      >
        {feedback ? 'Voir mon avis' : 'Donner mon avis'}
      </Link>
    </li>
  )
}
