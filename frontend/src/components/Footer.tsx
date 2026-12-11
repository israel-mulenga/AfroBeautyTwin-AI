import { Link } from 'react-router'
import { SIMULATED } from '../lib/api'

export default function Footer() {
  return (
    <footer className="px-5 py-6 text-sm text-indigo-doux sm:px-8 lg:px-14">
      <p className="max-w-[70ch]">
        AfroBeautyTwin aide à choisir des produits cosmétiques. Il ne pose aucun diagnostic et ne
        propose aucun traitement. Le catalogue est fictif.
        {SIMULATED && ' Les comptes, les commandes et les avis sont simulés et restent sur cet appareil.'}
      </p>
      <nav aria-label="Pied de page" className="mt-1 flex flex-wrap gap-x-6">
        <Link to="/les-trois-jumeaux" className="lien">
          Les trois jumeaux
        </Link>
        <Link to="/salon" className="lien">
          Espace salon
        </Link>
      </nav>
      <p className="mt-1">Hackathon J2I 2026, Université Nouveaux Horizons.</p>
    </footer>
  )
}
