import { Outlet } from 'react-router'
import { learnedFromFeedback } from '../lib/history'
import { useProfile } from '../lib/profileStore'
import { useTwin } from '../lib/useTwin'
import Footer from './Footer'
import TwinPanel from './TwinPanel'

/** L'écran reprend le logo : la personne à gauche, son jumeau à droite. */
export default function Layout() {
  const { profile, clientId } = useProfile()
  const view = useTwin(clientId)

  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)]">
      <aside
        aria-label="Votre jumeau"
        className="bg-indigo text-white lg:sticky lg:top-(--nav) lg:order-2 lg:h-[calc(100svh-var(--nav))]"
      >
        <TwinPanel profile={profile} learned={view && learnedFromFeedback(view)} />
      </aside>
      <div className="flex min-w-0 flex-col lg:min-h-[calc(100svh-var(--nav))]">
        <main className="flex-1 px-5 sm:px-8 lg:px-14 lg:pt-8">
          <Outlet />
        </main>
        <Footer />
      </div>
    </div>
  )
}
