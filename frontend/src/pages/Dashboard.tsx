import type { ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router'
import ArticleList from '../components/ArticleList'
import SalesComb from '../components/SalesComb'
import { SIMULATED, type SalonView } from '../lib/api'
import { formatMoment, withAccents } from '../lib/french'
import { formatPrice } from '../lib/profile'
import { plural, stockLines } from '../lib/salon'
import { notifyTwinChange } from '../lib/twinChanges'
import { resetMocks } from '../mocks/server'

const SHOWN_LOW = 4
const SHOWN_ORDERS = 6

/** Tableau de bord : d'abord ce qui demande un geste, puis ce qui se vend et à qui. */
export default function Dashboard() {
  const view = useOutletContext<SalonView>()
  const lines = stockLines(view)
  const low = lines.filter((line) => line.low).sort((a, b) => a.product.stock - b.product.stock)
  const { orders } = view.salon
  const total = orders.reduce((sum, order) => sum + order.total, 0)

  function reset() {
    if (!window.confirm('Effacer les comptes, les commandes et les articles ajoutés, pour revenir au catalogue de départ ?')) return
    resetMocks()
    notifyTwinChange()
  }

  return (
    <div className="max-w-[860px] py-8 lg:py-4">
      <title>Tableau de bord | AfroBeautyTwin</title>
      <h1 className="text-4xl sm:text-5xl" aria-live="polite">
        {orders.length === 0 ? 'Le salon est ouvert' : plural(orders.length, 'commande reçue', 'commandes reçues')}
      </h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        {orders.length === 0
          ? 'Pas encore de commande. Placez vos articles : chaque jumeau propose aussitôt ceux qui conviennent à sa personne.'
          : `${formatPrice(total)} au total. Le stock baisse tout seul à chaque commande.`}
      </p>
      <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to="/salon/articles/nouveau" className="bouton max-sm:w-full">
          Placer un article
        </Link>
        <Link to="/salon/articles" className="lien">
          Voir mes {lines.length} articles
        </Link>
      </div>

      <Section title="À réassortir">
        {low.length === 0 ? (
          <p className="mt-3">Rien ne manque en rayon.</p>
        ) : (
          <p className="mt-2 text-indigo-doux">Un article épuisé n’est plus proposé à personne.</p>
        )}
        <ArticleList lines={low.slice(0, SHOWN_LOW)} />
        {low.length > SHOWN_LOW && (
          <Link to="/salon/articles?manque" className="lien mt-3">
            Voir les {low.length} articles à réassortir
          </Link>
        )}
      </Section>

      <Section title="Articles vendus en 7 jours">
        {lines.some(({ sold }) => sold > 0) ? (
          <SalesComb lines={lines} />
        ) : (
          <p className="mt-3">Aucune vente sur les 7 derniers jours.</p>
        )}
      </Section>

      <Section title="Dernières commandes">
        {orders.length === 0 ? (
          <p className="mt-3">La première commande s’affichera ici dès qu’elle sera passée.</p>
        ) : (
          <ul className="mt-5 border-b border-trait">
            {orders.slice(0, SHOWN_ORDERS).map(({ id, client_name, items, created_at, total }) => (
              <li key={id} className="flex items-baseline justify-between gap-6 border-t border-trait py-4">
                <div className="min-w-0">
                  <p className="break-words">
                    <span className="font-bold">{client_name}</span>,{' '}
                    {items.map(({ product_id, qty }) => nameOf(view, product_id) + (qty > 1 ? ` × ${qty}` : '')).join(', ')}
                  </p>
                  <p className="text-sm text-indigo-doux">{formatMoment(created_at)}</p>
                </div>
                <p className="shrink-0 font-bold">{formatPrice(total)}</p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      {SIMULATED && (
        <div className="mt-14 border-t border-trait pt-5">
          <button type="button" className="lien" onClick={reset}>
            Remettre la démonstration à zéro
          </button>
        </div>
      )}
    </div>
  )
}

const nameOf = ({ products }: SalonView, id: string) =>
  withAccents(products.find((product) => product.id === id)?.name ?? 'article retiré')

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14">
      <h2 className="text-3xl">{title}</h2>
      {children}
    </section>
  )
}
