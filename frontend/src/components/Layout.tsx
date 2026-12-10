import { Outlet } from 'react-router'
import { useProfile } from '../lib/profileStore'
import Header from './Header'
import TwinPanel from './TwinPanel'

/** L'écran reprend le logo : la personne à gauche, son jumeau à droite. */
export default function Layout() {
  const { profile } = useProfile()

  return (
    <div className="grid min-h-svh grid-cols-[minmax(0,1fr)] grid-rows-[auto_auto_1fr_auto] lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)] lg:grid-rows-[auto_1fr_auto]">
      <Header />

      <aside
        aria-label="Votre jumeau"
        className="bg-indigo text-white lg:sticky lg:top-0 lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:h-svh"
      >
        <TwinPanel profile={profile} />
      </aside>

      <main className="px-5 sm:px-8 lg:px-14">
        <Outlet />
      </main>

      <footer className="px-5 py-6 text-sm text-indigo-doux sm:px-8 lg:px-14">
        <p className="max-w-[62ch]">
          AfroBeautyTwin aide à choisir des produits cosmétiques. Il ne pose aucun diagnostic et ne
          propose aucun traitement.
        </p>
      </footer>
    </div>
  )
}
