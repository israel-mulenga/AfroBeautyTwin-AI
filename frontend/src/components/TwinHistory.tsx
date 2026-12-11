import { useId } from 'react'
import type { HistoryEntry } from '../lib/history'
import { strandTile, type HairType } from '../lib/strands'

// Une couleur de perle par origine, celles du logo : le jumeau, le produit, la personne
const BEADS: Record<HistoryEntry['kind'], string> = {
  profil: 'bg-indigo',
  achat: 'bg-aloe',
  avis: 'bg-bissap',
}

const formatDate = (date: string) =>
  new Date(date).toLocaleString('fr-FR', { day: 'numeric', month: 'long', hour: '2-digit', minute: '2-digit' })

/** L'histoire du jumeau : une mèche de la personne, avec une perle par événement. */
export default function TwinHistory({ entries, hair }: { entries: HistoryEntry[]; hair: HairType }) {
  const pattern = useId()
  const tile = strandTile(hair, 16)

  return (
    <ol className="relative">
      <svg className="histoire-meche absolute top-2 left-0 h-[calc(100%-8px)] w-8" aria-hidden="true">
        <pattern id={pattern} width={32} height={tile.height} patternUnits="userSpaceOnUse">
          <path d={tile.path} fill="none" stroke="var(--color-indigo)" strokeWidth={2.2} strokeLinejoin="round" />
        </pattern>
        <rect width={32} height="100%" fill={`url(#${pattern})`} />
      </svg>

      {entries.map(({ id, date, kind, title, details, version }) => (
        <li key={id} className="relative pb-9 pl-14">
          <span
            className={`absolute top-0.5 left-0 h-6 w-8 rounded-lg border-3 border-white ${BEADS[kind]}`}
            aria-hidden="true"
          />
          <h3 className="titre text-xl">{title}</h3>
          <p className="text-sm text-indigo-doux">
            {formatDate(date)}
            {version !== null && `, version ${version} du jumeau`}
          </p>
          {details.map((detail) => (
            <p key={detail} className="mt-1">
              {detail}
            </p>
          ))}
        </li>
      ))}
    </ol>
  )
}
