import { Link, NavLink, Outlet, useLocation } from 'react-router'
import logo from '../assets/logo/logo-horizontal.svg'
import symbol from '../assets/logo/symbole.svg'
import { useProfile } from '../lib/profileStore'
import TwinPanel from './TwinPanel'

/** L'écran reprend le logo : la personne à gauche, son jumeau à droite. */
export default function Layout() {
  const { profile, created } = useProfile()
  const { pathname } = useLocation()
  const welcome = pathname === '/'

  return (
    <div className="grid min-h-svh grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto] lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)] lg:grid-rows-[auto_1fr_auto]">
      <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-14 lg:py-7">
        <Link to="/" aria-label="AfroBeautyTwin, accueil">
          <picture>
            {/* Sur téléphone, le symbole seul laisse la place aux liens */}
            {created && <source media="(max-width: 639px)" srcSet={symbol} />}
            <img src={logo} alt="" className="h-11 w-auto lg:h-14" />
          </picture>
        </Link>
        {created && (
          <nav aria-label="Principale" className="flex gap-6">
            <NavLink to="/jumeau" className="lien">
              Mon jumeau
            </NavLink>
            <NavLink to="/soins" className="lien">
              Mes soins
            </NavLink>
          </nav>
        )}
      </header>

      <aside
        aria-label="Votre jumeau"
        className={`bg-indigo text-white lg:sticky lg:top-0 lg:order-none lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:h-svh ${welcome ? 'max-lg:order-3' : ''}`}
      >
        <TwinPanel profile={profile} welcome={welcome} />
      </aside>

      <main className={`px-5 sm:px-8 lg:px-14 ${welcome ? 'max-lg:order-2' : ''}`}>
        <Outlet />
      </main>

      <footer className="px-5 py-6 text-sm text-indigo-doux sm:px-8 max-lg:order-4 lg:px-14">
        <p className="max-w-[62ch]">
          AfroBeautyTwin aide à choisir des produits cosmétiques. Il ne pose aucun diagnostic et ne
          propose aucun traitement.
        </p>
      </footer>
    </div>
  )
}
