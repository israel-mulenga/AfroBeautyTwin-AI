import { useEffect, useState } from 'react'
import { fetchTwinView, isGone } from './api'
import type { TwinView } from './history'
import { closeSession } from './profileStore'
import { onTwinChange } from './twinChanges'

/** Jumeau à jour : relu après chaque commande, avis ou modification du profil. */
export function useTwin(clientId: string | null): TwinView | null {
  const [view, setView] = useState<TwinView | null>(null)

  useEffect(() => {
    if (!clientId) return
    let controller = new AbortController()

    function refresh() {
      controller.abort()
      controller = new AbortController()
      const { signal } = controller
      fetchTwinView(clientId!, signal)
        .then((loaded) => {
          if (!signal.aborted) setView(loaded)
        })
        .catch((error) => {
          if (signal.aborted) return
          if (isGone(error)) closeSession()
          else console.error(error)
        })
    }

    refresh()
    const stop = onTwinChange(refresh)
    return () => {
      stop()
      controller.abort()
    }
  }, [clientId])

  return clientId ? view : null
}
