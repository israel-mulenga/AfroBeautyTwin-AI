import { useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation, useNavigate, useParams } from 'react-router'
import CombProgress from '../components/CombProgress'
import { isGone, isTaken, saveTwin } from '../lib/api'
import { STEPS, stepErrors, type Errors, type StepSlug } from '../lib/profile'
import { forgetTwin, openTwin, pendingAccount, useProfile } from '../lib/profileStore'
import { GoalsStep, HairStep, ReviewStep, SkinStep } from './steps'

const CONTENT = {
  cheveux: { title: 'Parlons de vos cheveux', Step: HairStep },
  peau: { title: 'Et votre peau ?', Step: SkinStep },
  envies: { title: 'Ce qui compte pour vous', Step: GoalsStep },
  bilan: { title: 'C’est bien vous ?', Step: ReviewStep },
}

export default function ProfileWizard() {
  const { step } = useParams()
  const { profile } = useProfile()
  const index = STEPS.findIndex(({ slug }) => slug === step)

  // Adresse inconnue, ou étape ouverte avant d'avoir rempli les précédentes
  const missing = STEPS.slice(0, Math.max(index, 0)).find(
    ({ slug }) => Object.keys(stepErrors(slug, profile)).length > 0,
  )
  if (index < 0 || missing) return <Navigate to={`/profil/${missing?.slug ?? STEPS[0].slug}`} replace />

  return <WizardStep key={step} slug={STEPS[index].slug} index={index} />
}

function WizardStep({ slug, index }: { slug: StepSlug; index: number }) {
  const { name, profile, clientId } = useProfile()
  const navigate = useNavigate()
  const review = useLocation().state?.review === true
  const [submitted, setSubmitted] = useState(false)
  const [saving, setSaving] = useState<'non' | 'en cours' | 'échec'>('non')
  const title = useRef<HTMLHeadingElement>(null)
  const form = useRef<HTMLFormElement>(null)
  const { title: heading, Step } = CONTENT[slug]
  const last = index === STEPS.length - 1
  // Les erreurs n'apparaissent qu'après un essai, puis s'effacent dès la correction
  const errors: Errors = submitted ? stepErrors(slug, profile) : {}

  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [])

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (Object.keys(stepErrors(slug, profile)).length > 0) {
      setSubmitted(true)
      // Attendre l'affichage des erreurs avant d'y amener la personne
      requestAnimationFrame(() =>
        form.current
          ?.querySelector<HTMLElement>('[data-invalide] input, input[aria-invalid="true"]')
          ?.focus(),
      )
      return
    }
    if (!last) {
      navigate(`/profil/${review ? 'bilan' : STEPS[index + 1].slug}`)
      return
    }
    const account = pendingAccount()
    // Rechargée en route, la page a perdu le mot de passe : la personne le retape, ses réponses restent
    if (!clientId && !account) return navigate('/inscription', { state: { back: 'retaper' } })
    setSaving('en cours')
    try {
      openTwin(await saveTwin(clientId, name, profile, account ?? undefined), name, profile)
      navigate('/jumeau')
    } catch (error) {
      if (clientId && isGone(error)) return forgetTwin(clientId)
      if (!clientId && isTaken(error)) return navigate('/inscription', { state: { back: 'prise' } })
      console.error(error)
      setSaving('échec')
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-[760px] pt-6 pb-4 lg:pt-2">
      <title>{`${STEPS[index].label} | AfroBeautyTwin`}</title>
      <CombProgress current={slug} />
      <h1 ref={title} tabIndex={-1} className="mt-8 text-4xl outline-none sm:text-5xl">
        {heading}
      </h1>
      <div key={slug} className="arrivee mt-8 grid grid-cols-[minmax(0,1fr)] gap-9">
        <Step profile={profile} errors={errors} />
      </div>
      <p className="erreur mt-8" role="alert">
        {saving === 'échec' &&
          'Votre jumeau n’a pas pu être enregistré. Vos réponses sont gardées : réessayez dans un instant.'}
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <Link to={index === 0 ? (clientId ? '/jumeau' : '/inscription') : `/profil/${review ? 'bilan' : STEPS[index - 1].slug}`} className="lien">
          Retour
        </Link>
        <button className="bouton" disabled={saving === 'en cours'}>
          {last
            ? clientId
              ? 'Mettre à jour mon jumeau'
              : 'Créer mon jumeau'
            : review
              ? 'Revenir au bilan'
              : 'Continuer'}
        </button>
      </div>
    </form>
  )
}
