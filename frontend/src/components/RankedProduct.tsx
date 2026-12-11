import type { Product, Recommendation, Weights } from '../lib/contract'
import { formatReason, withAccents } from '../lib/french'
import { CURRENCY, formatPrice } from '../lib/profile'
import Evidence from './Evidence'
import OrderButton from './OrderButton'
import ProductPhoto from './ProductPhoto'

type Props = {
  rank: number
  product: Product
  recommendation: Recommendation
  /** Poids de chaque critère dans le score. */
  weights: Weights
  /** null = pas de limite. */
  budget: number | null
  clientId: string
}

const percent = (value: number) => `${Math.round(value * 100)} %`

export default function RankedProduct({ rank, product, recommendation, weights, budget, clientId }: Props) {
  const { stock } = product
  const { score, m, e, u, reasons, warnings, tied } = recommendation
  const criteria = [
    ['Accord avec votre profil', percent(m), weights.w1],
    // Le moteur compte 0 quand le niveau est inconnu : on ne le montre pas comme un mauvais résultat
    ['Preuves', product.evidence === null ? 'inconnu' : percent(e), weights.w2],
    ['Vos préférences', percent(u), weights.w3],
  ] as const

  const notices = warnings.map(formatReason)
  // Le budget est une préférence pour le moteur : il peut proposer un produit plus cher
  if (budget !== null && product.price > budget) {
    notices.push(`Ce produit dépasse votre budget de ${budget.toLocaleString('fr-FR')} ${CURRENCY}`)
  }

  return (
    <li className="grid grid-cols-[72px_minmax(0,1fr)] gap-x-5 border-t border-trait py-8 sm:grid-rows-[auto_1fr] sm:grid-cols-[132px_minmax(0,1fr)] sm:gap-x-8">
      <ProductPhoto category={product.category} className="w-full rounded-lg sm:row-span-2" />
      <div>
        <div className="flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
          <h2 className="text-2xl">
            <span className="mr-2 text-bissap">{rank}.</span>
            {withAccents(product.name)}
          </h2>
          <p className="text-xl font-bold whitespace-nowrap">
            {formatPrice(product.price)}
          </p>
        </div>
        <p className="mt-1 text-indigo-doux">
          {withAccents(product.category)}
          {product.african_maker && ', fabricant africain'}
        </p>
        {tied && <p className="mt-1 font-bold text-bissap">À égalité avec un autre soin</p>}
      </div>

      <div className="max-sm:col-span-2 max-sm:mt-5 sm:col-start-2">
        <ul className="grid list-disc gap-x-8 gap-y-1 pl-5 marker:text-bissap sm:mt-4 xl:grid-cols-2">
          {/* Le niveau de preuve a sa propre ligne, plus bas */}
          {reasons
            .filter((reason) => !reason.startsWith('niveau de preuve'))
            .map((reason) => (
              <li key={reason}>{formatReason(reason)}</li>
            ))}
        </ul>

        {notices.length > 0 && (
          <div className="mt-5 rounded-lg bg-karite px-4 py-3">
            <p className="font-bold">À savoir avant de choisir</p>
            <ul className="mt-1 grid gap-1">
              {notices.map((notice) => (
                <li key={notice}>{notice}.</li>
              ))}
            </ul>
          </div>
        )}

        <div className="mt-5 flex flex-wrap items-center justify-between gap-x-8 gap-y-4">
          <div className="flex flex-wrap items-center gap-x-8 gap-y-2 font-bold">
            <Evidence level={product.evidence} />
            <span>{stock > 5 || stock === 0 ? `${stock} en stock` : `Plus que ${stock} en stock`}</span>
          </div>
          <OrderButton clientId={clientId} productId={product.id} productName={withAccents(product.name)} />
        </div>

        <details className="mt-2">
          <summary className="lien cursor-pointer">Score {Math.round(score * 100)} sur 100, voir le calcul</summary>
          {tied && (
            <p className="mt-2 max-w-md">
              À égalité avec un autre soin. Pour les départager, nous regardons d’abord le niveau de preuve, puis le
              prix le plus bas.
            </p>
          )}
          <table className="mt-2 w-full max-w-md text-left">
            <thead className="text-sm text-indigo-doux">
              <tr>
                <th className="py-1 font-normal">Critère</th>
                <th className="py-1 text-right font-normal">Résultat</th>
                <th className="py-1 text-right font-normal">Poids</th>
              </tr>
            </thead>
            <tbody>
              {criteria.map(([name, result, weight]) => (
                <tr key={name} className="border-t border-trait">
                  <td className="py-2">{name}</td>
                  <td className="py-2 text-right font-bold">{result}</td>
                  <td className="py-2 text-right">{percent(weight)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </details>
      </div>
    </li>
  )
}
