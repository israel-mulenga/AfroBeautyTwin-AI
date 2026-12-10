import { straightStrand, type HairType } from '../lib/strands'

/** Trois mèches d'un même type, pour les planches de choix. */
export default function StrandSample({ type, className }: { type: HairType; className?: string }) {
  return (
    <svg viewBox="0 0 80 112" className={className} fill="none" stroke="currentColor" aria-hidden="true">
      {[16, 40, 64].map((x) => (
        <path
          key={x}
          d={straightStrand(type, x, 6, 100)}
          strokeWidth={2.2}
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      ))}
    </svg>
  )
}
