import { useCallback, useEffect, useRef, useState, type CSSProperties } from 'react'
import { Navigate } from 'react-router'
import Board from '../components/Board'
import Loader from '../components/Loader'
import ProductPhoto from '../components/ProductPhoto'
import RankingChange from '../components/RankingChange'
import Split from '../components/Split'
import { fetchSelection, saveWeights, simulate } from '../lib/api'
import type { Product, Recommendation, Weights } from '../lib/contract'
import { withAccents } from '../lib/french'
import { CURRENCY, parseBudget } from '../lib/profile'
import { useProfile } from '../lib/profileStore'
import { moveSlider, toSliders, toWeights, toWhatIf, type Sliders, type Trial } from '../lib/whatIf'

/** Le temps de laisser un curseur s'arrêter avant d'interroger l'API. */
const PAUSE_MS = 200

const CRITERIA: [key: keyof Weights, label: string, detail: string][] = [
  ['w1', 'Votre profil', 'Cheveux, porosité, peau, envies'],
  ['w3', 'Vos préférences', 'Budget, fabricants africains'],
  ['w2', 'Les preuves', 'Ce que disent les études'],
]

const COLUMNS = ['', 'grid-cols-1 max-w-60', 'grid-cols-2 max-w-md', 'grid-cols-3']

/** « Et si ? » : la personne change une chose, son jumeau montre ce que deviendrait son classement. */
export default function WhatIf() {
  const { clientId } = useProfile()
  const load = useCallback((signal: AbortSignal) => fetchSelection(clientId!, signal), [clientId])
  if (!clientId) return <Navigate to="/connexion" replace state={{ from: '/et-si' }} />

  return (
    <>
      <title>Et si ? | AfroBeautyTwin</title>
      <Loader
        load={load}
        waiting="Votre jumeau se prépare…"
        failure="La simulation n’a pas pu être chargée."
        className="px-5 sm:px-8 lg:px-14"
      >
        {({ selection, profile, products }) => (
          <Simulation
            key={clientId}
            clientId={clientId}
            products={products}
            before={selection.best.map(({ recommendation }) => recommendation)}
            today={{ soldOut: [], sliders: toSliders(selection.weights), budget: profile.budget }}
          />
        )}
      </Loader>
    </>
  )
}

type SimulationProps = { clientId: string; products: Product[]; before: Recommendation[]; today: Trial }

function Simulation({ clientId, products, before, today }: SimulationProps) {
  const [trial, setTrial] = useState(today)
  const [result, setResult] = useState<Recommendation[] | null>(null)
  const [failed, setFailed] = useState(false)
  const [keeping, setKeeping] = useState<'non' | 'en cours' | 'fait' | 'échec'>('non')
  // Positions au début du geste : les deux autres curseurs gardent leur proportion tant qu'on tient celui-ci
  const held = useRef<{ key: keyof Weights; start: Sliders } | null>(null)
  const change = (patch: Partial<Trial>) => setTrial((current) => ({ ...current, ...patch }))

  const whatIf = toWhatIf(trial, today)
  const asked = JSON.stringify(whatIf)
  useEffect(() => {
    if (asked === 'null') return
    const controller = new AbortController()
    const timer = setTimeout(() => {
      simulate(clientId, JSON.parse(asked), controller.signal)
        .then((after) => {
          setResult(after)
          setFailed(false)
        })
        .catch((error) => {
          if (controller.signal.aborted) return
          console.error(error)
          setFailed(true)
        })
    }, PAUSE_MS)
    return () => {
      clearTimeout(timer)
      controller.abort()
    }
  }, [asked, clientId])

  function slide(key: keyof Weights, value: number) {
    if (held.current?.key !== key) held.current = { key, start: trial.sliders }
    change({ sliders: moveSlider(held.current.start, key, value) })
  }

  const weightsChanged = JSON.stringify(trial.sliders) !== JSON.stringify(today.sliders)

  /** Les curseurs deviennent les poids du profil : les recommandations les utilisent désormais. */
  async function keepWeights() {
    setKeeping('en cours')
    try {
      await saveWeights(clientId, toWeights(trial.sliders))
      setKeeping('fait')
    } catch (error) {
      console.error(error)
      setKeeping('échec')
    }
  }

  function reset() {
    held.current = null
    setTrial(today)
    setResult(null)
    setFailed(false)
  }

  return (
    <Split
      label="Le classement de votre jumeau"
      pinned
      panel={<RankingChange products={products} before={before} after={whatIf ? result : null} failed={failed && !!whatIf} />}
    >
      <div className="max-w-[680px] py-7 lg:py-2">
        <h1 className="text-4xl sm:text-5xl">Et si ça changeait ?</h1>
        <p className="mt-3 text-lg">Changez un réglage, votre jumeau refait son classement. Rien n’est enregistré.</p>

        <div className="mt-7 grid grid-cols-[minmax(0,1fr)] gap-8">
          {before.length > 0 && (
            <Board
              legend="Un soin est épuisé"
              hint="Touchez celui qui viendrait à manquer."
              options={before.map(({ product_id, name }) => {
                const out = trial.soldOut.includes(product_id)
                const category = products.find(({ id }) => id === product_id)?.category ?? ''
                return {
                  value: product_id,
                  label: withAccents(name),
                  detail: out ? 'Épuisé' : 'En stock',
                  drawing: (
                    <ProductPhoto category={category} className={`w-16 shrink-0 rounded-lg ${out ? 'grayscale' : ''}`} />
                  ),
                }
              })}
              selected={trial.soldOut}
              onToggle={(id) =>
                change({
                  soldOut: trial.soldOut.includes(id) ? trial.soldOut.filter((item) => item !== id) : [...trial.soldOut, id],
                })
              }
              columns={COLUMNS[before.length]}
              rowOnDesktop
              multiple
            />
          )}

          <fieldset>
            <legend className="titre text-xl">Un critère compte plus</legend>
            <p className="mt-1 text-indigo-doux">Le total reste à 100 % : si l’un monte, les autres baissent.</p>
            <div className="mt-2">
              {CRITERIA.map(([key, label, detail]) => (
                <Slider
                  key={key}
                  label={label}
                  detail={detail}
                  value={trial.sliders[key]}
                  onChange={(value) => slide(key, value)}
                />
              ))}
            </div>
          </fieldset>

          <div className="-mt-3">
            <button
              type="button"
              className="lien disabled:text-indigo-doux"
              disabled={!weightsChanged || keeping === 'en cours'}
              onClick={keepWeights}
            >
              Garder ces poids pour mes recommandations
            </button>
            <p role="status" className="mt-1 text-sm text-indigo-doux">
              {keeping === 'fait' && !weightsChanged && 'Ces poids sont enregistrés dans votre profil.'}
              {keeping === 'échec' && 'Les poids n’ont pas pu être enregistrés. Réessayez dans un instant.'}
              {keeping !== 'fait' && keeping !== 'échec' && 'Vos recommandations utilisent les poids de votre profil.'}
            </p>
          </div>

          <div className="flex flex-wrap items-end justify-between gap-x-8 gap-y-7">
            <Budget
              value={trial.budget}
              today={today.budget}
              // Sans limite aujourd'hui, l'essai part du soin le plus cher
              first={Math.ceil(Math.max(0, ...products.map(({ price }) => price)) / STEP) * STEP}
              onChange={(budget) => change({ budget })}
            />
            <button
              type="button"
              className="champ px-6 font-bold enabled:border-bissap enabled:text-bissap enabled:hover:bg-bissap-pale disabled:text-indigo-doux max-sm:w-full"
              disabled={!whatIf}
              onClick={reset}
            >
              Tout remettre
            </button>
          </div>
        </div>
      </div>
    </Split>
  )
}

type SliderProps = { label: string; detail: string; value: number; onChange: (value: number) => void }

function Slider({ label, detail, value, onChange }: SliderProps) {
  return (
    <label className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-x-5 pt-2 sm:grid-cols-[14.5rem_minmax(0,1fr)_3.5rem]">
      <span className="leading-snug">
        <span className="block font-bold">{label}</span>
        <span className="block text-sm text-indigo-doux">{detail}</span>
      </span>
      <input
        type="range"
        className="curseur max-sm:order-3 max-sm:col-span-2"
        style={{ '--part': value / 100 } as CSSProperties}
        min={0}
        max={100}
        step={5}
        value={value}
        aria-valuetext={`${value} %`}
        onChange={(event) => onChange(Number(event.target.value))}
      />
      <span className="text-right text-lg font-bold tabular-nums">{value}&nbsp;%</span>
    </label>
  )
}

/** Pas des boutons − et +. */
const STEP = 5

type BudgetProps = { value: string; today: string; first: number; onChange: (budget: string) => void }

function Budget({ value, today, first, onChange }: BudgetProps) {
  const amount = parseBudget(value)
  // L'API ne sait pas simuler l'absence de limite : un champ vidé demande un montant
  const invalid = Number.isNaN(amount) || (amount === null && today !== '')
  const step = (change: number) =>
    onChange(String(amount === null || Number.isNaN(amount) ? first : Math.max(STEP, amount + change)).replace('.', ','))

  return (
    <div>
      <label htmlFor="budget-essai" className="titre text-xl">
        Votre budget par soin change
      </label>
      <p id="budget-essai-aide" className="mt-1 text-indigo-doux">
        Aujourd’hui : {today ? `${today} ${CURRENCY} au plus` : 'sans limite'}.
      </p>
      <div className="mt-3 flex items-center gap-2">
        <button
          type="button"
          className="champ w-13 px-0 text-xl font-bold hover:border-indigo"
          aria-label={`Baisser le budget de ${STEP} ${CURRENCY}`}
          onClick={() => step(-STEP)}
        >
          −
        </button>
        <input
          id="budget-essai"
          className="champ w-24 text-center font-bold"
          inputMode="decimal"
          autoComplete="off"
          value={value}
          aria-invalid={invalid}
          aria-describedby="budget-essai-aide budget-essai-erreur"
          onChange={(event) => onChange(event.target.value)}
        />
        <button
          type="button"
          className="champ w-13 px-0 text-xl font-bold hover:border-indigo"
          aria-label={`Augmenter le budget de ${STEP} ${CURRENCY}`}
          onClick={() => step(STEP)}
        >
          +
        </button>
        <span className="ml-1 font-bold">{CURRENCY}</span>
      </div>
      <p id="budget-essai-erreur" className="erreur" role="alert">
        {invalid && 'Écrivez un montant, par exemple 15.'}
      </p>
    </div>
  )
}
