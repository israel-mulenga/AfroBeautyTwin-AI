import { Link } from 'react-router'
import logo from '../assets/logo/logo-horizontal-blanc.svg'
import { SIMULATED } from '../lib/api'

const LINKS = [
  ['/les-trois-jumeaux', 'Les trois jumeaux'],
  ['/salon', 'Espace salon'],
]

export default function Footer() {
  return (
    <footer className="bg-indigo px-5 pt-3 pb-4 text-white sm:px-8 lg:px-14">
      <div className="flex flex-wrap items-center justify-between gap-x-10 gap-y-2 border-b border-white/25 pb-2">
        <Link to="/" aria-label="AfroBeautyTwin, accueil">
          <img src={logo} alt="" className="h-11 w-auto" />
        </Link>
        <nav aria-label="Pied de page" className="flex flex-wrap gap-x-7">
          {LINKS.map(([to, label]) => (
            <Link key={to} to={to} className="pied-lien">
              {label}
            </Link>
          ))}
        </nav>
      </div>
      <div className="mx-auto max-w-[110ch] pt-3 text-center text-sm text-balance text-indigo-clair">
        <p>
          AfroBeautyTwin aide à choisir des produits cosmétiques. Il ne pose aucun diagnostic et ne
          propose aucun traitement. Le catalogue est fictif.
          {SIMULATED && ' Les comptes, les commandes et les avis sont simulés et restent sur cet appareil.'}
        </p>
        <p className="mt-1">Hackathon J2I 2026, Université Nouveaux Horizons.</p>
      </div>
    </footer>
  )
}
