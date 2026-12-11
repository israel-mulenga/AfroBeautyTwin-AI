/** État d'un stock : toujours un mot et une forme, jamais la couleur seule. */
export default function StockState({ stock, low }: { stock: number; low: boolean }) {
  if (!low) return <span className="text-indigo-doux">Suffisant</span>
  return (
    <span className="flex items-center gap-2 font-bold text-bissap">
      <StockAlert empty={stock === 0} className="h-5 w-5 shrink-0" />
      {stock === 0 ? 'Épuisé' : 'Stock bas'}
    </span>
  )
}

/** Un pot presque vide, ou barré quand il n'y a plus rien. */
export function StockAlert({ empty, className }: { empty?: boolean; className?: string }) {
  return (
    <svg viewBox="0 0 20 20" className={className} fill="none" stroke="currentColor" strokeWidth={2} strokeLinejoin="round" strokeLinecap="round" aria-hidden="true">
      <path d="M5 2.5H15M4 6.5H16V15.5A2 2 0 0 1 14 17.5H6A2 2 0 0 1 4 15.5Z" />
      {empty ? <path d="M7.5 9.5L12.5 14.5M12.5 9.5L7.5 14.5" /> : <path d="M6.4 14.2H13.6" strokeWidth={3} />}
    </svg>
  )
}
