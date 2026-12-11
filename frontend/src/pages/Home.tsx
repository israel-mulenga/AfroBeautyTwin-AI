import { useState } from 'react'
import CombEdge from '../components/CombEdge'
import Footer from '../components/Footer'
import Splash from '../components/Splash'
import StartLink from '../components/StartLink'
import StrandSample from '../components/StrandSample'
import TwinPortrait from '../components/TwinPortrait'
import { updateProfile, useProfile } from '../lib/profileStore'
import { HAIR_DETAILS, HAIR_TYPES } from '../lib/strands'

// L'ouverture ne se joue qu'en arrivant sur l'accueil, pas en y revenant depuis une autre page
let splashPending = window.location.pathname === '/'

export default function Home() {
  const { session, profile, created } = useProfile()
  const choosing = !created && session?.role !== 'salon'
  const [splash, setSplash] = useState(splashPending)
  const hair = profile.hairType

  function endSplash() {
    splashPending = false
    setSplash(false)
  }

  return (
    <>
      <title>AfroBeautyTwin</title>
      {splash && <Splash onDone={endSplash} />}

      <div className="lg:grid lg:grid-cols-[minmax(0,1fr)_minmax(400px,40%)]">
        <div className="flex min-w-0 flex-col lg:min-h-[calc(100svh-var(--nav))]">
          <main className="flex flex-1 flex-col justify-center px-5 pt-8 pb-12 sm:px-8 lg:px-14 lg:pb-4">
            <h1 className="max-w-[11ch] text-[clamp(2.75rem,min(6vw,9svh),5.5rem)] leading-[1.02]">
              Vos cheveux ont leur mot à dire.
            </h1>
            <p className="mt-5 max-w-[50ch] text-lg">
              Votre jumeau numérique retient comment sont vos cheveux et votre peau, compare les soins
              pour vous et dit clairement ce qu’il ne sait pas.
            </p>

            {choosing && (
              <fieldset className="mt-7 max-w-[620px]">
                <legend className="font-bold">Touchez la mèche qui ressemble à la vôtre</legend>
                <div className="planche mt-3 grid-cols-6">
                  {HAIR_TYPES.map((type) => (
                    <label key={type} className="case gap-1.5 px-1 py-2.5" title={HAIR_DETAILS[type]}>
                      <input
                        type="radio"
                        name="meche"
                        className="sr-only"
                        aria-label={`${type}, ${HAIR_DETAILS[type].toLowerCase()}`}
                        checked={hair === type}
                        onChange={() => updateProfile({ hairType: type })}
                      />
                      <StrandSample type={type} className="h-14 w-auto" />
                      <span className="font-bold">{type}</span>
                    </label>
                  ))}
                </div>
              </fieldset>
            )}

            <div className="mt-7 flex flex-wrap items-center gap-x-7 gap-y-3">
              <StartLink className="max-sm:w-full" />
              {choosing && <p className="text-indigo-doux">Environ deux minutes, sans photo.</p>}
            </div>
          </main>
          <div className="max-lg:hidden">
            <Footer />
          </div>
        </div>

        {/* Le jumeau et les dents du peigne : la moitié droite du logo, à l'échelle de l'écran */}
        <div className="flex flex-col text-white lg:sticky lg:top-(--nav) lg:h-[calc(100svh-var(--nav))]">
          <div className="flex min-h-0 flex-1 justify-between bg-indigo lg:flex-col">
            <p
              className="titre min-w-0 flex-1 pt-8 pl-5 text-2xl sm:pl-8 lg:flex-none lg:px-10 xl:px-14"
              aria-live="polite"
            >
              {hair
                ? `${hair}, ${HAIR_DETAILS[hair].toLowerCase()}. ${created ? 'C’est bien vous.' : 'Je prends forme.'}`
                : 'Montrez-moi une mèche, je la porterai.'}
            </p>
            <TwinPortrait
              hair={hair ?? [...HAIR_TYPES]}
              className="mt-5 h-80 w-auto shrink-0 max-lg:mr-3 sm:h-[26rem] sm:max-lg:mr-16 lg:mx-auto lg:h-auto lg:min-h-0 lg:flex-1"
            />
          </div>
          <CombEdge className="-mt-px w-full shrink-0 text-indigo" />
        </div>

        <div className="pt-6 lg:hidden">
          <Footer />
        </div>
      </div>
    </>
  )
}
