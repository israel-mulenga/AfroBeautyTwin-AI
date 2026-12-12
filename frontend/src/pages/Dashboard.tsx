import type { ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router'
import DemandTable from '../components/DemandTable'
import OrderStep from '../components/OrderStep'
import SalesComb from '../components/SalesComb'
import { StockAlert } from '../components/StockState'
import Live from '../components/Live'
import StockTable from '../components/StockTable'
import type { SalonView } from '../lib/api'
import { formatMoment, withAccents } from '../lib/french'
import { formatPrice } from '../lib/profile'
import { NEW_ARTICLE, stockLines } from '../lib/salon'

const SHOWN_ORDERS = 6

/** Le jumeau commercial : ce qui manque, ce qui se vend, et à qui. */
export default function Dashboard() {
  const view = useOutletContext<SalonView>()
  const { inventory, recent_orders, income_7d: income, low_stock_count: low } = view.salon
  const lines = stockLines(view)
  const sold = inventory.reduce((sum, { sales_7d }) => sum + sales_7d, 0)
  const unverified = view.products.filter(({ ingredients }) => ingredients === null).length
  const alerts = inventory.filter(({ irritation_alert, avg_rating }) => irritation_alert || (avg_rating != null && avg_rating < 3))
  const share = view.salon.african_share_7d

  return (
    <main className="arrivee max-w-[1240px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
      <title>Tableau de bord | AfroBeautyTwin</title>
      <div className="flex flex-wrap items-end justify-between gap-x-10 gap-y-5">
        <div>
          <h1 className="text-4xl sm:text-5xl">Tableau de bord</h1>
          <p className="mt-3 max-w-[60ch] text-lg">
            Le jumeau commercial du salon. Il se met à jour tout seul à chaque commande.
          </p>
        </div>
        <Link to={NEW_ARTICLE.to} className="bouton max-sm:w-full">
          {NEW_ARTICLE.label}
        </Link>
      </div>

      <dl className="chiffres cascade mt-9" aria-live="polite">
        <Figure
          value={<Live value={low} />}
          label={low > 1 ? 'produits en stock bas' : 'produit en stock bas'}
          icon={low > 0 && <StockAlert className="h-8 w-8" />}
        />
        <Figure value={<Live value={sold} />} label={sold > 1 ? 'articles vendus en 7 jours' : 'article vendu en 7 jours'} />
        <Figure value={<Live value={formatPrice(income)} />} label="de ventes en 7 jours" />
        <Figure
          value={<Live value={unverified} />}
          label={unverified > 1 ? 'listes d’ingrédients non vérifiées' : 'liste d’ingrédients non vérifiée'}
        />
      </dl>

      <Section title="Ce que vos clientes attendent">
        <DemandTable demand={view.demand} />
      </Section>

      <Section title="Retours à surveiller">
        <p className="mt-3">
          <Link to="/salon/avis" className="lien">
            Voir tous les avis ({view.feedback.length})
          </Link>
        </p>
        {alerts.length === 0 ? (
          <p className="mt-3">Aucune irritation répétée, aucune mauvaise note : rien à signaler.</p>
        ) : (
          <ul className="mt-5 border-b border-trait">
            {alerts.map(({ product_id, name, irritation_count = 0, feedback_count = 0, avg_rating }) => (
              <li key={product_id} className="flex flex-wrap items-baseline justify-between gap-x-6 border-t border-trait py-4">
                <Link to={`/salon/articles/${product_id}`} className="font-bold underline-offset-4 hover:underline">
                  {withAccents(name)}
                </Link>
                <p>
                  {irritation_count > 0 && (
                    <span className="font-bold text-bissap">
                      {irritation_count} irritation{irritation_count > 1 ? 's' : ''} signalée{irritation_count > 1 ? 's' : ''},{' '}
                    </span>
                  )}
                  {feedback_count} avis{avg_rating != null && `, note moyenne ${String(avg_rating).replace('.', ',')} sur 5`}
                </p>
              </li>
            ))}
          </ul>
        )}
      </Section>

      <Section title="Stock des produits">
        <StockTable lines={lines} />
      </Section>

      <div className="grid gap-x-16 lg:grid-cols-2">
        <Section title="Commandes récentes">
        <p className="mt-3">
          <Link to="/salon/commandes" className="lien">
            Voir toutes les commandes ({view.orders.length})
          </Link>
        </p>
          {recent_orders.length === 0 ? (
            <p className="mt-3">La première commande s’affichera ici dès qu’elle sera passée.</p>
          ) : (
            <ul className="cascade mt-5 border-b border-trait">
              {recent_orders.slice(0, SHOWN_ORDERS).map(({ order_id, client_name, items, created_at, total, status }) => (
                <li key={order_id} className="flex items-baseline justify-between gap-6 border-t border-trait py-4">
                  <div className="min-w-0">
                    <p className="break-words">
                      <span className="font-bold">{client_name}</span>,{' '}
                      {items.map(({ product_id, qty }) => nameOf(view, product_id) + (qty > 1 ? ` × ${qty}` : '')).join(', ')}
                    </p>
                    <p className="text-sm text-indigo-doux">{formatMoment(created_at)}</p>
                    <OrderStep orderId={order_id} status={status} who={client_name} />
                  </div>
                  <p className="shrink-0 font-bold">{formatPrice(total)}</p>
                </li>
              ))}
            </ul>
          )}
        </Section>

        <Section title="Ce qui se vend">
          {share != null && (
            <p className="mt-3">
              {Math.round(share * 100)} % des ventes de la semaine viennent de fabricants africains.
            </p>
          )}
          {sold > 0 ? <SalesComb lines={lines} /> : <p className="mt-3">Aucune vente sur les 7 derniers jours.</p>}
        </Section>
      </div>
    </main>
  )
}

const nameOf = ({ products }: SalonView, id: string) =>
  withAccents(products.find((product) => product.id === id)?.name ?? 'article retiré')

function Figure({ value, label, icon }: { value: ReactNode; label: string; icon?: ReactNode }) {
  return (
    <div className={icon ? 'text-bissap' : undefined}>
      <dt>{label}</dt>
      <dd className="titre flex items-center gap-2.5">
        {value}
        {icon}
      </dd>
    </div>
  )
}

function Section({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="mt-14 min-w-0">
      <h2 className="text-3xl">{title}</h2>
      {children}
    </section>
  )
}
