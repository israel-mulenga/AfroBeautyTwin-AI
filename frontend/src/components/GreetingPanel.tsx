import type { HairType } from '../lib/strands'
import HairPortrait from './HairPortrait'

/** Moitié droite des pages d'entrée : le jumeau parle, avec la chevelure choisie. */
export default function GreetingPanel({ hair, children }: { hair: HairType | null; children: string }) {
  return (
    <div className="flex h-28 items-center gap-4 overflow-hidden px-5 lg:h-full lg:flex-col lg:items-stretch lg:px-0">
      <p className="titre max-lg:order-2 max-lg:text-lg lg:px-10 lg:pt-9 lg:text-3xl xl:px-14">{children}</p>
      <HairPortrait compact hair={hair} className="h-full w-24 shrink-0 lg:hidden" />
      {/* Fond blanc : les dents du peigne débouchent sur la page */}
      <HairPortrait hair={hair} className="mt-7 min-h-0 flex-1 bg-white max-lg:hidden" />
    </div>
  )
}
