import { useEffect, useState } from 'react'
import { Link, NavLink, useNavigate } from 'react-router'
import logo from '../assets/logo/logo-horizontal.svg'
import { closeSession, useProfile } from '../lib/profileStore'

type Page = { to: string; label: string }
type Menu = { pages: Page[]; action: Page }

const PUBLIC: Menu = {
  pages: [
    { to: '/', label: 'Accueil' },
    { to: '/comment-ca-marche', label: 'Comment ça marche' },
    { to: '/les-trois-jumeaux', label: 'Les trois jumeaux' },
    { to: '/connexion', label: 'Se connecter' },
  ],
  action: { to: '/inscription', label: 'Créer mon jumeau' },
}

/** Connexion faite, jumeau pas encore créé. */
const NEWCOMER: Menu = {
  pages: PUBLIC.pages.slice(0, 3),
  action: { to: '/profil', label: 'Créer mon jumeau' },
}

const CLIENT: Menu = {
  pages: [
    { to: '/', label: 'Accueil' },
    { to: '/comment-ca-marche', label: 'Comment ça marche' },
    { to: '/soins', label: 'Mes soins' },
    { to: '/achats', label: 'Mes achats' },
  ],
  action: { to: '/jumeau', label: 'Mon jumeau' },
}

const SALON: Menu = {
  pages: [
    { to: '/salon', label: 'Tableau de bord' },
    { to: '/salon/articles', label: 'Mes articles' },
  ],
  action: { to: '/salon/articles/nouveau', label: 'Placer un article' },
}

/** Pages d'accueil de chaque espace : actives seulement à leur adresse exacte. */
const EXACT = ['/', '/salon']

export default function Navbar() {
  const { session, created } = useProfile()
  const navigate = useNavigate()
  const [open, setOpen] = useState(false)
  const { pages, action } = session?.role === 'salon' ? SALON : created ? CLIENT : session ? NEWCOMER : PUBLIC
  const close = () => setOpen(false)

  function logOut() {
    close()
    navigate('/')
    closeSession()
  }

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
        <Link to="/" aria-label="AfroBeautyTwin, accueil" onClick={close}>
          <img src={logo} alt="" className="h-11 w-auto xl:h-13" />
        </Link>

        {/* Grand écran */}
        <nav aria-label="Principale" className="hidden h-full items-center gap-9 whitespace-nowrap xl:flex">
          {pages.map(({ to, label }) => (
            <NavLink key={to} to={to} end={EXACT.includes(to)} className="nav-lien">
              {label}
            </NavLink>
          ))}
          {session && (
            <button type="button" className="nav-lien" onClick={logOut}>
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
          className="lien xl:hidden"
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
          className="fixed inset-x-0 top-(--nav) bottom-0 flex flex-col overflow-y-auto bg-indigo px-5 pt-6 pb-8 text-white sm:px-8 lg:px-14 xl:hidden"
        >
          {pages.map(({ to, label }) => (
            <NavLink key={to} to={to} end={EXACT.includes(to)} onClick={close} className="menu-lien titre">
              {label}
            </NavLink>
          ))}
          {session && (
            <button type="button" className="menu-lien titre text-left" onClick={logOut}>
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
