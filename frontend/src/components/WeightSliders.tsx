import type { CSSProperties } from 'react'
import type { Weights } from '../lib/contract'

export const CRITERIA: [key: keyof Weights, label: string, detail: string][] = [
  ['w1', 'Votre profil', 'Cheveux, porosité, peau, envies'],
  ['w3', 'Vos préférences', 'Budget, fabricants africains'],
  ['w2', 'Les preuves', 'Ce que disent les études'],
]


type SliderProps = { label: string; detail: string; value: number; onChange: (value: number) => void }

export function Slider({ label, detail, value, onChange }: SliderProps) {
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
