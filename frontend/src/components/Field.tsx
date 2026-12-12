import type { ComponentProps, ReactNode } from 'react'

type Props = ComponentProps<'input'> & {
  id: string
  label: string
  hint?: string
  error?: string
  unit?: string
  /** Placé après le champ, sur la même ligne : un bouton par exemple. */
  after?: ReactNode
}

/** Champ de texte avec son titre, son aide et son erreur. */
export default function Field({ id, label, hint, error, unit, after, className = 'w-full max-w-sm', ...input }: Props) {
  return (
    <div>
      <label htmlFor={id} className="titre text-xl">
        {label}
      </label>
      {hint && (
        <p id={`${id}-aide`} className="mt-1 text-indigo-doux">
          {hint}
        </p>
      )}
      <div className="mt-3 flex items-center gap-3">
        <input
          id={id}
          autoComplete="off"
          aria-invalid={!!error}
          aria-describedby={`${id}-aide ${id}-erreur`}
          className={`champ ${className}`}
          {...input}
        />
        {unit && <span className="font-bold">{unit}</span>}
        {after}
      </div>
      <p id={`${id}-erreur`} className="erreur" role="alert">
        {error}
      </p>
    </div>
  )
}
