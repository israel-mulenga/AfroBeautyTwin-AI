const DROP = 'M8 1C9.8 5.4 14.5 9.4 14.5 14.6C14.5 18.4 11.6 21 8 21C4.4 21 1.5 18.4 1.5 14.6C1.5 9.4 6.2 5.4 8 1Z'

/** Niveau de preuve en gouttes pleines. Un niveau inconnu n'est jamais montré comme un zéro. */
export default function Evidence({ level }: { level: number | null }) {
  return (
    <span className="inline-flex items-center gap-2">
      {level !== null && (
        <svg viewBox="-1 0 56 22" className="h-5 w-auto" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <path
              key={i}
              d={DROP}
              transform={`translate(${i * 19} 0)`}
              fill={i < level ? 'var(--color-aloe)' : 'none'}
              stroke={i < level ? 'var(--color-aloe)' : 'var(--color-trait-champ)'}
              strokeWidth={1.5}
            />
          ))}
        </svg>
      )}
      {level === null ? 'Preuves non connues' : `Preuves : ${level} sur 3`}
    </span>
  )
}
