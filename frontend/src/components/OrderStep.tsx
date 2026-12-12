import { useState } from 'react'
import { advanceOrder } from '../lib/api'
import type { ApiOrder } from '../lib/contract'

export const STATUS_LABELS: Record<ApiOrder['status'], string> = {
  paid: 'Payée',
  prepared: 'Préparée',
  delivered: 'Livrée',
  cancelled: 'Annulée',
}

const NEXT = { paid: { to: 'prepared', label: 'Marquer préparée' }, prepared: { to: 'delivered', label: 'Marquer livrée' } } as const

/** L'état d'une commande et, tant qu'elle n'est pas livrée, le geste qui la fait avancer d'une étape. */
export default function OrderStep({ orderId, status, who }: { orderId: string; status: ApiOrder['status']; who: string }) {
  const [state, setState] = useState<'repos' | 'envoi' | 'échec'>('repos')
  const next = status === 'paid' || status === 'prepared' ? NEXT[status] : null

  async function advance() {
    if (!next) return
    setState('envoi')
    try {
      await advanceOrder(orderId, next.to)
      setState('repos')
    } catch (error) {
      console.error(error)
      setState('échec')
    }
  }

  return (
    <div className="mt-1 flex flex-wrap items-center gap-x-5 gap-y-1">
      <span className="font-bold">{STATUS_LABELS[status]}</span>
      {next && (
        <button type="button" className="lien" disabled={state === 'envoi'} aria-label={`${next.label} : commande de ${who}`} onClick={advance}>
          {next.label}
        </button>
      )}
      <span className="erreur" role="alert">
        {state === 'échec' && 'L’étape n’a pas pu être enregistrée. Réessayez.'}
      </span>
    </div>
  )
}
