import symbolWhite from '../assets/logo/symbole-blanc.svg'
import StartLink from '../components/StartLink'

const TWINS = [
  {
    name: 'Le vôtre',
    text: 'Vos cheveux, votre peau, vos envies. Vous changez une réponse, il change avec vous.',
  },
  {
    name: 'Celui du produit',
    text: 'Ingrédients, prix, niveau de preuve. Ce qui manque reste visible.',
  },
  {
    name: 'Celui de la boutique',
    text: 'Les stocks du moment. Un produit épuisé n’est pas proposé.',
  },
]

export default function ThreeTwins() {
  return (
    <div className="flex min-h-[calc(100svh-var(--nav))] flex-col">
      <title>Les trois jumeaux | AfroBeautyTwin</title>
      <main className="grid flex-1 overflow-hidden bg-bissap text-white">
        <div className="grid gap-x-16 px-5 sm:px-8 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)] lg:px-14">
          <img
            src={symbolWhite}
            alt=""
            className="mx-auto w-60 self-end pt-12 pb-6 max-lg:order-2 lg:w-full lg:max-w-[460px] lg:pt-16"
          />
          <div className="arrivee self-center pt-12 lg:py-16">
            <h1 className="max-w-[16ch] text-[2.75rem] sm:text-6xl">Trois jumeaux se mettent d’accord.</h1>
            <dl className="mt-10 max-w-[660px] border-b border-white/35">
              {TWINS.map(({ name, text }) => (
                <div key={name} className="border-t border-white/35 py-5 sm:grid sm:grid-cols-[15rem_1fr] sm:gap-6">
                  <dt className="titre text-2xl">{name}</dt>
                  <dd className="mt-1 text-lg sm:mt-0">{text}</dd>
                </div>
              ))}
            </dl>
            <StartLink className="bouton-clair mt-10 max-sm:w-full" />
          </div>
        </div>
      </main>
    </div>
  )
}
