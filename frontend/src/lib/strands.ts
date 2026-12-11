// Dessin des mèches : une même fonction sert aux planches de choix et au portrait du jumeau.

export const HAIR_TYPES = ['3A', '3B', '3C', '4A', '4B', '4C'] as const
export type HairType = (typeof HAIR_TYPES)[number]

export const HAIR_DETAILS: Record<HairType, string> = {
  '3A': 'Grandes boucles souples',
  '3B': 'Boucles rebondies',
  '3C': 'Boucles en tire-bouchon',
  '4A': 'Petites boucles en ressort',
  '4B': 'Crépus, en zigzag',
  '4C': 'Crépus, très serrés',
}

type Pattern = {
  shape: 'spirale' | 'zigzag'
  amplitude: number // largeur de la boucle
  pitch: number // distance entre deux boucles
  loop: number // profondeur de la boucle, 0 = simple vague
}

const PATTERNS: Record<HairType, Pattern> = {
  '3A': { shape: 'spirale', amplitude: 6.5, pitch: 34, loop: 0 },
  '3B': { shape: 'spirale', amplitude: 8.5, pitch: 22, loop: 6 },
  '3C': { shape: 'spirale', amplitude: 7, pitch: 14, loop: 5 },
  '4A': { shape: 'spirale', amplitude: 4.6, pitch: 8.5, loop: 3.4 },
  '4B': { shape: 'zigzag', amplitude: 5, pitch: 11, loop: 0 },
  '4C': { shape: 'zigzag', amplitude: 3, pitch: 5.5, loop: 0 },
}

/** Place un point situé à `along` sur la mèche, écarté de `side` par rapport à son axe. */
type Axis = (along: number, side: number) => [number, number]

function trace(type: HairType, length: number, axis: Axis, scale = 1): string {
  const { shape, amplitude, pitch, loop } = PATTERNS[type]
  const a = amplitude * scale
  const p = pitch * scale
  const points: [number, number][] = []

  if (shape === 'zigzag') {
    const half = p / 2
    const count = Math.floor(length / half)
    for (let i = 0; i <= count; i++) points.push(axis(i * half, i % 2 ? a : -a))
  } else {
    const steps = Math.ceil((length / p) * 18)
    for (let i = 0; i <= steps; i++) {
      const turn = (i / 18) * 2 * Math.PI
      points.push(axis((i / 18) * p + loop * scale * Math.cos(turn), a * Math.sin(turn)))
    }
  }
  return 'M' + points.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join('L')
}

/** Mèche verticale, pour les planches de choix. */
export function straightStrand(type: HairType, x: number, top: number, length: number): string {
  return trace(type, length, (along, side) => [x + side, top + along])
}

/** Morceau de mèche verticale qui se répète sans raccord, pour une mèche de hauteur inconnue. */
export function strandTile(type: HairType, x: number): { path: string; height: number } {
  const { pitch } = PATTERNS[type]
  return { path: straightStrand(type, x, -pitch, 3 * pitch), height: pitch }
}

/** Mèche posée sur une ellipse, pour suivre l'arrondi de la tête. */
export function curvedStrand(
  type: HairType,
  ellipse: { cx: number; cy: number; rx: number; ry: number },
  fromDeg: number,
  toDeg: number,
  scale = 1,
): string {
  const { cx, cy, rx, ry } = ellipse
  const from = (fromDeg * Math.PI) / 180
  const sweep = ((toDeg - fromDeg) * Math.PI) / 180
  const length = Math.abs(sweep) * ((rx + ry) / 2)
  return trace(
    type,
    length,
    (along, side) => {
      const angle = from + (along / length) * sweep
      return [cx + (rx + side) * Math.cos(angle), cy + (ry + side) * Math.sin(angle)]
    },
    scale,
  )
}
