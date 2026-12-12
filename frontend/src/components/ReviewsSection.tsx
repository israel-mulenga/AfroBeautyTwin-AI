import { Link } from 'react-router'
import { withAccents } from '../lib/french'
import type { TwinView } from '../lib/history'
import { isCancelled, listPurchases } from '../lib/purchases'

/** Les soins achetés, et pour chacun le lien pour dire comment il s'est passé : c'est ce qui apprend à son jumeau. */
export default function ReviewsSection({ view }: { view: TwinView }) {
  const purchases = listPurchases(view).filter(({ order }) => !isCancelled(order))

  return (
    <section aria-labelledby="avis" className="mt-14">
      <h2 id="avis" className="text-2xl sm:text-3xl">
        Mes avis
      </h2>
      {purchases.length === 0 ? (
        <p className="mt-3 text-lg">
          Après un achat, vous pourrez dire ici comment le soin s’est passé : votre jumeau en tiendra compte.{' '}
          <Link to="/soins" className="lien">
            Voir mes soins
          </Link>
        </p>
      ) : (
        <>
          <p className="mt-3 text-indigo-doux">Dites à votre jumeau comment chaque soin s’est passé.</p>
          <ul className="mt-5 border-b border-trait">
            {purchases.map(({ product, feedback }) => (
              <li key={product.id} className="flex flex-wrap items-center justify-between gap-x-6 gap-y-2 border-t border-trait py-4">
                <div>
                  <p className="font-bold">{withAccents(product.name)}</p>
                  {feedback && (
                    <p className="text-indigo-doux">
                      Votre note : {feedback.payload.rating} sur 5{feedback.payload.irritation && ', irritation signalée'}
                    </p>
                  )}
                </div>
                <Link
                  to={`/achats/${product.id}`}
                  className={feedback ? 'lien' : 'bouton max-sm:w-full'}
                  aria-label={`${feedback ? 'Voir mon avis' : 'Donner mon avis'} : ${withAccents(product.name)}`}
                >
                  {feedback ? 'Voir mon avis' : 'Donner mon avis'}
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  )
}
