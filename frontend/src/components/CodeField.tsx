import { useRef } from 'react'

export const CODE_LENGTH = 4

type Props = { id: string; code: string; onChange: (code: string) => void; invalid: boolean; describedBy: string }

/** Code à quatre chiffres : chaque chiffre remplit une dent du peigne. Un seul vrai champ, posé dessus. */
export default function CodeField({ id, code, onChange, invalid, describedBy }: Props) {
  const input = useRef<HTMLInputElement>(null)

  return (
    <div className="peigne-code">
      <ol className="peigne" aria-hidden="true">
        {Array.from({ length: CODE_LENGTH }, (_, i) => (
          <li key={i} data-etat={i < code.length ? 'faite' : 'a-venir'} data-suivante={i === code.length || undefined}>
            <span />
          </li>
        ))}
      </ol>
      <input
        ref={input}
        id={id}
        type="password"
        inputMode="numeric"
        autoComplete="off"
        maxLength={CODE_LENGTH}
        value={code}
        aria-invalid={invalid}
        aria-describedby={describedBy}
        onChange={(event) => onChange(event.target.value.replace(/\D/g, ''))}
        // Le curseur est invisible : il reste toujours après le dernier chiffre
        onSelect={() => input.current?.setSelectionRange(code.length, code.length)}
      />
    </div>
  )
}
