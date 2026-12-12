import { useState, type ComponentProps } from 'react'
import Field from './Field'

type Props = Omit<ComponentProps<typeof Field>, 'type' | 'after'>

/** Mot de passe, avec un bouton pour le lire le temps de vérifier ce qu'on a tapé. */
export default function PasswordField(props: Props) {
  const [shown, setShown] = useState(false)
  return (
    <Field
      {...props}
      type={shown ? 'text' : 'password'}
      autoCapitalize="none"
      autoCorrect="off"
      spellCheck={false}
      after={
        <button type="button" className="lien shrink-0" aria-controls={props.id} onClick={() => setShown(!shown)}>
          {shown ? 'Masquer' : 'Afficher'}
          <span className="sr-only"> le mot de passe</span>
        </button>
      }
    />
  )
}
