import { useEffect, useState } from 'react'
import logo from '../assets/logo/logo-vertical.svg?raw'

const HOLD = 2300 // temps d'affichage du logo, en millisecondes

/**
 * Ouverture du site : les deux moitiés du logo se rejoignent, la goutte tombe, puis le rideau
 * blanc découvre l'accueil. Un clic ou une touche passe directement à la suite.
 */
export default function Splash({ onDone }: { onDone: () => void }) {
  const [leaving, setLeaving] = useState(false)

  useEffect(() => {
    const leave = () => setLeaving(true)
    const timer = setTimeout(leave, HOLD)
    window.addEventListener('keydown', leave)
    return () => {
      clearTimeout(timer)
      window.removeEventListener('keydown', leave)
    }
  }, [])

  useEffect(() => {
    // Sans animation, l'événement de fin n'arrive jamais
    if (leaving && window.matchMedia('(prefers-reduced-motion: reduce)').matches) onDone()
  }, [leaving, onDone])

  return (
    <div
      className="ouverture"
      data-sortie={leaving || undefined}
      aria-hidden="true"
      onClick={() => setLeaving(true)}
      onAnimationEnd={(event) => event.target === event.currentTarget && onDone()}
    >
      {/* Fichier du dépôt, intégré tel quel pour animer ses calques */}
      <div className="ouverture-logo" dangerouslySetInnerHTML={{ __html: logo }} />
    </div>
  )
}
