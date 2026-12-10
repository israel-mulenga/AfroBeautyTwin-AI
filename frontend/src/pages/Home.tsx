import { useState } from 'react'
import { Link } from 'react-router'
import symbolWhite from '../assets/logo/symbole-blanc.svg'
import CombEdge from '../components/CombEdge'
import Header from '../components/Header'
import ProductFigure from '../components/ProductFigure'
import Splash from '../components/Splash'
import StrandSample from '../components/StrandSample'
import TwinPortrait from '../components/TwinPortrait'
import { updateProfile, useProfile } from '../lib/profileStore'
import { HAIR_DETAILS, HAIR_TYPES } from '../lib/strands'

// L'ouverture ne se joue qu'en arrivant sur l'accueil, pas en y revenant depuis une autre page
let splashPending = window.location.pathname === '/'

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

const TWINS = [
  {
    name: 'Le vôtre',
    text: 'Vos cheveux, votre peau, vos envies. Vous changez une réponse, il change avec vous.',
  },
  {
    name: 'Celui du produit',
    text: 'Ingrédients, prix, niveau de preuve. Ce qui manque reste visible.',
  },
  {
    name: 'Celui de la boutique',
    text: 'Les stocks du moment. Un produit épuisé n’est pas proposé.',
  },
]

export default function Home() {
  const { profile, created } = useProfile()
  const [splash, setSplash] = useState(splashPending)
  const hair = profile.hairType

  function endSplash() {
    splashPending = false
    setSplash(false)
  }

  const start = (
    <Link to={created ? '/soins' : '/profil'} className="bouton max-sm:w-full">
      {created ? 'Voir mes soins' : 'Créer mon jumeau'}
    </Link>
  )

  return (
    <>
      {splash && <Splash onDone={endSplash} />}

      {/* Même découpe que le questionnaire : le jumeau ne bouge pas quand on commence */}
      <div className="relative lg:grid lg:min-h-svh lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)]">
        <div className="flex flex-col">
          <Header />
          <main className="flex flex-1 flex-col justify-center px-5 pt-6 pb-12 sm:px-8 lg:px-14 lg:pt-2">
            <h1 className="max-w-[11ch] text-[clamp(2.75rem,min(6.2vw,9.6svh),5.75rem)] leading-[1.02]">
              Vos cheveux ont leur mot à dire.
            </h1>
            <p className="mt-6 max-w-[50ch] text-lg">
              Votre jumeau numérique retient comment sont vos cheveux et votre peau, compare les soins
              pour vous et dit clairement ce qu’il ne sait pas.
            </p>

            {!created && (
              <fieldset className="mt-8 max-w-[620px]">
                <legend className="font-bold">Touchez la mèche qui ressemble à la vôtre</legend>
                <div className="planche mt-3 grid-cols-6">
                  {HAIR_TYPES.map((type) => (
                    <label key={type} className="case gap-1.5 px-1 py-3" title={HAIR_DETAILS[type]}>
                      <input
                        type="radio"
                        name="meche"
                        className="sr-only"
                        aria-label={`${type}, ${HAIR_DETAILS[type].toLowerCase()}`}
                        checked={hair === type}
                        onChange={() => updateProfile({ hairType: type })}
                      />
                      <StrandSample type={type} className="h-14 w-auto sm:h-16" />
                      <span className="font-bold">{type}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="mt-8 flex flex-wrap items-center gap-x-7 gap-y-3">
              {start}
              {!created && <p className="text-indigo-doux">Environ deux minutes, sans photo.</p>}
            </div>
          </main>
        </div>

        <div className="relative flex justify-between bg-indigo text-white lg:flex-col">
          <p
            className="titre min-w-0 flex-1 pt-8 pl-5 text-2xl sm:pl-8 lg:min-h-[5.5rem] lg:flex-none lg:px-10 lg:pt-10 xl:px-14"
            aria-live="polite"
          >
            {hair
              ? `${hair}, ${HAIR_DETAILS[hair].toLowerCase()}. ${created ? 'C’est bien vous.' : 'Je prends forme.'}`
              : 'Montrez-moi une mèche, je la porterai.'}
          </p>
          <TwinPortrait
            hair={hair ?? [...HAIR_TYPES]}
            className="mt-5 h-80 w-auto shrink-0 max-lg:mr-3 sm:h-[26rem] sm:max-lg:mr-16 lg:mx-auto lg:mt-auto lg:h-[min(76svh,800px)]"
          />
          <CombEdge className="absolute top-[calc(100%-1px)] left-0 w-full text-indigo" />
        </div>
      </div>

      {/* Exemple concret */}
      <section className="px-5 pt-[calc(36vw+3.5rem)] pb-16 sm:px-8 lg:px-14 lg:pt-24 lg:pb-24">
        <div className="lg:min-h-36 lg:w-[54%]">
          <h2 className="text-4xl sm:text-5xl">Il choisit, et il dit pourquoi.</h2>
          <p className="mt-5 max-w-[50ch] text-lg">
            Prenons Aïcha&nbsp;: cheveux 4B, peau sensible, jamais de parfum. Voici ce que son jumeau
            lui répond.
          </p>
        </div>
        <ul className="mt-12 grid max-w-[1240px] gap-y-10 md:grid-cols-3 lg:mt-16">
          {VERDICTS.map(({ verdict, color, category, name, reason }) => (
            <li
              key={verdict}
              className="grid grid-cols-[88px_minmax(0,1fr)] gap-x-5 border-trait md:block md:border-l md:px-8 md:first:border-l-0 md:first:pl-0"
            >
              <ProductFigure category={category} className="w-full md:-ml-5 md:w-36" />
              <div>
                <p className={`titre text-3xl md:mt-6 ${color}`}>{verdict}</p>
                <h3 className="mt-2 font-bold">{name}</h3>
                <p className="mt-1 max-w-[34ch]">{reason}</p>
              </div>
            </li>
          ))}
        </ul>
      </section>

      {/* Les trois jumeaux du projet */}
      <section className="overflow-hidden bg-bissap text-white">
        <div className="grid gap-x-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:px-14">
          <img
            src={symbolWhite}
            alt=""
            className="mx-auto -mb-12 w-60 self-end pt-12 max-lg:order-2 lg:-mb-20 lg:w-full lg:max-w-[430px] lg:pt-20"
          />
          <div className="pt-16 lg:py-24">
            <h2 className="max-w-[16ch] text-4xl sm:text-5xl">Trois jumeaux se mettent d’accord.</h2>
            <dl className="mt-10 max-w-[620px]">
              {TWINS.map(({ name, text }) => (
                <div key={name} className="border-t border-white/35 py-5 sm:grid sm:grid-cols-[13rem_1fr] sm:gap-6">
                  <dt className="titre text-2xl">{name}</dt>
                  <dd className="mt-1 text-lg sm:mt-0">{text}</dd>
                </div>
              ))}
            </dl>
          </div>
        </div>
      </section>

      <section className="flex flex-wrap items-end justify-between gap-x-16 gap-y-8 px-5 py-16 sm:px-8 lg:px-14 lg:py-24">
        <div>
          <h2 className="text-4xl sm:text-5xl">
            {created ? 'Votre jumeau vous attend.' : 'À vous de faire connaissance.'}
          </h2>
          <p className="mt-5 max-w-[50ch] text-lg">
            {created
              ? 'Il garde vos réponses sur cet appareil. Vous pouvez les changer quand vous voulez.'
              : 'Quatre étapes suffisent. Vous pourrez tout modifier ou tout effacer ensuite.'}
          </p>
        </div>
        {start}
      </section>

      <footer className="border-t border-trait px-5 py-8 text-sm text-indigo-doux sm:px-8 lg:px-14">
        <p className="max-w-[70ch]">
          AfroBeautyTwin aide à choisir des produits cosmétiques. Il ne pose aucun diagnostic et ne
          propose aucun traitement. Le catalogue et les profils d’exemple sont fictifs.
        </p>
        <p className="mt-2">Projet présenté au Hackathon J2I 2026, Université Nouveaux Horizons.</p>
      </footer>
    </>
  )
}
