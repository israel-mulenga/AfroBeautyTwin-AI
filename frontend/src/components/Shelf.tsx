import CombEdge from './CombEdge'
import ProductFigure from './ProductFigure'

/** Le rayon du salon : des contenants posés sur le dos d'un peigne. Prend la place disponible. */
export default function Shelf({ categories }: { categories: string[] }) {
  return (
    <div className="contenants-clairs flex shrink-0 flex-col justify-end max-lg:w-28 lg:min-h-0 lg:flex-1">
      <div className="flex items-end justify-center gap-[3%] px-[5%]">
        {categories.map((category, i) => (
          <ProductFigure
            key={i}
            category={category}
            className={`min-w-0 max-w-56 flex-1 ${i > 0 ? 'max-lg:hidden' : ''}`}
          />
        ))}
      </div>
      <CombEdge className="w-full max-lg:hidden" />
    </div>
  )
}
