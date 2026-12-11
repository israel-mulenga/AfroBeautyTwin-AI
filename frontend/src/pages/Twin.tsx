import { Link, Navigate, useNavigate } from 'react-router'
import { firstIncompleteStep, ingredientLabel } from '../lib/profile'
import { resetProfile, useProfile } from '../lib/profileStore'
import { resetMocks } from '../mocks/server'

export default function Twin() {
  const { profile, created } = useProfile()
  const navigate = useNavigate()
  const missing = firstIncompleteStep(profile)
  if (!created || missing) return <Navigate to={`/profil/${missing ?? 'bilan'}`} replace />

  function erase() {
    if (!window.confirm('Effacer votre jumeau et toutes vos réponses ?')) return
    navigate('/')
    resetProfile()
    resetMocks() // l'historique et les stocks simulés repartent aussi de zéro
  }

  return (
    <div className="flex h-full max-w-[600px] flex-col justify-center py-10 lg:py-16">
      <title>Mon jumeau | AfroBeautyTwin</title>
      <h1 className="text-[2.6rem] sm:text-6xl">Votre jumeau est prêt.</h1>
      <p className="mt-6 text-lg">Voici comment il choisira vos soins :</p>
      <ul className="mt-4 grid list-disc gap-2 pl-5 text-lg marker:text-bissap">
        {profile.avoid.length > 0 && (
          <li>Il écarte les produits qui contiennent : {profile.avoid.map(ingredientLabel).join(', ')}.</li>
        )}
        <li>
          Il cherche ce qui convient aux cheveux {profile.hairType} à porosité {profile.porosity}.
        </li>
        <li>Si une liste d’ingrédients manque, il vous le dit au lieu de supposer que tout va bien.</li>
      </ul>
      <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to="/soins" className="bouton max-sm:w-full">
          Voir mes soins
        </Link>
        <Link to="/profil/bilan" className="lien">
          Modifier mon profil
        </Link>
        <button type="button" className="lien" onClick={erase}>
          Effacer mes réponses
        </button>
      </div>
      <p className="mt-6 text-indigo-doux">Vos réponses restent sur cet appareil.</p>
    </div>
  )
}
