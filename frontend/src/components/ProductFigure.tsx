import type { ReactNode } from 'react'

// Contenants dessinés dans le style du logo : aplats indigo, sillons blancs, goutte aloe.
// Ils indiquent le genre de produit ; ce ne sont pas des photos du produit réel.

const DROP = 'M0-13C4-3 12 5 12 15C12 22 7 27 0 27C-7 27-12 22-12 15C-12 5-4-3 0-13Z'

type Figure = { shape: ReactNode; drop: [x: number, y: number, scale: number] }

const FIGURES = {
  pot: {
    shape: (
      <>
        <path d="M16 46Q16 38 24 38H96Q104 38 104 46V58H16Z" />
        <path d="M20 64H100V98Q100 116 82 116H38Q20 116 20 98Z" />
      </>
    ),
    drop: [60, 84, 0.9],
  },
  // Posé sur son bouchon
  tube: {
    shape: (
      <>
        <path d="M30 10H90L80 92H40Z" />
        <path d="M43 98H77V110Q77 116 71 116H49Q43 116 43 110Z" />
      </>
    ),
    drop: [60, 46, 1],
  },
  compteGouttes: {
    shape: (
      <>
        <path d="M52 14Q52 4 60 4Q68 4 68 14V26H52Z" />
        <path d="M45 30H75V42H45Z" />
        <path d="M48 47H72Q90 52 90 70V104Q90 116 78 116H42Q30 116 30 104V70Q30 52 48 47Z" />
      </>
    ),
    drop: [60, 78, 1],
  },
  bocal: {
    shape: (
      <>
        <path d="M20 26Q20 18 28 18H92Q100 18 100 26V36H20Z" />
        <path d="M24 42H96Q106 50 106 62V98Q106 116 88 116H32Q14 116 14 98V62Q14 50 24 42Z" />
      </>
    ),
    drop: [60, 74, 1.15],
  },
  pompe: {
    shape: (
      <>
        <path d="M30 8H66Q72 8 72 14V28H62V18H30Q26 18 26 13Q26 8 30 8Z" />
        <path d="M50 32H84V42H50Z" />
        <path d="M44 47H90Q96 47 96 54V106Q96 116 86 116H48Q38 116 38 106V54Q38 47 44 47Z" />
      </>
    ),
    drop: [67, 78, 1],
  },
  flacon: {
    shape: (
      <>
        <path d="M46 6H74Q80 6 80 12V26H40V12Q40 6 46 6Z" />
        <path d="M42 32H78Q94 36 94 52V104Q94 116 82 116H38Q26 116 26 104V52Q26 36 42 32Z" />
      </>
    ),
    drop: [60, 74, 1.1],
  },
  // Le même flacon, posé tête en bas comme un après-shampoing
  flaconRenverse: {
    shape: (
      <>
        <path d="M38 6H82Q94 6 94 18V70Q94 86 78 90H42Q26 86 26 70V18Q26 6 38 6Z" />
        <path d="M34 96H86V110Q86 116 80 116H40Q34 116 34 110Z" />
      </>
    ),
    drop: [60, 46, 1.1],
  },
  // Boîte plate et son couvercle
  boite: {
    shape: (
      <>
        <path d="M8 60Q8 50 18 50H102Q112 50 112 60V72H8Z" />
        <path d="M13 78H107V100Q107 116 91 116H29Q13 116 13 100Z" />
      </>
    ),
    drop: [60, 95, 0.72],
  },
  vaporisateur: {
    shape: (
      <>
        <path d="M40 6H80Q90 6 90 16V28H64L56 44H46L52 28H40Q34 28 34 22V12Q34 6 40 6Z" />
        <path d="M66 33H90V45H66Z" />
        <path d="M64 50H92Q104 55 104 70V104Q104 116 92 116H62Q50 116 50 104V70Q50 55 64 50Z" />
        <circle cx={24} cy={17} r={3.2} />
        <circle cx={12} cy={9} r={3.2} />
        <circle cx={12} cy={25} r={3.2} />
      </>
    ),
    drop: [77, 82, 0.95],
  },
  stick: {
    shape: (
      <>
        <path d="M46 24Q60 4 74 4V42H46Z" />
        <path d="M40 47H80V58H40Z" />
        <path d="M36 63H84V104Q84 116 72 116H48Q36 116 36 104Z" />
      </>
    ),
    drop: [60, 88, 0.85],
  },
} satisfies Record<string, Figure>

/** Catégories du catalogue, telles que l'API les écrit. */
const CONTAINERS: Record<string, keyof typeof FIGURES> = {
  'apres-shampoing': 'flaconRenverse',
  baume: 'stick',
  beurre: 'boite',
  coiffant: 'tube',
  'creme coiffante': 'pot',
  gel: 'tube',
  gommage: 'bocal',
  huile: 'compteGouttes',
  masque: 'bocal',
  nettoyant: 'flacon',
  'pre-shampoing': 'flacon',
  serum: 'compteGouttes',
  shampoing: 'flacon',
  'soin cheveux': 'pot',
  'soin peau': 'pompe',
  'soin sans rincage': 'pompe',
  spray: 'vaporisateur',
}

export default function ProductFigure({ category, className }: { category: string; className?: string }) {
  const { shape, drop } = FIGURES[CONTAINERS[category] ?? 'pot']
  const [x, y, scale] = drop

  return (
    <svg viewBox="0 0 120 120" className={className} aria-hidden="true">
      <g fill="var(--contenant)">{shape}</g>
      <g transform={`translate(${x} ${y - 6 * scale}) scale(${scale})`}>
        <path d={DROP} fill="var(--color-aloe)" stroke="var(--contenant-fond)" strokeWidth={6} strokeLinejoin="round" paintOrder="stroke" />
      </g>
    </svg>
  )
}
