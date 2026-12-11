import { photoOf } from '../lib/photos'

/**
 * Photo du genre de produit, à côté de son nom. L'API ne garde pas de photo par produit : celle-ci montre
 * un produit semblable, elle est donc muette pour les lecteurs d'écran.
 */
export default function ProductPhoto({ category, className }: { category: string; className?: string }) {
  const { src, credit } = photoOf(category)
  return (
    <img
      src={src}
      alt=""
      title={`Photo d’illustration : ${credit}`}
      loading="lazy"
      className={`aspect-square object-cover ${className ?? ''}`}
    />
  )
}
