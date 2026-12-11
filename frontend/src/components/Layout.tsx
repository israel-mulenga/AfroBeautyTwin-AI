import { Outlet } from 'react-router'
import { learnedFromFeedback } from '../lib/history'
import { useProfile } from '../lib/profileStore'
import { useTwin } from '../lib/useTwin'
import Split from './Split'
import TwinPanel from './TwinPanel'

/** Pages de la personne connectée : elle à gauche, son jumeau à droite. */
export default function Layout() {
  const { profile, clientId } = useProfile()
  const view = useTwin(clientId)

  return (
    <Split
      label="Votre jumeau"
      panel={<TwinPanel profile={profile} learned={view && learnedFromFeedback(view)} />}
    >
      <Outlet />
    </Split>
  )
}
