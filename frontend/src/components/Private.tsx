import { Navigate, Outlet, useLocation } from 'react-router'
import type { Session } from '../lib/contract'
import { useProfile } from '../lib/profileStore'

/**
 * Pages réservées à une personne connectée, ou au salon. C'est un confort de navigation, pas une
 * protection : les données ne seront protégées que lorsque l'API vérifiera la session.
 */
export default function Private({ role }: { role: Session['role'] }) {
  const { session } = useProfile()
  const { pathname } = useLocation()
  if (session?.role === role) return <Outlet />

  // Créer son jumeau, c'est d'abord créer son espace ; les autres pages supposent un compte existant
  const to =
    role === 'salon' ? '/salon/connexion' : pathname.startsWith('/profil') ? '/inscription' : '/connexion'
  return <Navigate to={to} replace state={{ from: pathname }} />
}
