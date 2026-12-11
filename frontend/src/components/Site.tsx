import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import { useProfile } from '../lib/profileStore'
import Footer from './Footer'
import Navbar from './Navbar'

/** Cadre commun à toutes les pages : la barre de navigation, la page ouverte, le pied de page. */
export default function Site() {
  const { pathname } = useLocation()
  const { session } = useProfile()
  // Sur grand écran, l'espace salon a sa propre barre, sur le côté
  const inSalon = session?.role === 'salon' && pathname.startsWith('/salon')

  useEffect(() => {
    // Accolades nécessaires : scrollTo renvoie une promesse dans les navigateurs récents
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <div className={`contents ${inSalon ? 'xl:hidden' : ''}`}>
        <Navbar />
      </div>
      {/* Hauteur d'écran au moins : le pied de page ne saute pas pendant un chargement */}
      <div className="min-h-[calc(100svh-var(--nav))]">
        <Outlet />
      </div>
      <Footer />
    </>
  )
}
