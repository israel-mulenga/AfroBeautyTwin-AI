import { useCallback } from 'react'
import { Link, useOutletContext } from 'react-router'
import Loader from '../components/Loader'
import ReviewsSection from '../components/ReviewsSection'
import TwinHistory from '../components/TwinHistory'
import WeightsSection from '../components/WeightsSection'
import { fetchTwinView } from '../lib/api'
import type { ClientProfile } from '../lib/contract'
import { formatMoment } from '../lib/french'
import { buildHistory, learnedFromFeedback, type TwinView } from '../lib/history'
import { ingredientLabel } from '../lib/ingredients'
import { CURRENCY, GOAL_LABELS, type Goal } from '../lib/profile'
import type { HairType } from '../lib/strands'

export default function Twin() {
  const clientId = useOutletContext<string>()
  const load = useCallback((signal: AbortSignal) => fetchTwinView(clientId, signal), [clientId])

  return (
    <>
      <title>Mon jumeau | AfroBeautyTwin</title>
      <Loader load={load} waiting="Votre jumeau arrive…" failure="Votre jumeau n’a pas pu être chargé.">
        {(view) => <Portrait view={view} />}
      </Loader>
    </>
  )
}

type Rule = {
  /** Une dent de peigne aux couleurs du logo : la personne, le produit, le jumeau. */
  tooth: string
  label: string
  lines: string[]
}

const listed = (items: string[]) => items.join(', ').toLowerCase()

/** Ce que le jumeau fait de chaque réponse et de chaque avis. */
function rules(profile: ClientProfile, learned: ReturnType<typeof learnedFromFeedback>): Rule[] {
  const goals = profile.goals.map((goal) => GOAL_LABELS[goal as Goal] ?? goal)
  const optional = (line: string | false) => (line ? [line] : [])

  return [
    {
      tooth: 'bg-bissap',
      label: 'Il écarte',
      lines: [
        ...optional(profile.allergies.length > 0 && `Les produits qui contiennent : ${listed(profile.allergies.map(ingredientLabel))}.`),
        ...optional(learned.products.length > 0 && `Ceux que vos avis ont écartés : ${learned.products.join(', ')}.`),
        ...optional(
          learned.ingredients.length > 0 && `Ceux qui contiennent un ingrédient devenu suspect : ${learned.ingredients.join(', ')}.`,
        ),
        'Les produits en rupture de stock.',
      ],
    },
    {
      tooth: 'bg-aloe',
      label: 'Il cherche',
      lines: [
        `Des soins pour cheveux ${profile.hair_type} à porosité ${profile.porosity}.`,
        ...optional(goals.length > 0 && `Pour vos envies : ${listed(goals)}.`),
        ...optional(
          profile.budget_max !== null && `À ${profile.budget_max.toLocaleString('fr-FR')} ${CURRENCY} au plus par produit.`,
        ),
        ...optional(profile.prefers_african_makers && 'De fabricants africains d’abord.'),
      ],
    },
    {
      tooth: 'bg-indigo',
      label: 'Il vous prévient',
      lines: ['Quand la liste d’ingrédients d’un produit manque, au lieu de supposer que tout va bien.'],
    },
  ]
}

function Portrait({ view }: { view: TwinView }) {
  const { name, version, profile, versions } = view.twin
  const updated = versions.find((item) => item.version === version)?.created_at

  return (
    <div className="max-w-[680px] py-10 lg:py-8">
      <h1 className="text-[2.6rem] sm:text-6xl">
        {name}, {version > 1 ? 'votre jumeau vous connaît mieux.' : 'votre jumeau est prêt.'}
      </h1>
      {updated && (
        <p className="mt-4 text-indigo-doux">
          {version > 1 ? `Version ${version}, mise à jour le ${formatMoment(updated)}.` : `Créé le ${formatMoment(updated)}.`}
        </p>
      )}

      <section aria-labelledby="choix" className="mt-10">
        <h2 id="choix" className="text-2xl sm:text-3xl">
          Comment il choisit vos soins
        </h2>
        <dl className="mt-5 border-b border-trait">
          {rules(profile, learnedFromFeedback(view)).map(({ tooth, label, lines }) => (
            <div key={label} className="grid items-start gap-x-8 gap-y-2 border-t border-trait py-5 sm:grid-cols-[10.5rem_minmax(0,1fr)]">
              <dt className="flex items-center gap-3 text-lg font-bold">
                <span className={`h-6 w-2 shrink-0 rounded-b-full ${tooth}`} aria-hidden="true" />
                {label}
              </dt>
              <dd>
                <ul className="grid gap-1.5 text-lg max-sm:pl-5">
                  {lines.map((line) => (
                    <li key={line}>{line}</li>
                  ))}
                </ul>
              </dd>
            </div>
          ))}
        </dl>
      </section>

      <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to="/soins" className="bouton max-sm:w-full">
          Voir mes soins
        </Link>
        <Link to="/profil/bilan" className="lien">
          Modifier mon profil
        </Link>
      </div>

      <WeightsSection clientId={view.twin.client_id} weights={view.twin.weights} />

      <ReviewsSection view={view} />

      <section aria-labelledby="histoire" className="mt-16">
        <h2 id="histoire" className="text-2xl sm:text-3xl">
          Son histoire
        </h2>
        <p className="mt-3 text-indigo-doux">Chaque événement ajoute une perle, le plus récent en haut.</p>
        <TwinHistory entries={buildHistory(view)} hair={profile.hair_type as HairType} />
      </section>
    </div>
  )
}
