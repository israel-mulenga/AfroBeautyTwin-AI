import { useEffect, useRef, useState } from 'react'
import { Link, NavLink, useLocation, useNavigate } from 'react-router'
import logo from '../assets/logo/logo-horizontal.svg'
import { salonLogOut } from '../lib/api'
import { closeTwin, useProfile } from '../lib/profileStore'
import { useSession } from '../lib/session'
import { NEW_ARTICLE, SALON_PAGES } from '../lib/salon'

type Page = { to: string; label: string }
type Menu = { pages: Page[]; action: Page }

const VISITOR: Menu = {
  pages: [
    { to: '/', label: 'Accueil' },
    { to: '/comment-ca-marche', label: 'Comment ça marche' },
    { to: '/les-trois-jumeaux', label: 'Les trois jumeaux' },
  ],
  action: { to: '/connexion', label: 'Retrouver mon jumeau' },
}

/** Un jumeau est ouvert dans cet onglet. */
const CLIENT: Menu = {
  pages: [
    { to: '/', label: 'Accueil' },
    { to: '/comment-ca-marche', label: 'Comment ça marche' },
    { to: '/soins', label: 'Mes soins' },
    { to: '/achats', label: 'Mes achats' },
    { to: '/et-si', label: 'Et si ?' },
  ],
  action: { to: '/jumeau', label: 'Mon jumeau' },
}

const SALON: Menu = {
  pages: [...SALON_PAGES, { to: '/', label: 'Retour à la boutique' }],
  action: NEW_ARTICLE,
}

/** Pages d'accueil de chaque espace : actives seulement à leur adresse exacte. */
const EXACT = ['/', '/salon']

export default function Navbar() {
  const { clientId } = useProfile()
  const [open, setOpen] = useState(false)
  const { pathname } = useLocation()
  const inSalon = pathname.startsWith('/salon') && pathname !== '/salon/connexion'
  const salonOpen = useSession()?.role === 'salon'
  const { pages, action } = inSalon ? SALON : clientId ? CLIENT : VISITOR
  const close = () => setOpen(false)
  const navigate = useNavigate()
  const leaving = useRef(false)
  // Seulement côté boutique : l'espace salon n'a pas de jumeau ouvert
  const canLeave = Boolean(clientId) && !inSalon
  // Ce menu est le plus long : il ne tient en ligne qu'à partir de 1360 px, les autres dès 1280 px
  const [wide, narrow] = canLeave ? ['min-[1360px]:flex', 'min-[1360px]:hidden'] : ['xl:flex', 'xl:hidden']

  function leave() {
    close()
    if (pathname === '/') return closeTwin()
    leaving.current = true
    navigate('/')
  }

  // Le jumeau se ferme une fois l'accueil affiché : plus tôt, ses pages renverraient vers « Retrouver mon jumeau »
  useEffect(() => {
    if (!leaving.current || pathname !== '/') return
    leaving.current = false
    closeTwin()
  }, [pathname])

  useEffect(() => {
    if (!open) return
    const onKey = (event: KeyboardEvent) => event.key === 'Escape' && setOpen(false)
    window.addEventListener('keydown', onKey)
    document.body.style.overflow = 'hidden'
    return () => {
      window.removeEventListener('keydown', onKey)
      document.body.style.overflow = ''
    }
  }, [open])

  return (
    <header className="sticky top-0 z-20 h-(--nav) border-b border-trait bg-white">
      <div className="flex h-full items-center justify-between gap-8 px-5 sm:px-8 lg:px-14">
        <Link to="/" aria-label="AfroBeautyTwin, accueil" onClick={close} className="shrink-0">
          <img src={logo} alt="" className="h-11 w-auto xl:h-13" />
        </Link>

        {/* Grand écran */}
        <nav aria-label="Principale" className={`hidden h-full items-center gap-7 whitespace-nowrap 2xl:gap-9 ${wide}`}>
          {pages.map(({ to, label }) => (
            <NavLink key={to} to={to} end={EXACT.includes(to)} className="nav-lien">
              {label}
            </NavLink>
          ))}
          {canLeave && (
            <button type="button" className="nav-lien cursor-pointer" onClick={leave}>
              Se déconnecter
            </button>
          )}
          {inSalon && salonOpen && (
            <button type="button" className="nav-lien cursor-pointer" onClick={salonLogOut}>
              Se déconnecter
            </button>
          )}
          <NavLink to={action.to} className="bouton min-h-11 px-5">
            {action.label}
          </NavLink>
        </nav>

        {/* Téléphone, tablette et petit ordinateur */}
        <button
          type="button"
          className={`lien ${narrow}`}
          aria-expanded={open}
          aria-controls="menu"
          onClick={() => setOpen(!open)}
        >
          {open ? 'Fermer' : 'Menu'}
        </button>
      </div>

      {open && (
        <nav
          id="menu"
          aria-label="Principale"
          className={`fixed inset-x-0 top-(--nav) bottom-0 flex flex-col overflow-y-auto bg-indigo px-5 pt-6 pb-8 text-white sm:px-8 lg:px-14 ${narrow}`}
        >
          {pages.map(({ to, label }) => (
            <NavLink key={to} to={to} end={EXACT.includes(to)} onClick={close} className="menu-lien titre">
              {label}
            </NavLink>
          ))}
          {canLeave && (
            <button type="button" className="menu-lien titre cursor-pointer text-left" onClick={leave}>
              Se déconnecter
            </button>
          )}
          {inSalon && salonOpen && (
            <button type="button" className="menu-lien titre cursor-pointer text-left" onClick={() => { close(); salonLogOut() }}>
              Se déconnecter
            </button>
          )}
          <NavLink to={action.to} onClick={close} className="bouton mt-8">
            {action.label}
          </NavLink>
        </nav>
      )}
    </header>
  )
}
