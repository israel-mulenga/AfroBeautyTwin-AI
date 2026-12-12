import { useEffect, useState, type ReactNode } from 'react'
import { onTwinChange } from '../lib/twinChanges'

type Props<T> = {
  /** Doit rester la même fonction d'un affichage à l'autre (useCallback). */
  load: (signal: AbortSignal) => Promise<T>
  waiting: string
  failure: string
  /** Relit aussi les données toutes les `every` millisecondes, pour voir ce qui vient d'un autre appareil. */
  every?: number
  /** Marges de l'attente et de la panne, quand la page pose les siennes. */
  className?: string
  /** Le contenu arrive en douceur. Non pour un cadre qui entoure d'autres pages : elles s'animent elles-mêmes. */
  arrive?: boolean
  children: (data: T) => ReactNode
}

/**
 * Charge les données d'une page : attente, panne avec « Réessayer », puis contenu. Les relit dès
 * qu'un jumeau change, même depuis un autre onglet.
 */
export default function Loader<T>({ load, waiting, failure, every, className = '', arrive = true, children }: Props<T>) {
  const [data, setData] = useState<T | null>(null)
  const [failed, setFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)

  useEffect(() => {
    const controller = new AbortController()
    let timer: ReturnType<typeof setTimeout>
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
      .finally(() => {
        if (every && !controller.signal.aborted) timer = setTimeout(() => setAttempt((n) => n + 1), every)
      })
    return () => {
      controller.abort()
      clearTimeout(timer)
    }
  }, [load, attempt, every])

  useEffect(() => onTwinChange(() => setAttempt((n) => n + 1)), [])

  function retry() {
    setFailed(false)
    setAttempt((n) => n + 1)
  }

  if (data === null && failed) {
    return (
      <div className={`max-w-[600px] py-10 lg:py-16 ${className}`} role="alert">
        <p className="titre text-4xl sm:text-5xl">{failure}</p>
        <p className="mt-5 text-lg">Le service ne répond pas. Réessayez dans un instant.</p>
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

  const content = (
    <>
      {/* Une relecture manquée ne retire pas ce qui est déjà à l'écran */}
      {failed && (
        <div className="sticky top-(--nav) z-10 flex flex-wrap items-center gap-x-6 rounded-lg bg-karite px-4 py-2" role="alert">
          <p>
            <span className="font-bold">Le service ne répond plus.</span> Ce que vous voyez peut avoir changé.
          </p>
          <button type="button" className="lien" onClick={retry}>
            Réessayer
          </button>
        </div>
      )}
      {children(data)}
    </>
  )
  return arrive ? <div className="arrivee">{content}</div> : content
}
