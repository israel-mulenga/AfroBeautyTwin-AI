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

function Cards({ cards, onPreview }: { cards: TwinCard[]; onPreview: (hair: HairType | null) => void }) {
  const { clientId: current } = useProfile()
  const navigate = useNavigate()
  const from: string | undefined = useLocation().state?.from

  function open({ clientId, name, profile }: TwinCard) {
    openTwin(clientId, name, profile)
    navigate(from ?? '/jumeau')
  }

  return (
    <div className="max-w-[640px] py-10 lg:py-12">
      <h1 className="text-4xl sm:text-5xl">Qui êtes-vous ?</h1>
      <p className="mt-4 text-lg">Votre jumeau a gardé vos réponses, vos achats et vos avis.</p>
      <ul className="cascade mt-8 border-b border-trait">
        {cards.map((card) => {
          const { hairType, porosity } = card.profile
          return (
            <li key={card.clientId} className="border-t border-trait">
              <button
                type="button"
                className="personne"
                onClick={() => open(card)}
                onPointerEnter={() => onPreview(hairType)}
                onFocus={() => onPreview(hairType)}
              >
                {hairType && <StrandSample type={hairType} className="h-16 w-auto shrink-0" />}
                <span className="min-w-0">
                  <span className="titre block text-2xl break-words">{card.name}</span>
                  <span className="text-indigo-doux">
                    Cheveux {hairType}, porosité {porosity}
                    {card.clientId === current && ', ouvert dans cet onglet'}
                  </span>
                </span>
              </button>
            </li>
          )
        })}
      </ul>
      <p className="mt-8">
        Votre prénom n’est pas là ?{' '}
        <Link to="/inscription" className="lien">
          Créer mon jumeau
        </Link>
      </p>
      <p className="mt-2">
        Vous tenez le salon ?{' '}
        <Link to="/salon" className="lien">
          Ouvrir l’espace salon
        </Link>
      </p>
    </div>
  )
}
