import { useId } from 'react'
import { curvedStrand, type HairType } from '../lib/strands'

// Moitié droite du logo : le jumeau, tourné vers la personne.
const SILHOUETTE =
  'M249 66C288 32 362 34 406 80C452 128 458 206 424 262C408 288 386 306 360 316C352 338 358 356 376 366C390 374 396 382 396 396L396 640L247 640L247 392C274 386 292 370 290 349C276 350 263 345 261 332C259.5 323 265 317 266 310C266 306 254 305 254 296C254 291 260 289 264 287C258 285 251 281 252 274C253 267 261 264 265 258C258 258 247 256 247 246C247 234 266 222 272 200C274 190 270 184 271 172C274 148 281 140 278 120C275 100 262 84 249 66Z'

// Tresses du logo, de l'extérieur vers la tempe.
const BRAIDS = [
  { rx: 120, ry: 128 },
  { rx: 100, ry: 108 },
  { rx: 80, ry: 88 },
  { rx: 60, ry: 68 },
  { rx: 41, ry: 48 },
]

type Props = {
  /** Une seule texture pour toute la tête, ou une par tresse. Absente : tresses lisses du logo. */
  hair?: HairType | HairType[]
  className?: string
}

export default function TwinPortrait({ hair, className }: Props) {
  const clip = useId()

  return (
    <svg viewBox="236 34 222 400" className={className} aria-hidden="true">
      <clipPath id={clip}>
        <path d={SILHOUETTE} />
      </clipPath>
      <path d={SILHOUETTE} fill="#fff" />
      <g
        clipPath={`url(#${clip})`}
        fill="none"
        stroke="var(--color-indigo)"
        strokeLinecap="round"
        strokeLinejoin="round"
      >
        {BRAIDS.map(({ rx, ry }, i) => {
          const type = Array.isArray(hair) ? hair[i % hair.length] : hair
          const ellipse = { cx: 320, cy: 186, rx, ry }
          if (type) {
            return (
              <path key={`${i}-${type}`} className="meche" pathLength={1} strokeWidth={2.4} d={curvedStrand(type, ellipse, -138 - i * 5, 52, 0.95)} />
            )
          }
          return i % 2 === 0 ? null : (
            <ellipse
              key={i}
              {...ellipse}
              strokeWidth={8}
              pathLength={360}
              strokeDasharray="196 164"
              strokeDashoffset={142}
            />
          )
        })}
      </g>
    </svg>
  )
}
