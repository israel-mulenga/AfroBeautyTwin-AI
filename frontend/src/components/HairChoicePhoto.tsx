import { useState } from 'react'
import portrait3A from '../assets/portraits/3a.webp'
import portrait3B from '../assets/portraits/3b.webp'
import portrait3C from '../assets/portraits/3c.webp'
import portrait4A from '../assets/portraits/4a.webp'
import portrait4B from '../assets/portraits/4b.webp'
import portrait4C from '../assets/portraits/4c.webp'
import type { HairType } from '../lib/strands'
import StrandSample from './StrandSample'

/** Les portraits du panneau du jumeau, un par type de cheveux. */
const PHOTOS: Record<HairType, string> = {
  '3A': portrait3A,
  '3B': portrait3B,
  '3C': portrait3C,
  '4A': portrait4A,
  '4B': portrait4B,
  '4C': portrait4C,
}

/**
 * Case du choix des cheveux : la photo montre une chevelure de ce type, le petit dessin la forme de la boucle.
 * Une photo en pied (924 × 1710, presque deux fois plus haute que large) est resserrée sur la tête ; une photo
 * prise de près garde son cadrage, un peu plus bas pour que le visage apparaisse sous les cheveux.
 */
export default function HairChoicePhoto({ type }: { type: HairType }) {
  // Inconnu tant que la photo n'est pas chargée : elle reste cachée, pour ne pas sauter d'un cadrage à l'autre
  const [fullLength, setFullLength] = useState<boolean | null>(null)

  return (
    <span className="photo relative aspect-[4/5] w-full rounded-md">
      <img
        src={PHOTOS[type]}
        alt=""
        loading="lazy"
        onLoad={({ currentTarget: { naturalWidth, naturalHeight } }) => setFullLength(naturalHeight > 1.8 * naturalWidth)}
        // Le fondu s'ajoute au zoom de .photo au survol, sans le remplacer
        className={`transition-[opacity,transform] duration-500 ease-[cubic-bezier(0.2,0.8,0.2,1)] ${fullLength === null ? 'opacity-0' : ''} ${
          fullLength ? 'origin-[45%_4%] scale-[1.75] object-[45%_0%]' : 'object-[50%_30%]'
        }`}
      />
      <span className="absolute bottom-1.5 left-1.5 rounded-md bg-white/90 px-1 py-0.5 text-indigo" aria-hidden="true">
        <StrandSample type={type} className="h-7 w-auto" />
      </span>
    </span>
  )
}
