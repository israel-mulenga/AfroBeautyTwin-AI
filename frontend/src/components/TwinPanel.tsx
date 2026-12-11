import { ingredientLabel } from '../lib/ingredients'
import { CURRENCY, GOAL_LABELS, parseBudget, type Profile } from '../lib/profile'
import Facts from './Facts'
import HairPortrait from './HairPortrait'
import TwinPortrait from './TwinPortrait'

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
    [
      'Fabricants',
      profile.africanMakers ? 'africains d’abord' : profile.goals.length > 0 ? 'sans préférence' : null,
    ],
  ]
}

type Props = {
  profile: Profile
  /** Ce que les avis lui ont appris, null tant que le jumeau n'est pas créé. */
  learned: { products: string[]; ingredients: string[] } | null
}

/** Moitié droite de l'écran : le jumeau prend forme au fil des réponses, puis des avis. */
export default function TwinPanel({ profile, learned }: Props) {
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
        {profile.hairType ? (
          <HairPortrait compact hair={profile.hairType} className="h-full w-24 shrink-0" />
        ) : (
          <TwinPortrait className="-mb-10 h-36 w-auto shrink-0" />
        )}
        <p className="self-center">
          <span className="block titre text-lg">Votre jumeau</span>
          <span className="block text-sm text-indigo-clair">{summary || 'Il attend vos réponses.'}</span>
        </p>
      </div>

      {/* Grand écran : fiche et portrait */}
      <div className="hidden h-full flex-col overflow-hidden px-10 pt-12 lg:flex xl:px-14">
        <h2 className="text-2xl">Ce que votre jumeau sait de vous</h2>
        <Facts rows={facts(profile)} />
        <p className="mt-4 max-w-[46ch]" aria-live="polite">
          {learned && learned.products.length > 0 && (
            <>
              Depuis vos avis, il ne propose plus :{' '}
              <span className="font-bold">{learned.products.join(', ')}</span>.
              {learned.ingredients.length > 0 && (
                <>
                  {' '}
                  Il se méfie de : <span className="font-bold">{learned.ingredients.join(', ')}</span>.
                </>
              )}
            </>
          )}
        </p>
        {/* Le dessin du logo tient la place tant que les cheveux ne sont pas connus */}
        <div className="mt-8 flex min-h-0 flex-1 items-end justify-center">
          {profile.hairType ? (
            <HairPortrait
              hair={profile.hairType}
              behind="text-indigo"
              className="mb-8 aspect-[4/5] h-[calc(100%-2rem)] max-h-[620px]"
            />
          ) : (
            <TwinPortrait className="h-full max-h-[620px] w-auto" />
          )}
        </div>
      </div>
    </>
  )
}
