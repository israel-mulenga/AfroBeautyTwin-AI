import { useId, useState, type FormEvent } from 'react'
import { restock } from '../lib/api'
import { plural } from '../lib/salon'

type Props = { productId: string; name: string; onDone: (message: string) => void }

/** Quantité reçue, à ajouter au stock d'un article. */
export default function Restock({ productId, name, onDone }: Props) {
  const [quantity, setQuantity] = useState('10')
  const [error, setError] = useState('')
  const [sending, setSending] = useState(false)
  const id = useId()

  async function submit(event: FormEvent) {
    event.preventDefault()
    const received = /^\d+$/.test(quantity.trim()) ? Number(quantity) : 0
    if (received === 0) return setError('Écrivez une quantité.')
    setError('')
    setSending(true)
    try {
      await restock(productId, received)
      onDone(`${name} : ${plural(received, 'article reçu', 'articles reçus')}.`)
    } catch (failure) {
      console.error(failure)
      setError('Réessayez dans un instant.')
    }
    setSending(false)
  }

  return (
    <form onSubmit={submit} noValidate>
      <div className="flex gap-2">
        <label htmlFor={id} className="sr-only">
          Quantité reçue : {name}
        </label>
        <input
          id={id}
          className="champ w-16 px-2 text-center"
          inputMode="numeric"
          autoComplete="off"
          value={quantity}
          aria-invalid={!!error}
          aria-describedby={`${id}-erreur`}
          onChange={(event) => setQuantity(event.target.value)}
        />
        <button className="champ px-4 font-bold hover:border-indigo" aria-label={`Réapprovisionner : ${name}`} disabled={sending}>
          Réapprovisionner
        </button>
      </div>
      <p id={`${id}-erreur`} className="erreur" role="alert">
        {error}
      </p>
    </form>
  )
}
