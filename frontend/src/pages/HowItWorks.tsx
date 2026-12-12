import Loader from '../components/Loader'
import ProductPhoto from '../components/ProductPhoto'
import { fetchExample } from '../lib/api'
import type { Weights } from '../lib/contract'
import { formatReason, withAccents } from '../lib/french'
import { ingredientLabel } from '../lib/ingredients'

type ExampleData = Awaited<ReturnType<typeof fetchExample>>

const REFUSALS = {
  rupture: () => 'En rupture de stock.',
  avis: () => 'Il a irrité sa peau.',
  évité: (detail: string | null) => `Il contient ce que ce jumeau évite : ${detail}.`,
  suspect: (detail: string | null) => `Il contient un ingrédient suspect depuis ses avis : ${detail}.`,
}

/** Un produit de chaque sorte, choisi dans la réponse du moteur : proposé, écarté, à vérifier. */
function answers({ products, selection: { best, excluded } }: ExampleData) {
  const proposed = best.find(({ product }) => product.ingredients !== null)
  const unknown = best.find(({ product }) => product.ingredients === null)
  // Un ingrédient évité parle mieux qu'une rupture de stock
  const refused = excluded.find(({ motive }) => motive === 'évité') ?? excluded[0]
  const refusedProduct = products.find(({ id }) => id === refused?.id)

  return [
    proposed && {
      verdict: 'Proposé',
      color: 'text-aloe',
      product: proposed.product,
      reasons: proposed.recommendation.reasons.map((text) => `${formatReason(text)}.`),
    },
    refusedProduct && {
      verdict: 'Écarté',
      color: 'text-bissap',
      product: refusedProduct,
      reasons: [REFUSALS[refused.motive](refused.detail)],
    },
    unknown && {
      verdict: 'À vérifier',
      color: 'text-indigo',
      product: unknown.product,
      reasons: ['Sa liste d’ingrédients est inconnue.', 'Le jumeau le dit, il ne suppose pas que tout va bien.'],
    },
  ].filter((answer) => answer !== undefined)
}

const criteria = ({ w1, w2, w3 }: Weights) => [
  {
    name: 'Accord avec votre profil',
    weight: w1,
    text: 'Votre type de cheveux, leur porosité, votre peau et vos envies.',
  },
  {
    name: 'Vos préférences',
    weight: w3,
    text: 'Votre budget et, si vous le demandez, les fabricants africains.',
  },
  {
    name: 'Preuves',
    weight: w2,
    text: 'Le niveau de preuve du produit, de 0 à 3. Inconnu, il ne rapporte aucun point.',
  },
]

export default function HowItWorks() {
  return (
    <main className="px-5 pt-12 pb-12 sm:px-8 lg:px-14 lg:pt-20 lg:pb-16">
      <title>Comment ça marche | AfroBeautyTwin</title>
      <h1 className="arrivee text-[2.75rem] sm:text-6xl">Il choisit, et il dit pourquoi.</h1>
      <Loader load={fetchExample} waiting="Un jumeau compare les soins…" failure="L’exemple n’a pas pu être chargé.">
        {(example) => <Example {...example} />}
      </Loader>
    </main>
  )
}

function Example(example: ExampleData) {
  const { name, profile, selection } = example
  const traits = [
    `cheveux ${profile.hairType}`,
    profile.sensitiveSkin ? 'peau sensible' : 'peau peu sensible',
    ...profile.avoid.map((id) => `jamais de ${ingredientLabel(id).toLowerCase()}`),
  ]

  return (
    <>
      <p className="mt-6 max-w-[56ch] text-lg">
        Prenons {name}&nbsp;: {traits.join(', ')}. Voici ce que son jumeau lui répond.
      </p>
      <ul className="cascade mt-10 grid max-w-[1240px] gap-x-8 gap-y-8 md:grid-cols-3">
        {answers(example).map(({ verdict, color, product, reasons }) => (
          <li key={product.id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-5 md:block">
            <ProductPhoto category={product.category} className="w-full rounded-lg md:aspect-[4/3]" />
            <div>
              <p className={`titre text-3xl md:mt-5 ${color}`}>{verdict}</p>
              <h2 className="mt-2 font-sans text-base font-bold">{withAccents(product.name)}</h2>
              <p className="mt-1 max-w-[38ch]">{reasons.join(' ')}</p>
            </div>
          </li>
        ))}
      </ul>

      <section className="mt-20 grid gap-x-16 gap-y-8 lg:mt-28 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]">
        <div>
          <h2 className="text-4xl sm:text-5xl">Un score que vous pouvez ouvrir.</h2>
          <p className="mt-5 max-w-[44ch] text-lg">
            Un produit épuisé, ou qui contient ce que vous évitez, est écarté d’office. Les autres
            sont notés sur 100 avec trois critères.
          </p>
        </div>
        <dl className="max-w-[680px] border-b border-trait">
          {criteria(selection.weights).map(({ name, weight, text }) => (
            <div key={name} className="grid grid-cols-[minmax(0,1fr)_auto] gap-x-6 border-t border-trait py-5">
              <dt className="titre text-2xl">{name}</dt>
              <dd className="titre row-span-2 self-center text-4xl text-bissap">
                {Math.round(weight * 100)}&nbsp;%
              </dd>
              <dd className="mt-1">{text}</dd>
            </div>
          ))}
        </dl>
      </section>
    </>
  )
}
