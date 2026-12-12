import { Link, Navigate, NavLink, Outlet } from 'react-router'
import logo from '../assets/logo/logo-horizontal-blanc.svg'
import { fetchSalon, salonLogOut } from '../lib/api'
import { NEW_ARTICLE, SALON_PAGES } from '../lib/salon'
import { useSession } from '../lib/session'
import Loader from './Loader'

/** Une commande passée sur un autre appareil apparaît en moins de cinq secondes. */
const REFRESH_MS = 4000

/** Espace salon : sa barre latérale sur grand écran, et son jumeau commercial, toujours à jour. */
export default function SalonLayout() {
  const session = useSession()
  if (session?.role !== 'salon') return <Navigate to="/salon/connexion" replace />

  return (
    <div className="xl:grid xl:grid-cols-[248px_minmax(0,1fr)] xl:[--nav:0px]">
      <aside className="sticky top-0 flex h-svh flex-col bg-indigo pt-7 pb-6 text-white max-xl:hidden">
        <Link to="/salon" aria-label="AfroBeautyTwin, tableau de bord du salon" className="mx-6">
          <img src={logo} alt="" className="h-11 w-auto" />
        </Link>
        <nav aria-label="Espace salon" className="mt-10 grid gap-1">
          {[...SALON_PAGES, NEW_ARTICLE].map(({ to, label }) => (
            <NavLink key={to} to={to} end className="barre-lien">
              {label}
            </NavLink>
          ))}
        </nav>
        <Link to="/" className="barre-lien mt-auto">
          Retour à la boutique
        </Link>
        <button type="button" className="barre-lien text-left" onClick={salonLogOut}>
          Se déconnecter
        </button>
      </aside>
      <div className="min-w-0">
        <Loader
          load={fetchSalon}
          every={REFRESH_MS}
          waiting="Le salon ouvre…"
          failure="Le salon n’a pas pu être chargé."
          className="px-5 sm:px-8 lg:px-14"
          arrive={false}
        >
          {(view) => <Outlet context={view} />}
        </Loader>
      </div>
    </div>
  )
}
