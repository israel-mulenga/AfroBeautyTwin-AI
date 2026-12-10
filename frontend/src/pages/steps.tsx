import { useState, type ReactNode } from 'react'
import { Link } from 'react-router'
import Board, { type BoardOption } from '../components/Board'
import {
  CURRENCY,
  GOAL_LABELS,
  KNOWN_INGREDIENTS,
  ingredientLabel,
  isKnownIngredient,
  resolveIngredient,
  type Errors,
  type Goal,
  type Porosity,
  type Profile,
} from '../lib/profile'
import { updateProfile } from '../lib/profileStore'
import { HAIR_TYPES, straightStrand, type HairType } from '../lib/strands'

type StepProps = { profile: Profile; errors: Errors }

const toggle = <T,>(list: T[], item: T) =>
  list.includes(item) ? list.filter((i) => i !== item) : [...list, item]

/* ---------- Cheveux ---------- */

const HAIR_DETAILS: Record<HairType, string> = {
  '3A': 'Grandes boucles souples',
  '3B': 'Boucles rebondies',
  '3C': 'Tire-bouchons serrés',
  '4A': 'Petits ressorts',
  '4B': 'Plis en zigzag',
  '4C': 'Zigzags très serrés',
}

const hairOptions: BoardOption<HairType>[] = HAIR_TYPES.map((type) => ({
  value: type,
  label: type,
  detail: HAIR_DETAILS[type],
  drawing: (
    <svg viewBox="0 0 80 112" className="h-28 w-auto" fill="none" stroke="currentColor" aria-hidden="true">
      {[16, 40, 64].map((x) => (
        <path key={x} d={straightStrand(type, x, 6, 100)} strokeWidth={2.2} strokeLinecap="round" strokeLinejoin="round" />
      ))}
    </svg>
  ),
}))

/** Une goutte et une mèche : l'eau reste dessus, entre à moitié, ou traverse. */
function Absorption({ level }: { level: 0 | 1 | 2 }) {
  return (
    <svg viewBox="0 0 96 72" className="h-16 w-auto shrink-0" aria-hidden="true">
      <path
        d="M4 40H92"
        stroke="currentColor"
        strokeWidth={5}
        strokeLinecap="round"
        strokeDasharray={['none', '20 9', '7 10'][level]}
      />
      <path
        transform={`translate(48 ${[10, 26, 46][level]})`}
        d="M0-9C3-2 9 4 9 12C9 17 5 21 0 21C-5 21-9 17-9 12C-9 4-3-2 0-9Z"
        fill="var(--goutte)"
        stroke="var(--case-fond)"
        strokeWidth={2.5}
      />
    </svg>
  )
}

const porosityOptions: BoardOption<Porosity>[] = [
  { value: 'basse', label: 'Basse', detail: 'L’eau perle dessus. Ils sont longs à mouiller et à sécher.', drawing: <Absorption level={0} /> },
  { value: 'moyenne', label: 'Moyenne', detail: 'L’eau entre doucement. Les soins tiennent bien.', drawing: <Absorption level={1} /> },
  { value: 'haute', label: 'Haute', detail: 'L’eau est bue aussitôt. Ils sèchent vite et restent secs.', drawing: <Absorption level={2} /> },
]

export function HairStep({ profile, errors }: StepProps) {
  return (
    <>
      <Board
        legend="Quelle mèche ressemble à la vôtre ?"
        hint="Regardez une mèche propre et sans produit."
        options={hairOptions}
        selected={profile.hairType ? [profile.hairType] : []}
        onToggle={(hairType) => updateProfile({ hairType })}
        error={errors.hairType}
        columns="grid-cols-3 xl:grid-cols-6"
      />
      <Board
        legend="Comment réagissent-ils à l’eau ?"
        hint="C’est la porosité. Laissez tomber quelques gouttes sur une mèche sèche pour voir."
        options={porosityOptions}
        selected={profile.porosity ? [profile.porosity] : []}
        onToggle={(porosity) => updateProfile({ porosity })}
        error={errors.porosity}
        columns="grid-cols-1 sm:grid-cols-3"
        rowOnMobile
      />
    </>
  )
}

/* ---------- Peau ---------- */

export function SkinStep({ profile, errors }: StepProps) {
  const [entry, setEntry] = useState('')
  const [entryError, setEntryError] = useState('')
  const added = profile.avoid.filter((item) => !isKnownIngredient(item))

  function add() {
    // Un terme trop court exclurait presque tout le catalogue
    if (entry.trim().length < 3) return setEntryError('Écrivez au moins trois lettres.')
    const item = resolveIngredient(entry)
    if (!profile.avoid.includes(item)) updateProfile({ avoid: [...profile.avoid, item] })
    setEntry('')
    setEntryError('')
  }

  return (
    <>
      <Board
        legend="Votre peau est-elle sensible ?"
        hint="Pensez aussi au cuir chevelu."
        options={[
          { value: 'oui', label: 'Oui', detail: 'Elle tire, pique ou démange facilement.' },
          { value: 'non', label: 'Non', detail: 'Elle supporte bien la plupart des soins.' },
        ]}
        selected={profile.sensitiveSkin === null ? [] : [profile.sensitiveSkin ? 'oui' : 'non']}
        onToggle={(value) => updateProfile({ sensitiveSkin: value === 'oui' })}
        error={errors.sensitiveSkin}
        columns="grid-cols-2"
      />
      <fieldset>
        <legend className="titre text-xl">Que faut-il éviter ?</legend>
        <p className="mt-1 text-indigo-doux">
          Cochez vos allergies et ce que vous ne supportez pas. Rien à signaler ? Passez à la suite.
        </p>
        <div className="mt-4 grid grid-cols-2 gap-x-6 sm:grid-cols-3">
          {[...KNOWN_INGREDIENTS.map(({ id }) => id), ...added].map((id) => (
            <label key={id} className="coche">
              <input
                type="checkbox"
                checked={profile.avoid.includes(id)}
                onChange={() => updateProfile({ avoid: toggle(profile.avoid, id) })}
              />
              <span className="min-w-0 break-words">{ingredientLabel(id)}</span>
            </label>
          ))}
        </div>

        <label htmlFor="autre" className="mt-5 block font-bold">
          Un autre ingrédient
        </label>
        <div className="mt-1.5 flex max-w-md gap-2">
          <input
            id="autre"
            className="champ min-w-0 flex-1"
            value={entry}
            autoComplete="off"
            aria-invalid={!!entryError}
            aria-describedby="autre-erreur autre-note"
            onChange={(e) => setEntry(e.target.value)}
            onKeyDown={(e) => {
              if (e.key === 'Enter') {
                e.preventDefault()
                add()
              }
            }}
          />
          <button type="button" className="champ px-5 font-bold hover:border-indigo" onClick={add}>
            Ajouter
          </button>
        </div>
        <p id="autre-erreur" className="erreur" role="alert">
          {entryError}
        </p>
        <p id="autre-note" className="mt-2 max-w-[56ch] text-sm text-indigo-doux">
          {added.length > 0 &&
            `Nous chercherons « ${added.join(' », « ')} » tel quel dans les listes d’ingrédients. Le nom sur l’étiquette peut être différent : vérifiez-la aussi.`}
        </p>
      </fieldset>
    </>
  )
}

/* ---------- Envies ---------- */

const goalOptions: BoardOption<Goal>[] = [
  { value: 'hydratation', label: GOAL_LABELS.hydratation, detail: 'Garder l’eau dans les cheveux et la peau.' },
  { value: 'definition', label: GOAL_LABELS.definition, detail: 'Dessiner les boucles, calmer les frisottis.' },
  { value: 'croissance', label: GOAL_LABELS.croissance, detail: 'Limiter la casse pour garder la longueur.' },
  { value: 'reparation', label: GOAL_LABELS.reparation, detail: 'Renforcer des cheveux fragilisés.' },
]

export function GoalsStep({ profile, errors }: StepProps) {
  return (
    <>
      <Board
        legend="Qu’attendez-vous de vos soins ?"
        hint="Plusieurs choix possibles."
        options={goalOptions}
        selected={profile.goals}
        onToggle={(goal) => updateProfile({ goals: toggle(profile.goals, goal) })}
        error={errors.goals}
        columns="grid-cols-1 sm:grid-cols-2"
        rowOnMobile
        multiple
      />
      <div>
        <label htmlFor="budget" className="titre text-xl">
          Votre budget maximum par produit
        </label>
        <p id="budget-aide" className="mt-1 text-indigo-doux">
          Laissez vide si vous n’avez pas de limite.
        </p>
        <div className="mt-3 flex items-center gap-3">
          <input
            id="budget"
            className="champ w-32"
            inputMode="decimal"
            autoComplete="off"
            value={profile.budget}
            aria-invalid={!!errors.budget}
            aria-describedby="budget-aide budget-erreur"
            onChange={(e) => updateProfile({ budget: e.target.value })}
          />
          <span className="font-bold">{CURRENCY}</span>
        </div>
        <p id="budget-erreur" className="erreur" role="alert">
          {errors.budget}
        </p>
      </div>
      <label className="coche max-w-lg">
        <input
          type="checkbox"
          checked={profile.africanMakers}
          onChange={() => updateProfile({ africanMakers: !profile.africanMakers })}
        />
        <span>
          <span className="block font-bold">Privilégier les fabricants africains</span>
          <span className="block text-sm text-indigo-doux">
            Leurs produits gagnent des points dans votre classement.
          </span>
        </span>
      </label>
    </>
  )
}

/* ---------- Bilan ---------- */

function Line({ title, to, children }: { title: string; to: string; children: ReactNode }) {
  return (
    <div className="flex items-start justify-between gap-4 border-b border-trait py-4">
      <div className="min-w-0">
        <h2 className="text-xl">{title}</h2>
        <p className="mt-1 break-words">{children}</p>
      </div>
      <Link to={to} state={{ review: true }} className="lien -my-1.5 shrink-0" aria-label={`Modifier : ${title}`}>
        Modifier
      </Link>
    </div>
  )
}

export function ReviewStep({ profile }: StepProps) {
  return (
    <div className="border-t border-trait">
      <Line title="Cheveux" to="/profil/cheveux">
        Type {profile.hairType}, porosité {profile.porosity}
      </Line>
      <Line title="Peau" to="/profil/peau">
        {profile.sensitiveSkin ? 'Sensible' : 'Peu sensible'}.{' '}
        {profile.avoid.length > 0
          ? `À éviter : ${profile.avoid.map(ingredientLabel).join(', ')}`
          : 'Aucun ingrédient à éviter déclaré'}
      </Line>
      <Line title="Envies" to="/profil/envies">
        {profile.goals.map((goal) => GOAL_LABELS[goal]).join(', ')}.{' '}
        {profile.budget.trim()
          ? `Jusqu’à ${profile.budget.trim()} ${CURRENCY} par produit`
          : 'Pas de limite de budget'}
        {profile.africanMakers && ', fabricants africains d’abord'}
      </Line>
    </div>
  )
}

