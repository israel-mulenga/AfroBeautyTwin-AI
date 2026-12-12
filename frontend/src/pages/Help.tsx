import type { ReactNode } from 'react'
import { Link } from 'react-router'
import StartLink from '../components/StartLink'

/** Un lien au milieu d'une phrase : l'allure de « lien », sans sa hauteur de bouton qui écarterait les lignes. */
const INLINE_LINK = 'font-bold text-bissap underline decoration-1 underline-offset-4 hover:decoration-2'

/** Ce que fait AfroBeautyTwin, et ce qu'il ne fait pas. Une dent de peigne aux couleurs du logo. */
const LIMITS = [
  {
    tooth: 'bg-aloe',
    color: 'text-aloe',
    label: 'Il aide à choisir',
    text: 'Des produits cosmétiques pour vos cheveux et votre peau, d’après vos réponses, vos achats et vos avis.',
  },
  {
    tooth: 'bg-bissap',
    color: 'text-bissap',
    label: 'Il ne soigne pas',
    text: 'Il ne pose aucun diagnostic et ne propose aucun traitement. Pour un problème de cuir chevelu ou de peau, voyez un professionnel de santé.',
  },
  {
    tooth: 'bg-indigo',
    color: 'text-indigo',
    label: 'Un catalogue fictif',
    text: 'Les produits, les prix et les stocks sont inventés pour le hackathon J2I 2026.',
  },
]

const QUESTIONS: { question: string; answer: ReactNode }[] = [
  {
    question: 'Comment créer mon jumeau ?',
    answer: 'Choisissez « Créer mon jumeau » sur l’accueil, puis répondez aux questions sur vos cheveux, votre peau et vos envies.',
  },
  {
    question: 'Comment retrouver mon jumeau ?',
    answer:
      'Dans le menu, choisissez « Retrouver mon jumeau », puis entrez l’adresse e-mail et le mot de passe choisis à sa création. Il a gardé vos réponses, vos achats et vos avis.',
  },
  {
    question: 'Comment me déconnecter ?',
    answer:
      'Dans le menu, choisissez « Se déconnecter ». Votre jumeau reste enregistré : vous le retrouverez avec votre adresse e-mail et votre mot de passe.',
  },
  {
    question: 'Pourquoi un produit ne m’est pas proposé ?',
    answer: (
      <>
        Il est en rupture de stock, il contient ce que vous évitez, ou l’un de vos avis l’a écarté.{' '}
        <Link to="/comment-ca-marche" className={INLINE_LINK}>
          Comment ça marche
        </Link>{' '}
        le montre sur un exemple.
      </>
    ),
  },
]

export default function Help() {
  return (
    <main className="px-5 pt-12 pb-16 sm:px-8 lg:px-14 lg:pt-20 lg:pb-24">
      <title>Aide | AfroBeautyTwin</title>
      <div className="arrivee">
        <h1 className="text-[2.75rem] sm:text-6xl">Aide</h1>
        <p className="mt-6 max-w-[52ch] text-lg">
          Ce que fait AfroBeautyTwin, ce qu’il ne fait pas, et les réponses aux questions les plus courantes.
        </p>
      </div>

      <section aria-label="Ce qu’il fait, ce qu’il ne fait pas">
        <ul className="cascade mt-12 grid max-w-[1240px] gap-x-10 gap-y-10 md:grid-cols-3">
          {LIMITS.map(({ tooth, color, label, text }) => (
            <li key={label}>
              <span className={`block h-10 w-2.5 rounded-b-full ${tooth}`} aria-hidden="true" />
              <h2 className={`mt-5 text-3xl ${color}`}>{label}</h2>
              <p className="mt-2 max-w-[38ch] text-lg">{text}</p>
            </li>
          ))}
        </ul>
      </section>

      <section
        aria-labelledby="questions"
        className="mt-20 grid max-w-[1240px] gap-x-16 gap-y-8 lg:mt-28 lg:grid-cols-[minmax(0,2fr)_minmax(0,3fr)]"
      >
        <div>
          <h2 id="questions" className="text-4xl sm:text-5xl">
            Questions fréquentes
          </h2>
          <p className="mt-5 max-w-[40ch] text-lg">
            Pour voir le jumeau choisir pas à pas, ouvrez{' '}
            <Link to="/comment-ca-marche" className={INLINE_LINK}>
              Comment ça marche
            </Link>
            .
          </p>
          <StartLink className="mt-8 max-sm:w-full" />
        </div>
        <div className="border-b border-trait">
          {QUESTIONS.map(({ question, answer }) => (
            <details key={question} className="question border-t border-trait">
              <summary className="flex cursor-pointer items-center justify-between gap-6 py-5">
                <span className="titre text-xl sm:text-2xl">{question}</span>
                <span className="question-signe" aria-hidden="true" />
              </summary>
              <p className="question-reponse max-w-[60ch] pb-6 text-lg">{answer}</p>
            </details>
          ))}
        </div>
      </section>
    </main>
  )
}
