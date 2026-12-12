import { useState, type FormEvent } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import Field from '../components/Field'
import GreetingPanel from '../components/GreetingPanel'
import PasswordField from '../components/PasswordField'
import Split from '../components/Split'
import { emailError, newPasswordError, PASSWORD_MIN } from '../lib/account'
import { startTwin, useProfile } from '../lib/profileStore'

type Errors = { name?: string; email?: string; password?: string }

const TAKEN = 'Cette adresse a déjà un jumeau. Connectez-vous, ou choisissez une autre adresse.'
const RETYPE = 'Retapez votre mot de passe : il n’est pas gardé quand la page se recharge.'

/** Le prénom et les identifiants, puis le questionnaire : l'API crée le jumeau et son compte à la fin. */
export default function Welcome() {
  const { clientId, name: current, email: pending, profile } = useProfile()
  const navigate = useNavigate()
  // Renvoyée ici par la fin du questionnaire : adresse déjà prise, ou mot de passe perdu au rechargement
  const back: 'prise' | 'retaper' | undefined = useLocation().state?.back
  const [name, setName] = useState(clientId ? '' : current)
  const [email, setEmail] = useState(clientId ? '' : pending)
  const [password, setPassword] = useState('')
  const [errors, setErrors] = useState<Errors>(
    back === 'prise' ? { email: TAKEN } : back === 'retaper' ? { password: RETYPE } : {},
  )

  function submit(event: FormEvent) {
    event.preventDefault()
    const found: Errors = {
      name: name.trim().length < 2 ? 'Écrivez votre prénom.' : '',
      // L'adresse refusée par l'API reste refusée tant qu'elle n'a pas changé
      email: emailError(email) || (back === 'prise' && email.trim() === pending ? TAKEN : ''),
      password: newPasswordError(password),
    }
    const invalid = (['name', 'email', 'password'] as const).find((field) => found[field])
    if (invalid) {
      setErrors(found)
      document.getElementById({ name: 'prenom', email: 'email', password: 'mot-de-passe' }[invalid])?.focus()
      return
    }
    startTwin(name.trim(), email.trim(), password)
    // Le questionnaire était fini : retour au bilan, d'où le jumeau se crée
    navigate(back ? '/profil/bilan' : '/profil')
  }

  const edit = (field: keyof Errors) => setErrors({ ...errors, [field]: '' })

  return (
    <>
      <title>Créer mon jumeau | AfroBeautyTwin</title>
      <Split
        label="Votre jumeau"
        panel={<GreetingPanel hair={clientId ? null : profile.hairType}>Enchanté. Je n’attends plus que vous.</GreetingPanel>}
      >
        <form onSubmit={submit} noValidate className="arrivee max-w-[560px] py-10 lg:py-12">
          <h1 className="text-4xl sm:text-5xl">D’abord, faisons connaissance</h1>
          <p className="mt-4 text-lg">
            Votre prénom et de quoi retrouver votre jumeau, puis quelques questions sur vos cheveux, votre peau et vos
            envies.
          </p>
          <div className="mt-9 grid gap-7">
            <Field
              id="prenom"
              label="Votre prénom"
              autoComplete="given-name"
              value={name}
              maxLength={40}
              error={errors.name}
              onChange={(event) => {
                setName(event.target.value)
                edit('name')
              }}
            />
            <Field
              id="email"
              label="Adresse e-mail"
              hint="Elle sert à retrouver votre jumeau."
              type="email"
              inputMode="email"
              autoComplete="email"
              autoCapitalize="none"
              spellCheck={false}
              maxLength={254}
              value={email}
              error={errors.email}
              onChange={(event) => {
                setEmail(event.target.value)
                edit('email')
              }}
            />
            <PasswordField
              id="mot-de-passe"
              label="Mot de passe"
              hint={`Au moins ${PASSWORD_MIN} caractères.`}
              autoComplete="new-password"
              value={password}
              error={errors.password}
              onChange={(event) => {
                setPassword(event.target.value)
                edit('password')
              }}
            />
          </div>
          <div className="mt-10 flex flex-wrap items-center gap-x-7 gap-y-3">
            <button className="bouton max-sm:w-full">Continuer</button>
            <Link to="/connexion" className="lien">
              J’ai déjà un jumeau
            </Link>
          </div>
        </form>
      </Split>
    </>
  )
}
