import { useState } from 'react'
import { useOutletContext, useSearchParams } from 'react-router'
import ArticleList from '../components/ArticleList'
import type { SalonView } from '../lib/api'
import { withAccents } from '../lib/french'
import { plainText } from '../lib/profile'
import { plural, stockLines } from '../lib/salon'

/** Tous les articles du salon, par ordre alphabétique. */
export default function Articles() {
  const view = useOutletContext<SalonView>()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const onlyLow = params.has('manque')

  const lines = stockLines(view)
  const shown = lines
    .filter(({ product, low }) => (low || !onlyLow) && plainText(withAccents(product.name)).includes(plainText(search)))
    .sort((a, b) => withAccents(a.product.name).localeCompare(withAccents(b.product.name), 'fr'))

  return (
    <main className="max-w-[1000px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
      <title>Mes articles | AfroBeautyTwin</title>
      <h1 className="text-4xl sm:text-5xl">Mes articles</h1>
      <div className="mt-9 flex flex-wrap items-end gap-x-8 gap-y-2">
        <div className="max-sm:w-full">
          <label htmlFor="recherche" className="font-bold">
            Chercher un article
          </label>
          <input
            id="recherche"
            type="search"
            className="champ mt-1.5 block w-full sm:w-72"
            value={search}
            onChange={(event) => setSearch(event.target.value)}
          />
        </div>
        <label className="coche">
          <input
            type="checkbox"
            checked={onlyLow}
            onChange={() => setParams(onlyLow ? {} : { manque: '' }, { replace: true })}
          />
          <span>Stock bas seulement</span>
        </label>
      </div>
      <p className="mt-4 text-indigo-doux" aria-live="polite">
        {shown.length === 0 ? 'Aucun article ne correspond.' : plural(shown.length, 'article')}
      </p>
      <ArticleList lines={shown} />
    </main>
  )
}
