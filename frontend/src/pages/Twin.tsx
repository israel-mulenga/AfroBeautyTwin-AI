import { useCallback, useState } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import Loader from '../components/Loader'
import TwinHistory from '../components/TwinHistory'
import { SIMULATED, eraseTwin, fetchTwinView } from '../lib/api'
import { buildHistory, learnedFromFeedback, type TwinView } from '../lib/history'
import { firstIncompleteStep, ingredientLabel, type Profile } from '../lib/profile'
import { linkTwin, useProfile } from '../lib/profileStore'
import type { HairType } from '../lib/strands'

export default function Twin() {
  const { client, profile, clientId } = useProfile()
  const missing = firstIncompleteStep(profile)
  if (!client || !clientId || missing) return <Navigate to={`/profil/${missing ?? 'bilan'}`} replace />
  return <TwinScreen name={client.name} profile={profile} clientId={clientId} />
}

type TwinProps = { name: string; profile: Profile; clientId: string }

function TwinScreen({ name, profile, clientId }: TwinProps) {
  const load = useCallback((signal: AbortSignal) => fetchTwinView(clientId, signal), [clientId])

  return (
    <>
      <title>Mon jumeau | AfroBeautyTwin</title>
      <Loader load={load} waiting="Votre jumeau arrive…" failure="Votre jumeau n’a pas pu être chargé.">
        {(view) => <Portrait view={view} name={name} profile={profile} clientId={clientId} />}
      </Loader>
    </>
  )
}

function Portrait({ view, name, profile, clientId }: TwinProps & { view: TwinView }) {
  const navigate = useNavigate()
  const [failed, setFailed] = useState(false)
  const learned = learnedFromFeedback(view)

  async function erase() {
    if (!window.confirm('Effacer votre jumeau, son histoire et toutes vos réponses ?')) return
    try {
      await eraseTwin(clientId)
      navigate('/')
      linkTwin(null)
    } catch (error) {
      console.error(error)
      setFailed(true)
    }
  }

  return (
    <div className="max-w-[640px] py-10 lg:py-8">
      <h1 className="text-[2.6rem] sm:text-6xl">
        {name}, {view.twin.version > 1 ? 'votre jumeau vous connaît mieux.' : 'votre jumeau est prêt.'}
      </h1>
      <p className="mt-6 text-lg">Voici comment il choisit vos soins :</p>
      <ul className="mt-4 grid list-disc gap-2 pl-5 text-lg marker:text-bissap">
        {profile.avoid.length > 0 && (
          <li>Il écarte les produits qui contiennent : {profile.avoid.map(ingredientLabel).join(', ')}.</li>
        )}
        {learned.products.length > 0 && (
          <li>Depuis vos avis, il ne propose plus : {learned.products.join(', ')}.</li>
        )}
        {learned.ingredients.length > 0 && (
          <li>Il se méfie aussi de ces ingrédients : {learned.ingredients.join(', ')}.</li>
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
      </div>

      <section className="mt-16">
        <h2 className="text-3xl sm:text-4xl">Son histoire</h2>
        <p className="mt-3 mb-8 text-indigo-doux">Une perle par événement, la plus récente en haut.</p>
        <TwinHistory entries={buildHistory(view)} hair={view.twin.profile.hair_type as HairType} />
      </section>

      <div className="mt-4 flex flex-wrap items-center gap-x-7 gap-y-1 border-t border-trait pt-5">
        {SIMULATED && <p className="text-indigo-doux">Vos réponses restent sur cet appareil.</p>}
        <button type="button" className="lien" onClick={erase}>
          Effacer mes réponses
        </button>
        <p className="erreur" role="alert">
          {failed && 'Rien n’a été effacé. Réessayez dans un instant.'}
        </p>
      </div>
    </div>
  )
}
