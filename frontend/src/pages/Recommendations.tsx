import { useCallback } from 'react'
import { Link, Navigate } from 'react-router'
import Loader from '../components/Loader'
import RankedProduct from '../components/RankedProduct'
import { fetchSelection, type Selection } from '../lib/api'
import { withAccents } from '../lib/french'
import { firstIncompleteStep, type Profile } from '../lib/profile'
import { useProfile } from '../lib/profileStore'

const TITLES = ['Aucun soin ne passe vos critères', 'Un soin pour vous', 'Deux soins pour vous', 'Trois soins pour vous']

export default function Recommendations() {
  const { profile, clientId } = useProfile()
  const missing = firstIncompleteStep(profile)
  if (!clientId || missing) return <Navigate to={`/profil/${missing ?? 'bilan'}`} replace />
  return <Selected profile={profile} clientId={clientId} />
}

function Selected({ profile, clientId }: { profile: Profile; clientId: string }) {
  const load = useCallback(
    (signal: AbortSignal) => fetchSelection(clientId, profile, signal),
    [clientId, profile],
  )

  return (
    <>
      <title>Mes soins | AfroBeautyTwin</title>
      <Loader
        load={load}
        waiting="Votre jumeau compare les soins…"
        failure="Vos soins n’ont pas pu être chargés."
      >
        {(selection) => <Results selection={selection} profile={profile} clientId={clientId} />}
      </Loader>
    </>
  )
}

type ResultsProps = { selection: Selection; profile: Profile; clientId: string }

function Results({ selection, profile, clientId }: ResultsProps) {
  const { best, compared, excluded } = selection

  return (
    <div className="max-w-[860px] py-8 lg:py-4">
      <h1 className="text-4xl sm:text-5xl">{TITLES[best.length]}</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        {best.length > 0
          ? `Votre jumeau a comparé ${compared} produits avec votre profil. Voici les mieux placés, et pourquoi.`
          : 'Tous les produits du catalogue sont écartés pour l’instant. Vous pouvez assouplir vos critères dans votre profil.'}
      </p>

      {best.length > 0 && (
        <ol className="mt-8 border-b border-trait">
          {best.map(({ product, recommendation }, i) => (
            <RankedProduct
              key={product.id}
              rank={i + 1}
              product={product}
              recommendation={recommendation}
              avoid={profile.avoid}
              clientId={clientId}
            />
          ))}
        </ol>
      )}

      {excluded.length > 0 && (
        <section className="mt-10">
          <h2 className="text-2xl">Écartés pour vous</h2>
          <ul className="mt-3 grid gap-2">
            {excluded.map(({ product, reason }) => (
              <li key={product.id}>
                <span className="font-bold">{withAccents(product.name)}</span>, {reason}
              </li>
            ))}
          </ul>
        </section>
      )}

      <Link to="/profil/bilan" className="lien mt-8">
        Modifier mon profil
      </Link>
    </div>
  )
}
