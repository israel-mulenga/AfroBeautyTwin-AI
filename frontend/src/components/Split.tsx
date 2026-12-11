import type { ReactNode } from 'react'

type Props = {
  /** Nom de la moitié droite pour les lecteurs d'écran. */
  label: string
  panel: ReactNode
  children: ReactNode
}

/** L'écran reprend le logo : une personne à gauche, un jumeau à droite. */
export default function Split({ label, panel, children }: Props) {
  return (
    <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)]">
      <aside
        aria-label={label}
        className="bg-indigo text-white lg:sticky lg:top-(--nav) lg:order-2 lg:h-[calc(100svh-var(--nav))]"
      >
        {panel}
      </aside>
      <main className="min-w-0 px-5 pb-12 sm:px-8 lg:px-14 lg:pt-8">{children}</main>
    </div>
  )
}
