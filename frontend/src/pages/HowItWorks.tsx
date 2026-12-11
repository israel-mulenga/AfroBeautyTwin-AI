import creme from '../assets/produits/creme-karite.webp'
import gel from '../assets/produits/gel-tubes.webp'
import masque from '../assets/produits/masque-pot.webp'
import Loader from '../components/Loader'
import { fetchExample } from '../lib/api'
import type { Weights } from '../lib/contract'
import { formatReason, withAccents } from '../lib/french'
import { ingredientLabel } from '../lib/ingredients'

// Une photo par produit du catalogue. Photos libres de Wikimedia Commons : leurs licences demandent de
// citer l'auteur, ici au survol (sources dans le README).
const PHOTOS = [
  {
    id: 'p01',
    photo: creme,
    alt: 'Pot ouvert de beurre de karité',
    credit: 'Photo : Adoscam, CC BY-SA 4.0, retouchée',
  },
  {
    id: 'p02',
    photo: gel,
    alt: 'Deux tubes noirs sans étiquette',
    credit: 'Photo : geehairimages, CC BY 2.0, retouchée',
  },
  {
    id: 'p04',
    photo: masque,
    alt: 'Petit pot ouvert, sans étiquette, tenu dans une main',
    credit: 'Photo : Shixart1985, CC BY 2.0, retouchée',
  },
]

type ExampleData = Awaited<ReturnType<typeof fetchExample>>

/** Ce que le moteur répond pour ce produit, et pourquoi. */
function verdictOn(id: string, { products, selection: { best, excluded } }: ExampleData) {
  const refused = excluded.find((item) => item.id === id)
  if (refused) {
    const reasons = {
      rupture: 'En rupture de stock.',
      avis: 'Il a irrité votre peau.',
      évité: `Il contient ce que vous évitez : ${refused.detail}.`,
      suspect: `Il contient un ingrédient suspect depuis vos avis : ${refused.detail}.`,
    }
    return { verdict: 'Écarté', color: 'text-bissap', name: refused.name, reasons: [reasons[refused.motive]] }
  }
  const product = products.find((item) => item.id === id)
  if (product?.ingredients === null) {
    const reasons = ['Sa liste d’ingrédients est inconnue.', 'Le jumeau le dit, il ne suppose pas que tout va bien.']
    return { verdict: 'À vérifier', color: 'text-indigo', name: product.name, reasons }
  }
  const found = best.find((item) => item.product.id === id)
  if (!found) return null
  const reasons = found.recommendation.reasons.map((text) => `${formatReason(text)}.`)
  return { verdict: 'Proposé', color: 'text-aloe', name: found.product.name, reasons }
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
      <h1 className="text-[2.75rem] sm:text-6xl">Il choisit, et il dit pourquoi.</h1>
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
      <ul className="mt-10 grid max-w-[1240px] gap-x-8 gap-y-8 md:grid-cols-3">
        {PHOTOS.map(({ id, photo, alt, credit }) => {
          const answer = verdictOn(id, example)
          if (!answer) return null
          return (
            <li key={id} className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-5 md:block">
              <img
                src={photo}
                alt={alt}
                title={credit}
                width={960}
                height={720}
                className="aspect-square w-full rounded-lg object-cover md:aspect-[4/3]"
              />
              <div>
                <p className={`titre text-3xl md:mt-5 ${answer.color}`}>{answer.verdict}</p>
                <h2 className="mt-2 font-sans text-base font-bold">{withAccents(answer.name)}</h2>
                <p className="mt-1 max-w-[38ch]">{answer.reasons.join(' ')}</p>
              </div>
            </li>
          )
        })}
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
