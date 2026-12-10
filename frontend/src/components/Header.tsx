import { Link, NavLink } from 'react-router'
import logo from '../assets/logo/logo-horizontal.svg'
import symbol from '../assets/logo/symbole.svg'
import { useProfile } from '../lib/profileStore'

export default function Header() {
  const { created } = useProfile()

  return (
    <header className="flex items-center justify-between gap-4 px-5 py-4 sm:px-8 lg:px-14 lg:py-7">
      <Link to="/" aria-label="AfroBeautyTwin, accueil">
        <picture>
          {/* Sur téléphone, le symbole seul laisse la place aux liens */}
          {created && <source media="(max-width: 639px)" srcSet={symbol} />}
          <img src={logo} alt="" className="h-11 w-auto lg:h-14" />
        </picture>
      </Link>
      {created && (
        <nav aria-label="Principale" className="flex gap-6">
          <NavLink to="/jumeau" className="lien">
            Mon jumeau
          </NavLink>
          <NavLink to="/soins" className="lien">
            Mes soins
          </NavLink>
        </nav>
      )}
    </header>
  )
}
