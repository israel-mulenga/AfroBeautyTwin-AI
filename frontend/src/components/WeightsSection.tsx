import { useEffect, useRef, useState } from 'react'
import { saveWeights } from '../lib/api'
import type { Weights } from '../lib/contract'
import { moveSlider, toSliders, toWeights, type Sliders } from '../lib/whatIf'
import { CRITERIA, Slider } from './WeightSliders'

/** Ce qui compte le plus dans le classement des soins : la personne règle les trois poids de son profil. */
export default function WeightsSection({ clientId, weights }: { clientId: string; weights: Weights }) {
  const saved = toSliders(weights)
  const [sliders, setSliders] = useState<Sliders>(saved)
  const [state, setState] = useState<'repos' | 'envoi' | 'fait' | 'échec'>('repos')
  // Positions au début du geste : les deux autres curseurs gardent leur proportion tant qu'on tient celui-ci
  const held = useRef<{ key: keyof Weights; start: Sliders } | null>(null)
  const changed = JSON.stringify(sliders) !== JSON.stringify(saved)

  // Après l'enregistrement, ou depuis un autre onglet, les curseurs suivent le jumeau
  useEffect(() => {
    setSliders(toSliders(weights))
  }, [weights.w1, weights.w2, weights.w3])

  function slide(key: keyof Weights, value: number) {
    if (held.current?.key !== key) held.current = { key, start: sliders }
    setSliders(moveSlider(held.current.start, key, value))
    setState('repos')
  }

  async function save() {
    setState('envoi')
    try {
      await saveWeights(clientId, toWeights(sliders))
      setState('fait')
    } catch (error) {
      console.error(error)
      setState('échec')
    }
  }

  return (
    <section aria-labelledby="poids" className="mt-14">
      <h2 id="poids" className="text-2xl sm:text-3xl">
        Ce qui compte le plus pour vous
      </h2>
      <p className="mt-3 text-indigo-doux">
        Votre jumeau classe les soins avec ces trois critères. Le total reste à 100 % : si l’un monte, les autres baissent.
      </p>
      <div className="mt-3">
        {CRITERIA.map(([key, label, detail]) => (
          <Slider key={key} label={label} detail={detail} value={sliders[key]} onChange={(value) => slide(key, value)} />
        ))}
      </div>
      <div className="mt-6 flex flex-wrap items-center gap-x-7 gap-y-3">
        <button type="button" className="bouton max-sm:w-full" disabled={!changed || state === 'envoi'} onClick={save}>
          Enregistrer mes poids
        </button>
        <p role="status" className="text-indigo-doux">
          {state === 'fait' && !changed && 'Enregistré : vos soins sont classés avec ces poids.'}
          {state === 'échec' && 'Les poids n’ont pas pu être enregistrés. Réessayez dans un instant.'}
        </p>
      </div>
    </section>
  )
}
