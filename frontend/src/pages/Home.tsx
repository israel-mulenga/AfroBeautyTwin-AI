import { Link } from 'react-router'
import { useProfile } from '../lib/profileStore'

export default function Home() {
  const { created } = useProfile()

  return (
    <div className="flex h-full max-w-[600px] flex-col justify-center py-10 lg:py-16">
      <h1 className="text-[2.6rem] sm:text-6xl">Vos cheveux ont leur mot à dire.</h1>
      <p className="mt-6 max-w-[52ch] text-lg">
        Décrivez vos cheveux et votre peau en quatre étapes. Votre jumeau numérique s’en souvient,
        compare les soins pour vous et dit clairement ce qu’il ne sait pas.
      </p>
      <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to={created ? '/jumeau' : '/profil'} className="bouton max-sm:w-full">
          {created ? 'Voir mon jumeau' : 'Créer mon jumeau'}
        </Link>
        {!created && <p className="text-indigo-doux">Environ deux minutes, sans photo.</p>}
      </div>
    </div>
  )
}
