/** Fiche d'un jumeau, sur fond indigo. Ce qui manque est dit, jamais passé sous silence. */
export default function Facts({ rows }: { rows: [name: string, value: string | null][] }) {
  return (
    <dl className="mt-5 grid grid-cols-[auto_1fr] gap-x-6 gap-y-1.5">
      {rows.map(([name, value]) => (
        <div key={name} className="contents">
          <dt className="text-indigo-clair">{name}</dt>
          <dd className={`min-w-0 break-words ${value ? 'font-bold' : 'text-indigo-clair'}`}>
            {value ?? 'à renseigner'}
          </dd>
        </div>
      ))}
    </dl>
  )
}
