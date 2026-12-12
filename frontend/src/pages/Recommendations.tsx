import { useCallback } from 'react'
import { Link, useOutletContext } from 'react-router'
import ExcludedProducts from '../components/ExcludedProducts'
import Loader from '../components/Loader'
import RankedProduct from '../components/RankedProduct'
import { fetchSelection, type Selection } from '../lib/api'
import { GOAL_LABELS, parseBudget, type Profile } from '../lib/profile'

const TITLES = ['Aucun soin ne passe vos critères', 'Un soin pour vous', 'Deux soins pour vous', 'Trois soins pour vous']

export default function Recommendations() {
  const clientId = useOutletContext<string>()
  const load = useCallback((signal: AbortSignal) => fetchSelection(clientId, signal), [clientId])

  return (
    <>
      <title>Mes soins | AfroBeautyTwin</title>
      <Loader
        load={load}
        waiting="Votre jumeau compare les soins…"
        failure="Vos soins n’ont pas pu être chargés."
      >
        {({ selection, profile }) => <Results selection={selection} profile={profile} clientId={clientId} />}
      </Loader>
    </>
  )
}

type ResultsProps = { selection: Selection; profile: Profile; clientId: string }

function Results({ selection, profile, clientId }: ResultsProps) {
  const { weights, best, compared, excluded, uncovered } = selection

  return (
    <div className="max-w-[860px] py-8 lg:py-4">
      <h1 className="text-4xl sm:text-5xl">{TITLES[best.length]}</h1>
      <p className="mt-4 max-w-[60ch] text-lg">
        {best.length > 0
          ? 'Votre jumeau a comparé tout le catalogue avec votre profil. Voici les mieux placés, et pourquoi.'
          : 'Tous les produits du catalogue sont écartés pour l’instant. Vous pouvez assouplir vos critères dans votre profil.'}
      </p>

      {best.length > 0 && (
        <dl className="mt-8 grid grid-cols-3 border-t border-trait">
          {[
            ['produits comparés', compared],
            ['écartés pour vous', excluded.length],
            [best.length > 1 ? 'proposés' : 'proposé', best.length],
          ].map(([label, value], i) => (
            <div
              key={label}
              className={`flex flex-col-reverse justify-end py-4 ${i > 0 ? 'border-l border-trait pl-5' : 'pr-4'}`}
            >
              <dt className="mt-1 leading-snug text-indigo-doux">{label}</dt>
              <dd className={`titre text-4xl ${i === 2 ? 'text-bissap' : ''}`}>{value}</dd>
            </div>
          ))}
        </dl>
      )}

      {best.length > 0 && uncovered.length > 0 && (
        <p className="mt-6 rounded-lg bg-karite px-4 py-3">
          <span className="font-bold">
            Aucun de ces soins ne vise : {uncovered.map((goal) => GOAL_LABELS[goal]).join(', ').toLowerCase()}.
          </span>{' '}
          Les produits qui s’en occupent sont écartés ou moins bien classés pour votre profil.
        </p>
      )}

      {best.length > 0 && (
        <ol className="cascade mt-8 border-b border-trait">
          {best.map(({ product, recommendation }, i) => (
            <RankedProduct
              key={product.id}
              rank={i + 1}
              product={product}
              recommendation={recommendation}
              weights={weights}
              budget={parseBudget(profile.budget)}
              clientId={clientId}
            />
          ))}
        </ol>
      )}

      {excluded.length > 0 && <ExcludedProducts excluded={excluded} />}

      <div className="mt-8 flex flex-wrap gap-x-7">
        <Link to="/et-si" className="lien">
          Et si un soin était épuisé ?
        </Link>
        <Link to="/profil/bilan" className="lien">
          Modifier mon profil
        </Link>
      </div>
    </div>
  )
}
