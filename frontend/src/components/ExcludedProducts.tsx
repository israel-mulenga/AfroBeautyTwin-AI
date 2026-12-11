import type { ExcludedProduct } from '../lib/api'
import { withAccents } from '../lib/french'

/** Du plus personnel au plus général. */
const MOTIVES: [ExcludedProduct['motive'], string][] = [
  ['avis', 'Irritation signalée dans vos avis'],
  ['évité', 'Contient ce que vous évitez'],
  ['suspect', 'Contient un ingrédient suspect depuis vos avis'],
  ['rupture', 'En rupture de stock'],
  ['inconnu', 'Motif non précisé par le moteur'],
]

/** Au-delà, la liste est repliée pour ne pas noyer les autres motifs. */
const SHOWN = 3

/** Produits écartés, regroupés par motif. */
export default function ExcludedProducts({ excluded }: { excluded: ExcludedProduct[] }) {
  return (
    <section className="mt-12">
      <h2 className="text-2xl">
        {excluded.length > 1 ? `${excluded.length} produits écartés` : 'Un produit écarté'} pour vous
      </h2>
      <div className="mt-4 border-b border-trait">
        {MOTIVES.map(([motive, title]) => {
          const items = excluded.filter((item) => item.motive === motive)
          if (items.length === 0) return null
          return (
            <details key={motive} className="group border-t border-trait" open={items.length <= SHOWN}>
              <summary className="flex min-h-14 cursor-pointer items-center justify-between gap-6">
                <span className="font-bold">{title}</span>
                <span className="lien shrink-0 group-open:hidden">
                  {items.length > 1 ? `Voir les ${items.length}` : 'Voir'}
                </span>
                <span className="lien hidden shrink-0 group-open:inline-flex">Masquer</span>
              </summary>
              <ul className="grid gap-x-8 gap-y-1.5 pb-5 sm:grid-cols-2">
                {items.map(({ product, detail }) => (
                  <li key={product.id}>
                    {withAccents(product.name)}
                    {detail && <span className="text-indigo-doux">, {detail}</span>}
                  </li>
                ))}
              </ul>
            </details>
          )
        })}
      </div>
    </section>
  )
}
