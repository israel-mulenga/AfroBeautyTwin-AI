import { Link } from 'react-router'
import { STEPS, type StepSlug } from '../lib/profile'

/** Progression en forme de peigne : une dent par étape, la dent en cours descend plus bas. */
export default function CombProgress({ current }: { current: StepSlug }) {
  const position = STEPS.findIndex(({ slug }) => slug === current)

  return (
    <nav aria-label={`Étape ${position + 1} sur ${STEPS.length}`}>
      <ol className="peigne">
        {STEPS.map(({ slug, label }, i) => (
          <li key={slug} data-etat={i < position ? 'faite' : i === position ? 'en-cours' : 'a-venir'}>
            {i < position ? (
              <Link to={`/profil/${slug}`}>{label}</Link>
            ) : (
              <span aria-current={i === position ? 'step' : undefined}>{label}</span>
            )}
          </li>
        ))}
      </ol>
    </nav>
  )
}
