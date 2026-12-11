import { useId, type ReactNode } from 'react'

export type BoardOption<T extends string> = {
  value: T
  label: string
  detail?: string
  drawing?: ReactNode
}

type Props<T extends string> = {
  legend: string
  hint?: string
  options: BoardOption<T>[]
  selected: T[]
  onToggle: (value: T) => void
  multiple?: boolean
  error?: string
  /** Classes de colonnes de la planche. */
  columns: string
  /** Dessin à gauche du texte sur téléphone, au-dessus sur grand écran. */
  rowOnMobile?: boolean
  /** Dessin à gauche du texte quand les cases sont assez larges, pour une planche moins haute. */
  rowOnDesktop?: boolean
}

/** Planche de choix d'un seul tenant, comme un nuancier de salon. Radios ou cases à cocher natives. */
export default function Board<T extends string>({
  legend,
  hint,
  options,
  selected,
  onToggle,
  multiple = false,
  error,
  columns,
  rowOnMobile = false,
  rowOnDesktop = false,
}: Props<T>) {
  const id = useId()

  return (
    <fieldset aria-describedby={`${id}-aide ${id}-erreur`} data-invalide={error ? true : undefined}>
      <legend className="titre text-xl">{legend}</legend>
      <p id={`${id}-aide`} className="mt-1 text-indigo-doux">
        {hint}
      </p>
      <div className={`planche mt-4 ${columns}`}>
        {options.map(({ value, label, detail, drawing }) => (
          <label
            key={value}
            className={`case ${rowOnMobile ? 'max-sm:flex-row max-sm:items-center max-sm:text-left' : ''} ${
              rowOnDesktop ? 'sm:max-lg:flex-row sm:max-lg:text-left xl:flex-row xl:text-left' : ''
            }`}
          >
            <input
              type={multiple ? 'checkbox' : 'radio'}
              name={id}
              value={value}
              checked={selected.includes(value)}
              onChange={() => onToggle(value)}
              className="sr-only"
            />
            {drawing ?? <span className={`marque ${multiple ? 'carree' : ''}`} aria-hidden="true" />}
            <span>
              <span className="block font-bold">{label}</span>
              {detail && <span className="case-detail block text-sm leading-snug">{detail}</span>}
            </span>
          </label>
        ))}
      </div>
      <p id={`${id}-erreur`} className="erreur" role="alert">
        {error}
      </p>
    </fieldset>
  )
}
