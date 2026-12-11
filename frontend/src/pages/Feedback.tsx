import { useCallback, useEffect, useRef, useState, type FormEvent } from 'react'
import { Link, Navigate, useParams } from 'react-router'
import Board, { type BoardOption } from '../components/Board'
import Loader from '../components/Loader'
import { fetchPurchases, sendFeedback } from '../lib/api'
import type { ClientTwinState, Product } from '../lib/contract'
import { withAccents } from '../lib/french'
import { inciLabel } from '../lib/profile'
import { useProfile } from '../lib/profileStore'
import type { FeedbackEvent } from '../lib/purchases'

type Rating = '1' | '2' | '3' | '4' | '5'
type YesNo = 'oui' | 'non'

const ratingOptions: BoardOption<Rating>[] = (
  [
    ['1', 'Mauvais', 'Je ne le reprendrai pas.'],
    ['2', 'Décevant', 'J’en attendais plus.'],
    ['3', 'Correct', 'Ni bien ni mal.'],
    ['4', 'Bien', 'Il me convient.'],
    ['5', 'Parfait', 'Je le reprends sans hésiter.'],
  ] as const
).map(([value, label, detail]) => ({
  value,
  label,
  detail,
  drawing: <span className="titre w-10 text-4xl">{value}</span>,
}))

const irritationOptions: BoardOption<YesNo>[] = [
  { value: 'oui', label: 'Oui', detail: 'Rougeurs, picotements, démangeaisons.' },
  { value: 'non', label: 'Non', detail: 'Rien à signaler.' },
]

export default function Feedback() {
  const { productId } = useParams()
  const { clientId } = useProfile()
  if (!clientId) return <Navigate to="/profil" replace />
  return <FeedbackScreen clientId={clientId} productId={productId} />
}

function FeedbackScreen({ clientId, productId }: { clientId: string; productId?: string }) {
  const load = useCallback((signal: AbortSignal) => fetchPurchases(clientId, signal), [clientId])

  return (
    <>
      <title>Mon avis | AfroBeautyTwin</title>
      <Loader load={load} waiting="Nous cherchons votre achat…" failure="Votre achat n’a pas pu être chargé.">
        {({ purchases, twin }, reload) => {
          const purchase = purchases.find(({ product }) => product.id === productId)
          if (!purchase) return <Navigate to="/achats" replace />
          const { product, feedback } = purchase
          return feedback ? (
            <Thanks product={product} feedback={feedback} twin={twin} />
          ) : (
            <FeedbackForm clientId={clientId} product={product} onSent={reload} />
          )
        }}
      </Loader>
    </>
  )
}

type FormProps = { clientId: string; product: Product; onSent: () => void }

function FeedbackForm({ clientId, product, onSent }: FormProps) {
  const [rating, setRating] = useState<Rating | null>(null)
  const [irritation, setIrritation] = useState<YesNo | null>(null)
  const [comment, setComment] = useState('')
  const [submitted, setSubmitted] = useState(false)
  const [sending, setSending] = useState<'non' | 'en cours' | 'échec'>('non')
  const form = useRef<HTMLFormElement>(null)

  async function submit(event: FormEvent) {
    event.preventDefault()
    if (!rating || !irritation) {
      setSubmitted(true)
      requestAnimationFrame(() => form.current?.querySelector<HTMLElement>('[data-invalide] input')?.focus())
      return
    }
    setSending('en cours')
    try {
      await sendFeedback(clientId, {
        product_id: product.id,
        rating: Number(rating),
        irritation: irritation === 'oui',
        comment: comment.trim() || undefined,
      })
      onSent()
    } catch (error) {
      console.error(error)
      setSending('échec')
    }
  }

  return (
    <form ref={form} onSubmit={submit} noValidate className="max-w-[760px] py-8 lg:py-4">
      <h1 className="text-4xl sm:text-5xl">Comment s’est passé ce soin ?</h1>
      <p className="mt-4 text-lg">{withAccents(product.name)}</p>
      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] gap-9">
        <Board
          legend="Quelle note lui donnez-vous ?"
          options={ratingOptions}
          selected={rating ? [rating] : []}
          onToggle={setRating}
          error={submitted && !rating ? 'Choisissez une note de 1 à 5.' : undefined}
          columns="grid-cols-1 sm:grid-cols-5"
          rowOnMobile
        />
        <Board
          legend="Votre peau ou votre cuir chevelu a-t-il réagi ?"
          hint="Un produit qui irrite votre peau ne vous sera plus proposé."
          options={irritationOptions}
          selected={irritation ? [irritation] : []}
          onToggle={setIrritation}
          error={submitted && !irritation ? 'Répondez oui ou non pour envoyer votre avis.' : undefined}
          columns="grid-cols-2"
        />
        <div>
          <label htmlFor="commentaire" className="titre text-xl">
            Quelque chose à ajouter ?
          </label>
          <p id="commentaire-aide" className="mt-1 text-indigo-doux">
            Facultatif.
          </p>
          <textarea
            id="commentaire"
            className="champ mt-3 block w-full"
            rows={4}
            maxLength={500}
            value={comment}
            aria-describedby="commentaire-aide"
            onChange={(e) => setComment(e.target.value)}
          />
        </div>
      </div>
      <p className="erreur mt-8" role="alert">
        {sending === 'échec' && 'Votre avis n’a pas pu être envoyé. Réessayez dans un instant.'}
      </p>
      <div className="mt-10 flex flex-wrap items-center justify-between gap-4">
        <Link to="/achats" className="lien">
          Retour
        </Link>
        <button className="bouton" disabled={sending === 'en cours'}>
          Envoyer mon avis
        </button>
      </div>
    </form>
  )
}

type ThanksProps = { product: Product; feedback: FeedbackEvent; twin: ClientTwinState }

/** Confirmation : ce que le jumeau a retenu de l'avis, relu dans ses exclusions. */
function Thanks({ product, feedback, twin }: ThanksProps) {
  const title = useRef<HTMLHeadingElement>(null)
  const { rating, irritation } = feedback.payload
  const suspects = twin.exclusions.filter(
    ({ kind, source_event_id }) => kind === 'avoid_ingredient' && source_event_id === feedback.id,
  )

  useEffect(() => {
    window.scrollTo(0, 0)
    title.current?.focus({ preventScroll: true })
  }, [])

  return (
    <div className="max-w-[640px] py-10 lg:py-16">
      <h1 ref={title} tabIndex={-1} className="text-4xl outline-none sm:text-5xl">
        Merci, votre jumeau s’en souviendra.
      </h1>
      <p className="mt-6 text-lg">
        <span className="font-bold">{withAccents(product.name)}</span> : {rating} sur 5.{' '}
        {irritation
          ? 'Ce produit a irrité votre peau : il ne vous sera plus proposé.'
          : 'Pas d’irritation : ce produit peut encore vous être proposé.'}
      </p>
      {suspects.length > 0 && (
        <>
          <p className="mt-5 text-lg">
            Votre jumeau évite aussi ses ingrédients, sauf ceux d’un soin que vous avez bien noté :
          </p>
          <ul className="mt-3 grid list-disc gap-1 pl-5 text-lg marker:text-bissap">
            {suspects.map(({ value }) => (
              <li key={value}>{inciLabel(value)}</li>
            ))}
          </ul>
        </>
      )}
      {irritation && product.ingredients === null && (
        <p className="mt-5 text-lg">
          Sa liste d’ingrédients est inconnue : votre jumeau ne peut pas dire lequel est en cause.
        </p>
      )}
      {irritation && (
        <p className="mt-6 rounded-lg bg-karite px-4 py-3">
          Si la réaction continue, montrez-la à un professionnel de santé.
        </p>
      )}
      <div className="mt-9 flex flex-wrap items-center gap-x-7 gap-y-3">
        <Link to="/soins" className="bouton max-sm:w-full">
          {irritation ? 'Voir mes nouveaux soins' : 'Voir mes soins'}
        </Link>
        <Link to="/jumeau" className="lien">
          Voir l’histoire de mon jumeau
        </Link>
      </div>
    </div>
  )
}
