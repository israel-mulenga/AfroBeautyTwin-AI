import { useState, type ReactNode } from 'react'

/**
 * Une valeur relue en direct : quand elle change pendant qu'on regarde, elle s'éclaire un instant.
 * Rien au premier affichage.
 */
export default function Live({ value, children }: { value: string | number; children?: ReactNode }) {
  const [seen, setSeen] = useState(value)
  const [changes, setChanges] = useState(0)
  if (seen !== value) {
    setSeen(value)
    setChanges(changes + 1)
  }
  return (
    <span key={changes} className={changes > 0 ? 'eclat' : undefined}>
      {children ?? value}
    </span>
  )
}
