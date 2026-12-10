import { useEffect } from 'react'
import { Outlet, useLocation } from 'react-router'
import Navbar from './Navbar'

/** Cadre commun à toutes les pages : la barre de navigation, puis la page ouverte. */
export default function Site() {
  const { pathname } = useLocation()

  useEffect(() => {
    // Accolades nécessaires : scrollTo renvoie une promesse dans les navigateurs récents
    window.scrollTo(0, 0)
  }, [pathname])

  return (
    <>
      <Navbar />
      <Outlet />
    </>
  )
}
