import type { ReactNode } from 'react'

// Contenants dessinés dans le style du logo : aplats indigo, sillons blancs, goutte aloe.
// Ils indiquent le genre de produit ; ce ne sont pas des photos du produit réel.

const DROP = 'M0-13C4-3 12 5 12 15C12 22 7 27 0 27C-7 27-12 22-12 15C-12 5-4-3 0-13Z'

type Figure = { shape: ReactNode; drop: [x: number, y: number, scale: number] }

const FIGURES: Record<string, Figure> = {
  // Pot de crème
  'soin cheveux': {
    shape: (
      <>
        <path d="M16 46Q16 38 24 38H96Q104 38 104 46V58H16Z" />
        <path d="M20 64H100V98Q100 116 82 116H38Q20 116 20 98Z" />
      </>
    ),
    drop: [60, 84, 0.9],
  },
  // Tube posé sur son bouchon
  coiffant: {
    shape: (
      <>
        <path d="M30 10H90L80 92H40Z" />
        <path d="M43 98H77V110Q77 116 71 116H49Q43 116 43 110Z" />
      </>
    ),
    drop: [60, 46, 1],
  },
  // Flacon compte-gouttes
  huile: {
    shape: (
      <>
        <path d="M52 14Q52 4 60 4Q68 4 68 14V26H52Z" />
        <path d="M45 30H75V42H45Z" />
        <path d="M48 47H72Q90 52 90 70V104Q90 116 78 116H42Q30 116 30 104V70Q30 52 48 47Z" />
      </>
    ),
    drop: [60, 78, 1],
  },
  // Grand bocal
  masque: {
    shape: (
      <>
        <path d="M20 26Q20 18 28 18H92Q100 18 100 26V36H20Z" />
        <path d="M24 42H96Q106 50 106 62V98Q106 116 88 116H32Q14 116 14 98V62Q14 50 24 42Z" />
      </>
    ),
    drop: [60, 74, 1.15],
  },
  // Flacon pompe
  'soin peau': {
    shape: (
      <>
        <path d="M30 8H66Q72 8 72 14V28H62V18H30Q26 18 26 13Q26 8 30 8Z" />
        <path d="M50 32H84V42H50Z" />
        <path d="M44 47H90Q96 47 96 54V106Q96 116 86 116H48Q38 116 38 106V54Q38 47 44 47Z" />
      </>
    ),
    drop: [67, 78, 1],
  },
}

export default function ProductFigure({ category, className }: { category: string; className?: string }) {
  const { shape, drop } = FIGURES[category] ?? FIGURES['soin cheveux']
  const [x, y, scale] = drop

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <g fill="var(--color-indigo)">{shape}</g>
      <g transform={`translate(${x} ${y - 6 * scale}) scale(${scale})`}>
        <path d={DROP} fill="var(--color-aloe)" stroke="#fff" strokeWidth={6} strokeLinejoin="round" paintOrder="stroke" />
      </g>
    </svg>
  )
}
