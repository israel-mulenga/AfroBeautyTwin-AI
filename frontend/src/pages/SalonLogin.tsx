import { useState, type FormEvent } from 'react'
import { Link, Navigate, useNavigate } from 'react-router'
import Field from '../components/Field'
import PasswordField from '../components/PasswordField'
import { emailError } from '../lib/account'
import { isRefused, salonLogIn } from '../lib/api'
import { useSession } from '../lib/session'

/** Connexion de l'espace salon : un compte unique, celui du salon. */
export default function SalonLogin() {
  const session = useSession()
  const navigate = useNavigate()
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState(false)
  const [failure, setFailure] = useState('')
  const errors = submitted ? { email: emailError(email), password: password ? '' : 'Écrivez le mot de passe.' } : {}

  if (session?.role === 'salon') return <Navigate to="/salon" replace />

  async function submit(event: FormEvent) {
    event.preventDefault()
    setFailure('')
    if (emailError(email) || !password) {
      setSubmitted(true)
      document.getElementById(emailError(email) ? 'email-salon' : 'mot-de-passe-salon')?.focus()
      return
    }
    setSending(true)
    try {
      await salonLogIn({ email: email.trim(), password })
      navigate('/salon')
    } catch (error) {
      console.error(error)
      setSending(false)
      setFailure(
        isRefused(error)
          ? 'Adresse e-mail ou mot de passe incorrect.'
          : 'La connexion n’a pas abouti. Vérifiez votre réseau, puis réessayez.',
      )
    }
  }

  return (
    <main className="arrivee max-w-[600px] px-5 py-12 sm:px-8 lg:px-14 lg:py-20">
      <title>Espace salon | AfroBeautyTwin</title>
      <h1 className="text-4xl sm:text-5xl">Espace salon</h1>
      <p className="mt-4 text-lg">Le stock, les commandes et ce que vos clientes attendent.</p>
      <form onSubmit={submit} noValidate>
        <div className="mt-9 grid gap-7">
          <Field
            id="email-salon"
            label="Adresse e-mail du salon"
            type="email"
            inputMode="email"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            maxLength={254}
            value={email}
            error={errors.email}
            onChange={(event) => setEmail(event.target.value)}
          />
          <PasswordField
            id="mot-de-passe-salon"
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
            {sending ? 'Connexion…' : 'Ouvrir l’espace salon'}
          </button>
          <Link to="/" className="lien">
            Retour à la boutique
          </Link>
        </div>
      </form>
    </main>
  )
}
