import { Link } from 'react-router'
import { useProfile } from '../lib/profileStore'

/** Action principale : ouvrir son espace, puis créer son jumeau, puis retrouver ses soins. */
export default function StartLink({ className = '' }: { className?: string }) {
  const { session, created } = useProfile()
  const [to, label] =
    session?.role === 'salon'
      ? ['/salon', 'Ouvrir le tableau de bord']
      : created
        ? ['/soins', 'Voir mes soins']
        : session
          ? ['/profil', 'Créer mon jumeau']
          : ['/inscription', 'Créer mon espace']
  return (
    <Link to={to} className={`bouton ${className}`}>
      {label}
    </Link>
  )
}
