import { useState } from 'react'
import { Link, useOutletContext } from 'react-router'
import type { SalonView } from '../lib/api'
import { FEEDBACK_TABS, countFeedback, filterFeedback, type FeedbackTab } from '../lib/feedback'
import { formatMoment, withAccents } from '../lib/french'
import { plainText } from '../lib/profile'
import { plural } from '../lib/salon'

/** Tous les avis des clientes : la note, l'irritation signalée et ce qu'elles ont écrit. */
export default function SalonFeedback() {
  const { feedback } = useOutletContext<SalonView>()
  const [tab, setTab] = useState<FeedbackTab>('tous')
  const [search, setSearch] = useState('')
  const counts = countFeedback(feedback)
  const shown = filterFeedback(feedback, tab, search)
  const average = feedback.length > 0 ? feedback.reduce((sum, { rating }) => sum + rating, 0) / feedback.length : null

  return (
    <main className="max-w-[1000px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
      <title>Avis | AfroBeautyTwin</title>
      <h1 className="text-4xl sm:text-5xl">Avis des clientes</h1>
      <p className="mt-3 max-w-[60ch] text-lg">
        Ce que vos clientes disent des soins qu’elles ont achetés. Une irritation écarte le produit de leurs propositions.
      </p>
      {average !== null && (
        <p className="mt-4 font-bold">
          {plural(feedback.length, 'avis', 'avis')}, note moyenne {average.toFixed(1).replace('.', ',')} sur 5,{' '}
          {plural(counts.irritations, 'irritation signalée', 'irritations signalées')}.
        </p>
      )}

      <div role="tablist" aria-label="Type d’avis" className="mt-8 flex flex-wrap gap-x-7 gap-y-2 border-b border-trait">
        {FEEDBACK_TABS.map(({ id, label }) => (
          <button
            key={id}
            type="button"
            role="tab"
            aria-selected={tab === id}
            className={`-mb-px border-b-2 py-2 font-bold ${tab === id ? 'border-bissap text-bissap' : 'border-transparent text-indigo-doux hover:text-indigo'}`}
            onClick={() => setTab(id)}
          >
            {label} <span className="font-normal">({counts[id]})</span>
          </button>
        ))}
      </div>

      <div className="mt-6 max-sm:w-full">
        <label htmlFor="recherche-avis" className="font-bold">
          Chercher un produit, une cliente ou un mot
        </label>
        <input
          id="recherche-avis"
          type="search"
          className="champ mt-1.5 block w-full sm:w-80"
          value={search}
          onChange={(event) => setSearch(event.target.value)}
        />
      </div>

      <p className="mt-4 text-indigo-doux" aria-live="polite">
        {shown.length === 0
          ? feedback.length === 0
            ? 'Aucun avis pour l’instant : ils apparaîtront ici dès qu’une cliente aura noté un soin.'
            : plainText(search).length > 0
              ? 'Aucun avis ne correspond.'
              : 'Aucun avis dans cet onglet.'
          : plural(shown.length, 'avis', 'avis')}
      </p>

      <ul role="tabpanel" className="mt-2 border-b border-trait">
        {shown.map((item) => (
          <li key={item.feedback_id} className="border-t border-trait py-5">
            <div className="flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1">
              <p className="min-w-0 break-words">
                <Link to={`/salon/articles/${item.product_id}`} className="font-bold underline-offset-4 hover:underline">
                  {withAccents(item.product_name)}
                </Link>
                , {item.client_name}
              </p>
              <p className="shrink-0 font-bold">Note {item.rating} sur 5</p>
            </div>
            <p className="text-sm text-indigo-doux">{formatMoment(item.created_at)}</p>
            {item.irritation && <p className="mt-1 font-bold text-bissap">Irritation signalée</p>}
            {item.comment && <p className="mt-2 max-w-[70ch] break-words">« {item.comment} »</p>}
          </li>
        ))}
      </ul>

      <p className="mt-8">
        <Link to="/salon" className="lien">
          Retour au tableau de bord
        </Link>
      </p>
    </main>
  )
}
