import Footer from '../components/Footer'
import ProductFigure from '../components/ProductFigure'
import StartLink from '../components/StartLink'
import { WEIGHTS } from '../lib/api'

// Réponses réelles du moteur pour Aïcha, le profil de démonstration
const VERDICTS = [
  {
    verdict: 'Proposé',
    color: 'text-aloe',
    category: 'soin cheveux',
    name: 'Crème hydratante karité',
    reason: 'Adaptée aux cheveux 4B, sans parfum, niveau de preuve 2 sur 3.',
  },
  {
    verdict: 'Écarté',
    color: 'text-bissap',
    category: 'coiffant',
    name: 'Gel définition boucles',
    reason: 'Il contient du parfum, justement ce qu’Aïcha évite.',
  },
  {
    verdict: 'À vérifier',
    color: 'text-indigo',
    category: 'masque',
    name: 'Masque protéiné',
    reason: 'Sa liste d’ingrédients est inconnue. Le jumeau le dit, il ne suppose pas que tout va bien.',
  },
]

const CRITERIA = [
  {
    name: 'Accord avec votre profil',
    weight: WEIGHTS.w1,
    text: 'Votre type de cheveux, leur porosité, votre peau et vos envies.',
  },
  {
    name: 'Vos préférences',
    weight: WEIGHTS.w3,
    text: 'Votre budget et, si vous le demandez, les fabricants africains.',
  },
  {
    name: 'Preuves',
    weight: WEIGHTS.w2,
    text: 'Le niveau de preuve du produit, de 0 à 3. Inconnu, il ne rapporte aucun point.',
  },
]

export default function HowItWorks() {
  return (
    <>
      <title>Comment ça marche | AfroBeautyTwin</title>
      <main className="px-5 pt-12 pb-12 sm:px-8 lg:px-14 lg:pt-20 lg:pb-16">
        <h1 className="text-[2.75rem] sm:text-6xl">Il choisit, et il dit pourquoi.</h1>
        <p className="mt-6 max-w-[56ch] text-lg">
          Prenons Aïcha&nbsp;: cheveux 4B, peau sensible, jamais de parfum. Voici ce que son jumeau lui
          répond.
        </p>
        <ul className="mt-12 grid max-w-[1240px] gap-y-10 md:grid-cols-3">
          {VERDICTS.map(({ verdict, color, category, name, reason }) => (
            <li
              key={verdict}
              className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-5 border-trait md:block md:border-l md:px-8 md:first:border-l-0 md:first:pl-0"
            >
              <ProductFigure category={category} className="w-full md:-ml-5 md:w-36" />
              <div>
                <p className={`titre text-3xl md:mt-6 ${color}`}>{verdict}</p>
                <h2 className="mt-2 font-sans text-base font-bold">{name}</h2>
                <p className="mt-1 max-w-[34ch]">{reason}</p>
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
            {CRITERIA.map(({ name, weight, text }) => (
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

        <StartLink className="mt-14 max-sm:w-full" />
      </main>
      <div className="border-t border-trait">
        <Footer />
      </div>
    </>
  )
}
