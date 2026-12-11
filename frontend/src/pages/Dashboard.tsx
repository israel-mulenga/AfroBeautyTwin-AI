import type { ReactNode } from 'react'
import { Link, useOutletContext } from 'react-router'
import Footer from '../components/Footer'
import SalesComb from '../components/SalesComb'
import { StockAlert } from '../components/StockState'
import StockTable from '../components/StockTable'
import { SIMULATED, type SalonView } from '../lib/api'
import { formatMoment, withAccents } from '../lib/french'
import { formatPrice } from '../lib/profile'
import { NEW_ARTICLE, stockLines } from '../lib/salon'
import { notifyTwinChange } from '../lib/twinChanges'
import { resetMocks } from '../mocks/server'

const SHOWN_ORDERS = 6

/** Le jumeau commercial : ce qui manque, ce qui se vend, et à qui. */
export default function Dashboard() {
  const view = useOutletContext<SalonView>()
  const { inventory, recent_orders, low_stock_count: low } = view.salon
  const lines = stockLines(view)
  const sold = inventory.reduce((sum, { sales_7d }) => sum + sales_7d, 0)
  const income = inventory.reduce((sum, { sales_7d, price }) => sum + sales_7d * price, 0)
  const unverified = view.products.filter(({ ingredients }) => ingredients === null).length

  function reset() {
    if (!window.confirm('Effacer les comptes, les commandes et les articles ajoutés, pour revenir au catalogue de départ ?')) return
    resetMocks()
    notifyTwinChange()
  }

  return (
    <>
      <main className="max-w-[1240px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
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

        <dl className="chiffres mt-9" aria-live="polite">
          <Figure
            value={low}
            label={low > 1 ? 'produits en stock bas' : 'produit en stock bas'}
            icon={low > 0 && <StockAlert className="h-8 w-8" />}
          />
          <Figure value={sold} label={sold > 1 ? 'articles vendus en 7 jours' : 'article vendu en 7 jours'} />
          <Figure value={formatPrice(income)} label="de ventes en 7 jours" />
          <Figure
            value={unverified}
            label={unverified > 1 ? 'listes d’ingrédients non vérifiées' : 'liste d’ingrédients non vérifiée'}
          />
        </dl>

        <Section title="Stock des produits">
          <StockTable lines={lines} />
        </Section>

        <div className="grid gap-x-16 lg:grid-cols-2">
          <Section title="Commandes récentes">
            {recent_orders.length === 0 ? (
              <p className="mt-3">La première commande s’affichera ici dès qu’elle sera passée.</p>
            ) : (
              <ul className="mt-5 border-b border-trait">
                {recent_orders.slice(0, SHOWN_ORDERS).map(({ order_id, client_name, items, created_at, total }) => (
                  <li key={order_id} className="flex items-baseline justify-between gap-6 border-t border-trait py-4">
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

          <Section title="Ce qui se vend">
            {sold > 0 ? <SalesComb lines={lines} /> : <p className="mt-3">Aucune vente sur les 7 derniers jours.</p>}
          </Section>
        </div>

        {SIMULATED && (
          <div className="mt-14 border-t border-trait pt-5">
            <button type="button" className="lien" onClick={reset}>
              Remettre la démonstration à zéro
            </button>
          </div>
        )}
      </main>
      <Footer />
    </>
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
