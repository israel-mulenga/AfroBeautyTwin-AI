import creme from '../assets/produits/creme-karite.webp'
import gel from '../assets/produits/gel-tubes.webp'
import masque from '../assets/produits/masque-pot.webp'
import { WEIGHTS } from '../lib/api'

// Réponses réelles du moteur pour Aïcha, le profil de démonstration. Photos libres de Wikimedia Commons :
// leurs licences demandent de citer l'auteur, ici au survol (sources dans le README).
const VERDICTS = [
  {
    verdict: 'Proposé',
    color: 'text-aloe',
    photo: creme,
    alt: 'Pot ouvert de beurre de karité',
    credit: 'Photo : Adoscam, CC BY-SA 4.0, retouchée',
    name: 'Crème hydratante karité',
    reason: 'Adaptée aux cheveux 4B, sans parfum, niveau de preuve 2 sur 3.',
  },
  {
    verdict: 'Écarté',
    color: 'text-bissap',
    photo: gel,
    alt: 'Deux tubes noirs sans étiquette',
    credit: 'Photo : geehairimages, CC BY 2.0, retouchée',
    name: 'Gel définition boucles',
    reason: 'Il contient du parfum, justement ce qu’Aïcha évite.',
  },
  {
    verdict: 'À vérifier',
    color: 'text-indigo',
    photo: masque,
    alt: 'Petit pot ouvert, sans étiquette, tenu dans une main',
    credit: 'Photo : Shixart1985, CC BY 2.0, retouchée',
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
        <ul className="mt-10 grid max-w-[1240px] gap-x-8 gap-y-8 md:grid-cols-3">
          {VERDICTS.map(({ verdict, color, photo, alt, credit, name, reason }) => (
            <li
              key={verdict}
              className="grid grid-cols-[minmax(0,2fr)_minmax(0,3fr)] items-start gap-x-5 md:block"
            >
              <img
                src={photo}
                alt={alt}
                title={credit}
                width={960}
                height={720}
                className="aspect-square w-full rounded-lg object-cover md:aspect-[4/3]"
              />
              <div>
                <p className={`titre text-3xl md:mt-5 ${color}`}>{verdict}</p>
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
      </main>
    </>
  )
}
