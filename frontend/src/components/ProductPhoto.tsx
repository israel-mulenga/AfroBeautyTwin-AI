import { photoOf } from '../lib/photos'

/**
 * Photo du genre de produit, à côté de son nom. L'API ne garde pas de photo par produit : celle-ci montre
 * un produit semblable, elle est donc muette pour les lecteurs d'écran. La taille et les coins se donnent au
 * cadre, la photo le remplit et avance un peu au survol.
 */
export default function ProductPhoto({ category, className }: { category: string; className?: string }) {
  const { src, credit } = photoOf(category)
  return (
    <span className={`photo aspect-square ${className ?? ''}`}>
      <img src={src} alt="" title={`Photo d’illustration : ${credit}`} loading="lazy" />
    </span>
  )
}
