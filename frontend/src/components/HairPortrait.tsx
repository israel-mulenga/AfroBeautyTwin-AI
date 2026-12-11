import { useState } from 'react'
import portrait3A from '../assets/portraits/3a.webp'
import portrait3B from '../assets/portraits/3b.webp'
import portrait3C from '../assets/portraits/3c.webp'
import portrait4A from '../assets/portraits/4a.webp'
import portrait4B from '../assets/portraits/4b.webp'
import portrait4C from '../assets/portraits/4c.webp'
import { HAIR_TYPES, type HairType } from '../lib/strands'
import CombEdge from './CombEdge'

// Même personne, même cadrage : seule la coiffure change d'une image à l'autre
const PORTRAITS: Record<HairType, { src: string; hairstyle: string }> = {
  '3A': { src: portrait3A, hairstyle: 'grandes boucles souples jusqu’aux épaules' },
  '3B': { src: portrait3B, hairstyle: 'carré de boucles rebondies, avec une frange courte' },
  '3C': { src: portrait3C, hairstyle: 'cheveux bouclés naturels, séparés au milieu' },
  '4A': { src: portrait4A, hairstyle: 'coupe courte en petits ressorts' },
  '4B': { src: portrait4B, hairstyle: 'nattes couchées sur le devant et grand volume derrière' },
  '4C': { src: portrait4C, hairstyle: 'fines nattes en zigzag et grand volume afro jusqu’aux épaules' },
}

type Props = {
  /** Sans mèche choisie, le portrait porte la coiffure 4C. */
  hair: HairType | null
  /** Cadré sur le visage et sans dents de peigne, pour les bandeaux du téléphone. */
  compact?: boolean
  /** Couleur de ce qui se trouve derrière les dents du peigne. */
  behind?: 'text-white' | 'text-indigo'
  className?: string
}

/** Portrait découpé en dents de peigne, coiffé selon la mèche choisie. */
export default function HairPortrait({ hair, compact, behind = 'text-white', className }: Props) {
  const worn = hair ?? '4C'
  // Les autres coiffures se chargent après la première, pour ne pas retarder l'affichage
  const [ready, setReady] = useState(false)
  const types = compact ? [worn] : HAIR_TYPES.filter((type) => ready || type === worn)

  return (
    <div className={`relative overflow-hidden ${className ?? ''}`}>
      {types.map((type) => {
        const shown = type === worn
        return (
          <img
            key={compact ? 'visage' : type}
            loading="lazy" // rien à charger quand la taille de l'écran masque le portrait
            src={PORTRAITS[type].src}
            width={924}
            height={1710}
            fetchPriority={shown ? 'high' : 'low'}
            alt={shown ? `Portrait souriant, ${PORTRAITS[type].hairstyle}.` : ''}
            aria-hidden={!shown}
            onLoad={() => setReady(true)}
            // La nouvelle coiffure apparaît par-dessus l'ancienne, qui reste en place jusqu'à la fin
            className={`absolute inset-0 size-full object-cover object-[45%_0%] transition-opacity motion-reduce:transition-none ${
              shown ? 'z-1 opacity-100 duration-300' : 'opacity-0 delay-300 duration-0'
            } ${compact ? 'origin-[45%_10%] scale-[1.45]' : ''}`}
          />
        )
      })}
      {!compact && (
        <CombEdge
          cutout
          className={`absolute inset-x-0 -bottom-px z-2 aspect-[576/208] max-h-[30%] w-full ${behind}`}
        />
      )}
    </div>
  )
}
