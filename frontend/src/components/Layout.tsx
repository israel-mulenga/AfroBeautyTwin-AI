import { Navigate, Outlet, useLocation } from 'react-router'
import { loadIngredients } from '../lib/api'
import { learnedFromFeedback } from '../lib/history'
import { toProfile } from '../lib/profile'
import { useProfile } from '../lib/profileStore'
import { useTwin } from '../lib/useTwin'
import Loader from './Loader'
import Split from './Split'
import TwinPanel from './TwinPanel'

/**
 * Pages de la personne : elle à gauche, son jumeau à droite. Le questionnaire demande un prénom, les
 * autres pages un jumeau déjà créé, dont elles reçoivent l'identifiant.
 */
export default function Layout() {
  const { name, profile, clientId } = useProfile()
  const { pathname } = useLocation()
  const view = useTwin(clientId)
  const answering = pathname.startsWith('/profil')

  if (answering && !name) return <Navigate to="/inscription" replace />
  if (!answering && !clientId) return <Navigate to="/connexion" replace state={{ from: pathname }} />

  return (
    <Loader
      load={loadIngredients}
      waiting="Votre jumeau arrive…"
      failure="Votre jumeau n’a pas pu être chargé."
      className="px-5 sm:px-8 lg:px-14"
      arrive={false}
    >
      {() => (
        <Split
          label="Votre jumeau"
          panel={
            // Pendant le questionnaire, il montre les réponses en cours, pas encore envoyées
            <TwinPanel
              profile={answering || !view ? profile : toProfile(view.twin.profile)}
              learned={view && learnedFromFeedback(view)}
            />
          }
        >
          <Outlet context={clientId} />
        </Split>
      )}
    </Loader>
  )
}
