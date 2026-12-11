import CombEdge from './CombEdge'
import ProductFigure from './ProductFigure'

/** Le rayon du salon : des contenants posés sur le dos d'un peigne, en bas de la moitié indigo. */
export default function Shelf({ categories }: { categories: string[] }) {
  return (
    <div className="contenants-clairs shrink-0 max-lg:w-20 lg:mt-auto lg:pt-8">
      <div className="flex items-end justify-center gap-[4%] px-[5%] max-lg:px-0">
        {categories.map((category, i) => (
          <ProductFigure
            key={i}
            category={category}
            className={`w-full lg:w-[22%] ${i > 0 ? 'max-lg:hidden' : ''}`}
          />
        ))}
      </div>
      <CombEdge className="mt-1 w-full max-lg:hidden" />
    </div>
  )
}
