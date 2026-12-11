import { useEffect, useState } from 'react'
import { Link, NavLink } from 'react-router'
import logo from '../assets/logo/logo-horizontal.svg'
import { useProfile } from '../lib/profileStore'

const PAGES = [
  { to: '/', label: 'Accueil' },
  { to: '/comment-ca-marche', label: 'Comment ça marche' },
  { to: '/les-trois-jumeaux', label: 'Les trois jumeaux' },
]

/** Visibles une fois le jumeau créé. */
const OWN_PAGES = [
  { to: '/soins', label: 'Mes soins' },
  { to: '/achats', label: 'Mes achats' },
]

export default function Navbar() {
  const { created } = useProfile()
  const [open, setOpen] = useState(false)
  const pages = created ? [...PAGES, ...OWN_PAGES] : PAGES
  const twin = created
    ? { to: '/jumeau', label: 'Mon jumeau' }
    : { to: '/profil', label: 'Créer mon jumeau' }
  const close = () => setOpen(false)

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
            <NavLink key={to} to={to} end={to === '/'} className="nav-lien">
              {label}
            </NavLink>
          ))}
          <NavLink to={twin.to} className="bouton min-h-11 px-5">
            {twin.label}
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
            <NavLink key={to} to={to} end={to === '/'} onClick={close} className="menu-lien titre">
              {label}
            </NavLink>
          ))}
          <NavLink to={twin.to} onClick={close} className="bouton mt-8">
            {twin.label}
          </NavLink>
        </nav>
      )}
    </header>
  )
}
