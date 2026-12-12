import { useState, type FormEvent } from 'react'
import { Link, useNavigate } from 'react-router'
import Field from '../components/Field'
import GreetingPanel from '../components/GreetingPanel'
import Split from '../components/Split'
import { startTwin, useProfile } from '../lib/profileStore'

/** Le prénom, puis le questionnaire : l'API crée le jumeau à la fin. */
export default function Welcome() {
  const { clientId, name: current, profile } = useProfile()
  const navigate = useNavigate()
  const [name, setName] = useState(clientId ? '' : current)
  const [error, setError] = useState('')

  function submit(event: FormEvent) {
    event.preventDefault()
    if (name.trim().length < 2) {
      setError('Écrivez votre prénom.')
      document.getElementById('prenom')?.focus()
      return
    }
    startTwin(name.trim())
    navigate('/profil')
  }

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
            Votre prénom, puis quelques questions sur vos cheveux, votre peau et vos envies.
          </p>
          <div className="mt-9">
            <Field
              id="prenom"
              label="Votre prénom"
              value={name}
              maxLength={40}
              error={error}
              onChange={(event) => {
                setName(event.target.value)
                setError('')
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
