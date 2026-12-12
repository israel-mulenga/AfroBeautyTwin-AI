import { useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router'
import GreetingPanel from '../components/GreetingPanel'
import Loader from '../components/Loader'
import Split from '../components/Split'
import StrandSample from '../components/StrandSample'
import { fetchTwinCards, type TwinCard } from '../lib/api'
import { openTwin, useProfile } from '../lib/profileStore'
import type { HairType } from '../lib/strands'

/** Les jumeaux enregistrés dans l'API. La photo prend la chevelure de celui qu'on survole. */
export default function FindTwin() {
  const { profile } = useProfile()
  const [hair, setHair] = useState<HairType | null>(profile.hairType)

  return (
    <>
      <title>Retrouver mon jumeau | AfroBeautyTwin</title>
      <Split label="Votre jumeau" panel={<GreetingPanel hair={hair}>Je n’ai rien oublié.</GreetingPanel>}>
        <Loader
          load={fetchTwinCards}
          waiting="Nous cherchons les jumeaux…"
          failure="Les jumeaux n’ont pas pu être chargés."
        >
          {(cards) => <Cards cards={cards} onPreview={setHair} />}
        </Loader>
      </Split>
    </>
  )
}

/** « Cheveux 4B, porosité haute, peau sensible » : ce qui distingue deux jumeaux d'un coup d'œil. */
function traits({ hairType, porosity, sensitiveSkin }: TwinCard['profile']) {
  return [
    hairType && `cheveux ${hairType}`,
    porosity && `porosité ${porosity}`,
    sensitiveSkin !== null && (sensitiveSkin ? 'peau sensible' : 'peau peu sensible'),
  ]
    .filter(Boolean)
    .join(', ')
}

function Cards({ cards, onPreview }: { cards: TwinCard[]; onPreview: (hair: HairType | null) => void }) {
  const { clientId: current } = useProfile()
  const navigate = useNavigate()
  const from: string | undefined = useLocation().state?.from
  const changing = cards.some(({ clientId }) => clientId === current)
  // Le jumeau ouvert en tête de liste, les autres dans l'ordre de l'API
  const sorted = [...cards].sort((a, b) => Number(b.clientId === current) - Number(a.clientId === current))

  function open({ clientId, name, profile }: TwinCard) {
    openTwin(clientId, name, profile)
    navigate(from ?? '/jumeau')
  }

  return (
    <div className="max-w-[640px] py-10 lg:flex lg:min-h-[calc(100svh-var(--nav)-5rem)] lg:flex-col lg:justify-center lg:py-12">
      <h1 className="text-4xl sm:text-5xl">{changing ? 'Changer de jumeau' : 'Qui êtes-vous ?'}</h1>
      <p className="mt-4 text-lg">
        {changing
          ? 'Chaque jumeau garde ses réponses, ses achats et ses avis. Choisissez celui à ouvrir.'
          : 'Votre jumeau a gardé vos réponses, vos achats et vos avis.'}
      </p>
      <ul className="cascade mt-8 border-b border-trait">
        {sorted.map((card) => {
          const { hairType } = card.profile
          const opened = card.clientId === current
          const description = traits(card.profile)
          return (
            <li key={card.clientId} className="border-t border-trait">
              <button
                type="button"
                className="personne group"
                onClick={() => open(card)}
                onPointerEnter={() => onPreview(hairType)}
                onFocus={() => onPreview(hairType)}
              >
                {hairType && <StrandSample type={hairType} className="h-16 w-auto shrink-0" />}
                <span className="min-w-0 flex-1">
                  <span className="flex flex-wrap items-center gap-x-3 gap-y-1">
                    <span className="titre text-2xl break-words">{card.name}</span>
                    {opened && (
                      <span className="rounded-full bg-bissap-pale px-2.5 py-0.5 text-sm font-bold text-bissap">
                        Ouvert<span className="sr-only"> dans cet onglet</span>
                      </span>
                    )}
                  </span>
                  {description && (
                    <span className="block text-indigo-doux first-letter:uppercase">{description}</span>
                  )}
                </span>
                {!opened && <Arrow />}
              </button>
            </li>
          )
        })}
        <li className="border-t border-trait">
          <Link to="/inscription" className="personne group">
            {/* Même place que l'échantillon de chevelure, pour que les noms restent alignés */}
            <span className="grid aspect-[80/112] h-16 shrink-0 place-items-center" aria-hidden="true">
              <svg viewBox="0 0 40 40" className="size-10 text-bissap">
                <circle cx="20" cy="20" r="18.5" fill="none" stroke="currentColor" strokeWidth="2" strokeDasharray="4 4" />
                <path d="M20 13v14M13 20h14" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
              </svg>
            </span>
            <span className="min-w-0 flex-1">
              <span className="titre block text-2xl text-bissap">Créer mon jumeau</span>
              <span className="block text-indigo-doux">Votre prénom n’est pas dans la liste ?</span>
            </span>
            <Arrow />
          </Link>
        </li>
      </ul>
    </div>
  )
}

/** Flèche de fin de ligne : elle avance quand on survole la ligne. */
function Arrow() {
  return (
    <svg
      viewBox="0 0 20 20"
      className="size-5 shrink-0 text-bissap transition-transform duration-200 group-hover:translate-x-1 group-focus-visible:translate-x-1"
      aria-hidden="true"
    >
      <path
        d="M4 10h11m-4.5-5 5 5-5 5"
        fill="none"
        stroke="currentColor"
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
    </svg>
  )
}
