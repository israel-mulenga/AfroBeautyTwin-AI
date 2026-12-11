import { useEffect, useState, type ReactNode } from 'react'
import { onTwinChange } from '../lib/twinChanges'

type Props<T> = {
  /** Doit rester la même fonction d'un affichage à l'autre (useCallback). */
  load: (signal: AbortSignal) => Promise<T>
  waiting: string
  failure: string
  /** Marges de l'attente et de la panne, quand la page pose les siennes. */
  className?: string
  children: (data: T) => ReactNode
}

/**
 * Charge les données d'une page : attente, panne avec « Réessayer », puis contenu. Les relit dès
 * qu'un jumeau change, même depuis un autre onglet.
 */
export default function Loader<T>({ load, waiting, failure, className = '', children }: Props<T>) {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    load(AbortSignal.any([controller.signal, AbortSignal.timeout(10_000)]))
      .then((loaded) => {
        if (controller.signal.aborted) return
        setData(loaded)
        setFailed(false)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error(error)
        setFailed(true)
      })
    return () => controller.abort()
  }, [load, attempt])

  useEffect(() => onTwinChange(() => setAttempt((n) => n + 1)), [])

  function retry() {
    setFailed(false)
    setAttempt((n) => n + 1)
  }

  if (failed) {
    return (
      <div className={`max-w-[600px] py-10 lg:py-16 ${className}`} role="alert">
        <h1 className="text-4xl sm:text-5xl">{failure}</h1>
        <p className="mt-5 text-lg">
          Le service ne répond pas. Rien n’est perdu : réessayez dans un instant.
        </p>
        <button type="button" className="bouton mt-8 max-sm:w-full" onClick={retry}>
          Réessayer
        </button>
      </div>
    )
  }

  if (data === null) {
    return (
      <p className={`py-10 text-lg lg:py-16 ${className}`} role="status">
        {waiting}
      </p>
    )
  }

  return children(data)
}
