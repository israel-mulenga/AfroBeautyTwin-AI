import { useState } from 'react'
import { Link, useLocation, useOutletContext, useSearchParams } from 'react-router'
import ArticleList from '../components/ArticleList'
import Footer from '../components/Footer'
import type { SalonView } from '../lib/api'
import { withAccents } from '../lib/french'
import { plainText } from '../lib/profile'
import { plural, stockLines } from '../lib/salon'

/** Laissé par la fiche d'article après l'enregistrement. */
export type SavedArticle = { id: string; added: boolean }

/** Tous les articles du salon, l'article tout juste enregistré en premier. */
export default function Articles() {
  const view = useOutletContext<SalonView>()
  const [params, setParams] = useSearchParams()
  const [search, setSearch] = useState('')
  const saved: SavedArticle | undefined = useLocation().state?.saved
  const onlyLow = params.has('manque')

  const lines = stockLines(view)
  const savedProduct = view.products.find(({ id }) => id === saved?.id)
  const shown = lines
    .filter(({ product, low }) => (low || !onlyLow) && plainText(withAccents(product.name)).includes(plainText(search)))
    .sort(
      (a, b) =>
        Number(b.product.id === saved?.id) - Number(a.product.id === saved?.id) ||
        withAccents(a.product.name).localeCompare(withAccents(b.product.name), 'fr'),
    )

  return (
    <>
      <main className="max-w-[1000px] px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pt-12">
        <title>Mes articles | AfroBeautyTwin</title>
        <h1 className="text-4xl sm:text-5xl">Mes articles</h1>
        {savedProduct && (
          <p role="status" className="mt-6 rounded-lg bg-karite px-4 py-3">
            <span className="font-bold">{withAccents(savedProduct.name)}</span>{' '}
            {saved?.added ? 'est en rayon.' : 'est à jour.'}{' '}
            {savedProduct.stock > 0
              ? 'Les jumeaux en tiennent compte dès maintenant.'
              : 'Il sera proposé dès qu’il y aura du stock.'}
          </p>
        )}
        <Link to="/salon/articles/nouveau" className="bouton mt-7 max-sm:w-full">
          Placer un article
        </Link>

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
      <Footer />
    </>
  )
}
