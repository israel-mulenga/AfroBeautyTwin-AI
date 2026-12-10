import { CURRENCY, GOAL_LABELS, ingredientLabel, parseBudget, type Profile } from '../lib/profile'
import { HAIR_TYPES } from '../lib/strands'
import TwinPortrait from './TwinPortrait'

const UNKNOWN = 'à renseigner'

function facts(profile: Profile): [string, string | null][] {
  const budget = parseBudget(profile.budget)
  return [
    ['Cheveux', profile.hairType],
    ['Porosité', profile.porosity],
    ['Peau', profile.sensitiveSkin === null ? null : profile.sensitiveSkin ? 'sensible' : 'peu sensible'],
    // Champs facultatifs : une fois l'étape commencée, ne rien indiquer est une réponse
    [
      'À éviter',
      profile.avoid.map(ingredientLabel).join(', ') ||
        (profile.sensitiveSkin === null ? null : 'rien de déclaré'),
    ],
    ['Envies', profile.goals.map((goal) => GOAL_LABELS[goal]).join(', ') || null],
    [
      'Budget',
      budget
        ? `${profile.budget.trim()} ${CURRENCY} par produit`
        : budget === null && profile.goals.length > 0
          ? 'pas de limite'
          : null,
    ],
  ]
}

/** Moitié droite de l'écran : le jumeau prend forme au fil des réponses. */
export default function TwinPanel({ profile, welcome }: { profile: Profile; welcome: boolean }) {
  if (welcome) {
    return (
      <div className="flex h-full items-end justify-center overflow-hidden pt-10 lg:pt-16">
        <TwinPortrait hair={[...HAIR_TYPES]} className="h-72 w-auto sm:h-96 lg:h-[min(82svh,820px)]" />
      </div>
    )
  }

  const rows = facts(profile)
  const summary = [
    profile.hairType,
    profile.porosity && `porosité ${profile.porosity}`,
    profile.sensitiveSkin && 'peau sensible',
  ]
    .filter(Boolean)
    .join(', ')

  return (
    <>
      {/* Téléphone : bandeau compact */}
      <div className="flex h-28 items-end gap-4 overflow-hidden px-5 lg:hidden">
        <TwinPortrait hair={profile.hairType ?? undefined} className="-mb-10 h-36 w-auto shrink-0" />
        <p className="self-center">
          <span className="block titre text-lg">Votre jumeau</span>
          <span className="block text-sm text-indigo-clair">{summary || 'Il attend vos réponses.'}</span>
        </p>
      </div>

      {/* Grand écran : fiche et portrait */}
      <div className="hidden h-full flex-col overflow-hidden px-10 pt-12 lg:flex xl:px-14">
        <h2 className="text-2xl">Ce que votre jumeau sait de vous</h2>
        <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
          {rows.map(([name, value]) => (
            <div key={name} className="contents">
              <dt className="text-indigo-clair">{name}</dt>
              <dd className={value ? 'font-bold' : 'text-indigo-clair'}>{value ?? UNKNOWN}</dd>
            </div>
          ))}
        </dl>
        <div className="mt-8 flex min-h-0 flex-1 items-end justify-center">
          <TwinPortrait hair={profile.hairType ?? undefined} className="h-full max-h-[620px] w-auto" />
        </div>
      </div>
    </>
  )
}
