import { useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useLocation } from 'react-router'
import CodeField, { CODE_LENGTH } from '../components/CodeField'
import CombEdge from '../components/CombEdge'
import Field from '../components/Field'
import Shelf from '../components/Shelf'
import Split from '../components/Split'
import TwinPortrait from '../components/TwinPortrait'
import { SIMULATED, logIn, register } from '../lib/api'
import { ApiError, type Session } from '../lib/contract'
import { openSession, useProfile } from '../lib/profileStore'
import { HAIR_TYPES } from '../lib/strands'
import { SALON_DEMO_CODE } from '../mocks/server'

type Mode = 'inscription' | 'connexion' | 'salon'

const CONTENT: Record<Mode, { page: string; title: string; intro: string; action: string; panel: string }> = {
  inscription: {
    page: 'Créer mon espace',
    title: 'D’abord, faisons connaissance',
    intro: 'Un prénom et un code suffisent. Votre jumeau vous attendra ici à chaque visite.',
    action: 'Créer mon espace',
    panel: 'Enchanté. Je n’attends plus que vous.',
  },
  connexion: {
    page: 'Se connecter',
    title: 'Retrouvez votre jumeau',
    intro: 'Il a gardé vos réponses, vos achats et vos avis.',
    action: 'Me connecter',
    panel: 'Je n’ai rien oublié.',
  },
  salon: {
    page: 'Espace salon',
    title: 'Ouvrez le salon',
    intro: 'Placez vos articles, suivez le stock et les commandes.',
    action: 'Ouvrir le salon',
    panel: 'Chaque article placé ici peut trouver la bonne personne.',
  },
}

type Errors = { name?: string; code?: string; confirmation?: string; form?: string }

function failureMessage(error: unknown, mode: Mode): string {
  const status = error instanceof ApiError ? error.status : null
  if (status === 409) return 'Ce prénom est déjà pris. Ajoutez une initiale, ou connectez-vous si c’est bien vous.'
  if (status === 401) return mode === 'salon' ? 'Ce n’est pas le code du salon.' : 'Prénom ou code incorrect.'
  return 'Le service ne répond pas. Réessayez dans un instant.'
}

/** Page à ouvrir une fois la personne connectée. */
function landing(session: Session, from?: string): string {
  if (session.role === 'salon') return from ?? '/salon'
  if (!session.client_id) return '/profil'
  return from && !from.startsWith('/profil') ? from : '/jumeau'
}

export default function SignIn({ mode }: { mode: Mode }) {
  const { session, profile } = useProfile()
  const { state } = useLocation()
  if (session?.role === (mode === 'salon' ? 'salon' : 'client')) {
    return <Navigate to={landing(session, state?.from)} replace />
  }

  const { page, panel } = CONTENT[mode]
  return (
    <>
      <title>{`${page} | AfroBeautyTwin`}</title>
      <Split
        label={mode === 'salon' ? 'Le rayon du salon' : 'Votre jumeau'}
        panel={
          <div className="flex h-28 items-center gap-4 overflow-hidden px-5 lg:h-full lg:flex-col lg:items-stretch lg:px-0">
            <p className="titre max-lg:order-2 max-lg:text-lg lg:px-10 lg:pt-12 lg:text-3xl xl:px-14">{panel}</p>
            {mode === 'salon' ? (
              <Shelf categories={['soin peau', 'soin cheveux', 'huile', 'spray']} />
            ) : (
              <>
                <TwinPortrait
                  hair={profile.hairType ?? [...HAIR_TYPES]}
                  className="max-lg:mt-6 max-lg:h-36 max-lg:self-start lg:mt-8 lg:min-h-0 lg:flex-1"
                />
                <div className="bg-white max-lg:hidden">
                  <CombEdge className="-mt-px w-full text-indigo" />
                </div>
              </>
            )}
          </div>
        }
      >
        <SignInForm key={mode} mode={mode} from={state?.from} />
      </Split>
    </>
  )
}

function SignInForm({ mode, from }: { mode: Mode; from?: string }) {
  const { session } = useProfile()
  const [name, setName] = useState('')
  const [code, setCode] = useState('')
  const [confirmation, setConfirmation] = useState('')
  const [visible, setVisible] = useState(false)
  const [errors, setErrors] = useState<Errors>({})
  const [sending, setSending] = useState(false)
  const form = useRef<HTMLFormElement>(null)
  const { title, intro, action } = CONTENT[mode]
  // Comparés à chaque chiffre : l'erreur apparaît au premier qui diffère
  const different = !code.startsWith(confirmation)
  const confirmed = code.length === CODE_LENGTH && confirmation === code

  async function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {}
    if (mode !== 'salon' && name.trim().length < 2) found.name = 'Écrivez votre prénom.'
    if (code.length < CODE_LENGTH) found.code = 'Le code compte quatre chiffres.'
    else if (mode === 'inscription' && !confirmed) found.confirmation = 'Écrivez une deuxième fois le même code.'
    setErrors(found)
    if (Object.keys(found).length > 0) {
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[aria-invalid="true"]')?.focus())
      return
    }

    setSending(true)
    try {
      if (mode === 'inscription') {
        openSession(await register(name, code))
      } else {
        const opened = await logIn(mode === 'salon' ? { role: 'salon', code } : { role: 'client', name, code })
        openSession(opened.session, opened.profile)
      }
    } catch (error) {
      if (!(error instanceof ApiError)) console.error(error)
      setErrors({ form: failureMessage(error, mode) })
      setSending(false)
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-[560px] py-10 lg:py-12">
      <h1 className="text-4xl sm:text-5xl">{title}</h1>
      <p className="mt-4 text-lg">{intro}</p>

      {session && (
        <p className="mt-6 rounded-lg bg-karite px-4 py-3">
          {session.role === 'salon' ? 'Le salon est ouvert' : `L’espace de ${session.name} est ouvert`} dans cet
          onglet. Il sera fermé si vous continuez.
        </p>
      )}

      {mode !== 'salon' && (
        <div className="mt-9">
          <Field
            id="prenom"
            label="Votre prénom"
            value={name}
            maxLength={40}
            error={errors.name}
            onChange={(event) => {
              setName(event.target.value)
              setErrors({ ...errors, name: undefined, form: undefined })
            }}
          />
        </div>
      )}

      <div className="mt-8">
        <label htmlFor="code" className="titre text-xl">
          {mode === 'salon' ? 'Le code du salon' : 'Votre code'}
        </label>
        <p id="code-aide" className="mt-1 text-indigo-doux">
          {mode === 'inscription'
            ? 'Quatre chiffres que vous n’utilisez nulle part ailleurs.'
            : 'Quatre chiffres.'}
        </p>
        <div className="flex flex-wrap items-center gap-x-7">
          <CodeField
            id="code"
            code={code}
            visible={visible}
            invalid={!!errors.code}
            describedBy="code-aide code-erreur"
            onChange={(value) => {
              setCode(value)
              setErrors({ ...errors, code: undefined, confirmation: undefined, form: undefined })
            }}
          />
          <button type="button" className="lien mt-4" aria-pressed={visible} onClick={() => setVisible(!visible)}>
            {visible ? 'Cacher le code' : 'Voir le code'}
          </button>
        </div>
        <p id="code-erreur" className="erreur" role="alert">
          {errors.code}
        </p>
      </div>

      {mode === 'inscription' && (
        <div className="mt-8">
          <label htmlFor="confirmation" className="titre text-xl">
            Confirmez votre code
          </label>
          <CodeField
            id="confirmation"
            code={confirmation}
            visible={visible}
            invalid={different || !!errors.confirmation}
            describedBy="confirmation-erreur"
            onChange={(value) => {
              setConfirmation(value)
              setErrors({ ...errors, confirmation: undefined, form: undefined })
            }}
          />
          <p id="confirmation-erreur" className="erreur" role="alert">
            {different ? 'Les deux codes sont différents.' : errors.confirmation}
          </p>
          <p className="mt-2 font-bold empty:hidden" role="status">
            {confirmed && (
              <>
                <svg viewBox="0 0 20 20" className="mr-2 inline h-5 w-5 align-[-0.2em]" aria-hidden="true">
                  <circle cx={10} cy={10} r={10} fill="var(--color-aloe)" />
                  <path d="M5.5 10.5L8.8 13.7L14.5 7" fill="none" stroke="#fff" strokeWidth={2.4} strokeLinecap="round" strokeLinejoin="round" />
                </svg>
                Les deux codes sont identiques.
              </>
            )}
          </p>
        </div>
      )}

      {SIMULATED && mode === 'salon' && (
        <p className="mt-6 max-w-sm rounded-lg bg-karite px-4 py-3">
          Version de démonstration : le code du salon est <strong>{SALON_DEMO_CODE}</strong>.
        </p>
      )}

      <p className="erreur mt-6" role="alert">
        {errors.form}
      </p>
      <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
        <button className="bouton max-sm:w-full" disabled={sending}>
          {action}
        </button>
        {mode === 'inscription' && (
          <Link to="/connexion" state={{ from }} className="lien">
            J’ai déjà un espace
          </Link>
        )}
        {mode === 'connexion' && (
          <Link to="/inscription" state={{ from }} className="lien">
            Je viens pour la première fois
          </Link>
        )}
      </div>
    </form>
  )
}
