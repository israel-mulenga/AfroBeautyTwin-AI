import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router'
import RankedProduct from '../components/RankedProduct'
import { fetchSelection, type Selection } from '../lib/api'
import { withAccents } from '../lib/french'
import { firstIncompleteStep, type Profile } from '../lib/profile'
import { useProfile } from '../lib/profileStore'

const TITLES = ['Aucun soin ne passe vos critères', 'Un soin pour vous', 'Deux soins pour vous', 'Trois soins pour vous']

export default function Recommendations() {
  const { profile, created } = useProfile()
  const [attempt, setAttempt] = useState(0)
  const missing = firstIncompleteStep(profile)
  if (!created || missing) return <Navigate to={`/profil/${missing ?? 'bilan'}`} replace />

  return (
    <>
      <title>Mes soins | AfroBeautyTwin</title>
      <Results key={attempt} profile={profile} onRetry={() => setAttempt((n) => n + 1)} />
    </>
  )
}

function Results({ profile, onRetry }: { profile: Profile; onRetry: () => void }) {
  const [selection, setSelection] = useState<Selection | null>(null)
  const [failed, setFailed] = useState(false)

  useEffect(() => {
    const controller = new AbortController()
    fetchSelection(profile, AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]))
      .then(setSelection)
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error(error)
        setFailed(true)
      })
    return () => controller.abort()
  }, [profile])

  if (failed) {
    return (
      <div className="max-w-[600px] py-10 lg:py-16" role="alert">
        <h1 className="text-4xl sm:text-5xl">Vos soins n’ont pas pu être chargés.</h1>
        <p className="mt-5 text-lg">
          Le service de recommandation ne répond pas. Vos réponses sont bien gardées : réessayez dans
          un instant.
        </p>
        <button type="button" className="bouton mt-8 max-sm:w-full" onClick={onRetry}>
          Réessayer
        </button>
      </div>
    )
  }

  if (!selection) {
    return (
      <p className="py-10 text-lg lg:py-16" role="status">
        Votre jumeau compare les soins…
      </p>
    )
  }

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
