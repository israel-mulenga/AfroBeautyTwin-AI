import { Link } from 'react-router'
import { useProfile } from '../lib/profileStore'

/** Action principale : créer son jumeau, retrouver ses soins s'il existe déjà, ou rouvrir le salon. */
export default function StartLink({ className = '' }: { className?: string }) {
  const { session, created } = useProfile()
  const [to, label] =
    session?.role === 'salon'
      ? ['/salon', 'Ouvrir le tableau de bord']
      : created
        ? ['/soins', 'Voir mes soins']
        : ['/profil', 'Créer mon jumeau']
  return (
    <Link to={to} className={`bouton ${className}`}>
      {label}
    </Link>
  )
}
