// Bas du panneau indigo : huit dents de peigne, comme le pied du logo.
const WIDTH = 576
const TEETH = 8
const GAP = 25

function path(): string {
  const tooth = (WIDTH - GAP * (TEETH - 1)) / TEETH
  let d = 'M0 0'
  for (let i = 0; i < TEETH; i++) {
    const left = i * (tooth + GAP)
    const right = left + tooth
    const tip = 196 - i * 6 // les dents raccourcissent en s'éloignant du centre du logo
    const taper = tooth * 0.28
    d += `L${left + taper} ${tip}C${left + taper + 1} ${tip + 12} ${right - taper - 1} ${tip + 12} ${right - taper} ${tip}`
    d +=
      i < TEETH - 1
        ? `L${right} 22C${right} 6 ${right + GAP} 6 ${right + GAP} 22`
        : `L${right} 0`
  }
  return `${d}Z`
}

export default function CombEdge({ className }: { className?: string }) {
  return (
    <svg viewBox={`0 0 ${WIDTH} 208`} className={className} fill="currentColor" aria-hidden="true">
      <path d={path()} />
    </svg>
  )
}
