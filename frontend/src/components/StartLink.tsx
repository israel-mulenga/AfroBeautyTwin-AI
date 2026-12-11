import { Link } from 'react-router'
import { useProfile } from '../lib/profileStore'

/** Action principale : créer son jumeau, puis retrouver ses soins. */
export default function StartLink({ className = '' }: { className?: string }) {
  const { clientId, name } = useProfile()
  return (
    <Link to={clientId ? '/soins' : name ? '/profil' : '/inscription'} className={`bouton ${className}`}>
      {clientId ? 'Voir mes soins' : 'Créer mon jumeau'}
    </Link>
  )
}
