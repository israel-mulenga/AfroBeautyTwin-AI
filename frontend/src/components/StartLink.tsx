import { Link } from 'react-router'
import { useProfile } from '../lib/profileStore'

/** Action principale : créer son jumeau, ou retrouver ses soins s'il existe déjà. */
export default function StartLink({ className = '' }: { className?: string }) {
  const { created } = useProfile()
  return (
    <Link to={created ? '/soins' : '/profil'} className={`bouton ${className}`}>
      {created ? 'Voir mes soins' : 'Créer mon jumeau'}
    </Link>
  )
}
