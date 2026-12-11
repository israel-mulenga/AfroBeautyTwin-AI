import { useState } from 'react'
import { Link } from 'react-router'
import { placeOrder } from '../lib/api'
import { ApiError } from '../lib/contract'

type Props = {
  clientId: string
  productId: string
  productName: string
  onOrdered: () => void
}

export default function OrderButton({ clientId, productId, productName, onOrdered }: Props) {
  const [state, setState] = useState<'prêt' | 'envoi' | 'fait'>('prêt')
  const [error, setError] = useState('')

  async function order() {
    setState('envoi')
    setError('')
    try {
      await placeOrder(clientId, productId)
      setState('fait')
      onOrdered()
    } catch (failure) {
      console.error(failure)
      setState('prêt')
      setError(
        failure instanceof ApiError && failure.status === 409
          ? 'Ce produit vient d’être épuisé.'
          : 'La commande n’a pas été enregistrée. Réessayez dans un instant.',
      )
    }
  }

  return (
    <div className="max-sm:w-full">
      {state !== 'fait' && (
        <button
          type="button"
          className="bouton max-sm:w-full"
          aria-label={`Commander : ${productName}`}
          disabled={state === 'envoi'}
          onClick={order}
        >
          Commander
        </button>
      )}
      <p role="status">
        {state === 'fait' && (
          <>
            <span className="font-bold">Commande enregistrée.</span>{' '}
            <Link to="/achats" className="lien">
              Voir mes achats
            </Link>
          </>
        )}
      </p>
      <p className="erreur" role="alert">
        {error}
      </p>
    </div>
  )
}
