import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import Field from '../components/Field'
import GreetingPanel from '../components/GreetingPanel'
import PasswordField from '../components/PasswordField'
import Split from '../components/Split'
import { emailError } from '../lib/account'
import { isGone, isMissingRoute, isRefused, logIn } from '../lib/api'
import { openTwin, useProfile } from '../lib/profileStore'

type Errors = { email?: string; password?: string }

function check(email: string, password: string): Errors {
  return { email: emailError(email), password: password ? '' : 'Écrivez votre mot de passe.' }
}

function failureText(error: unknown) {
  if (isRefused(error)) return 'Adresse e-mail ou mot de passe incorrect.'
  // Une API sans la route de connexion répond 404 ou 405
  if (isGone(error) || isMissingRoute(error)) return 'La connexion n’est pas encore ouverte. Réessayez un peu plus tard.'
  console.error(error)
  return 'La connexion n’a pas abouti. Vérifiez votre réseau, puis réessayez.'
}

/** Connexion avec l'adresse e-mail et le mot de passe choisis à la création du jumeau. */
export default function Login() {
  const { profile } = useProfile()
  const navigate = useNavigate()
  const from: string | undefined = useLocation().state?.from
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  // Les erreurs n'apparaissent qu'après un essai, puis suivent la saisie
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState('')
  const errors = submitted ? check(email, password) : {}

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure('')
    const found = check(email, password)
    if (found.email || found.password) {
      setSubmitted(true)
      document.getElementById(found.email ? 'email' : 'mot-de-passe')?.focus()
      return
    }
    setSending(true)
    try {
      const twin = await logIn({ email: email.trim(), password })
      openTwin(twin.clientId, twin.name, twin.profile)
      navigate(from ?? '/jumeau')
    } catch (error) {
      setSending(false)
      setFailure(failureText(error))
    }
  }

  return (
    <>
      <title>Retrouver mon jumeau | AfroBeautyTwin</title>
      <Split label="Votre jumeau" panel={<GreetingPanel hair={profile.hairType}>Je n’ai rien oublié.</GreetingPanel>}>
        <form onSubmit={submit} noValidate className="arrivee max-w-[560px] py-10 lg:py-12">
          <h1 className="text-4xl sm:text-5xl">Retrouver mon jumeau</h1>
          <p className="mt-4 text-lg">
            Il a gardé vos réponses, vos achats et vos avis. Entrez l’adresse{' '}
            <span className="whitespace-nowrap">e-mail</span> et le mot de passe choisis à sa création.
          </p>
          <div className="mt-9 grid gap-7">
            <Field
              id="email"
              label="Adresse e-mail"
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={email}
              error={errors.email}
              onChange={(event) => setEmail(event.target.value)}
            />
            <PasswordField
              id="mot-de-passe"
              label="Mot de passe"
              autoComplete="current-password"
              value={password}
              error={errors.password}
              onChange={(event) => setPassword(event.target.value)}
            />
          </div>
          <p className="erreur mt-8" role="alert">
            {failure}
          </p>
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
            <button className="bouton max-sm:w-full" disabled={sending}>
              {sending ? 'Connexion…' : 'Me connecter'}
            </button>
            <Link to="/inscription" className="lien">
              Créer mon jumeau
            </Link>
          </div>
        </form>
      </Split>
    </>
  )
}
