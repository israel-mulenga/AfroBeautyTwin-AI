// Huit dents de peigne, comme le pied du logo.
const WIDTH = 576
const TEETH = 8
const GAP = 25

function path(top = 0): string {
  const tooth = (WIDTH - GAP * (TEETH - 1)) / TEETH
  let d = `M0 ${top}V0`
  for (let i = 0; i < TEETH; i++) {
    const left = i * (tooth + GAP)
    const right = left + tooth
    const tip = 196 - i * 6 // les dents raccourcissent en s'éloignant du centre du logo
    const taper = tooth * 0.28
    d += `L${left + taper} ${tip}C${left + taper + 1} ${tip + 12} ${right - taper - 1} ${tip + 12} ${right - taper} ${tip}`
    d +=
      i < TEETH - 1
        ? `L${right} 22C${right} 6 ${right + GAP} 6 ${right + GAP} 22`
        : `L${right} 0V${top}`
  }
  return `${d}Z`
}

/** Bas d'un panneau de couleur. Avec `cutout`, dessine l'espace entre les dents, pour découper une photo. */
export default function CombEdge({ className, cutout }: { className?: string; cutout?: boolean }) {
  return (
    <svg
      viewBox={`0 0 ${WIDTH} 208`}
      preserveAspectRatio={cutout ? 'none' : undefined} // sur une photo basse, les dents raccourcissent
      className={className}
      fill="currentColor"
      aria-hidden="true"
    >
      {/* Le cadre déborde du dessin pour ne laisser aucun filet de photo sur les bords */}
      <path d={cutout ? `M-2 -20H${WIDTH + 2}V212H-2Z${path(-20)}` : path()} fillRule="evenodd" />
    </svg>
  )
}
