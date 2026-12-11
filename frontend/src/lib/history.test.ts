import { afterEach, describe, expect, it, vi } from 'vitest'
import { fetchTwinView, placeOrder, saveTwin, sendFeedback } from './api'
import { AICHA, captured, replayApi, signal } from './api.testing'
import { buildHistory, learnedFromFeedback } from './history'
import { toProfile } from './profile'
import { onTwinChange } from './twinChanges'

afterEach(() => vi.unstubAllGlobals())

// Les textes affichés contiennent des espaces insécables
const plain = (text: string) => text.replace(/\s/g, ' ')

describe('histoire du jumeau', () => {
  it('raconte les événements de l’API, du plus récent au plus ancien', async () => {
    replayApi()
    const view = await fetchTwinView(AICHA, signal)
    const told = buildHistory(view).map(({ title, details, version }) => [plain(title), details.map(plain), version])
    expect(told).toEqual([
      [
        'Vous avez donné 1 sur 5 à Crème hydratante karité',
        [
          'Irritation signalée.',
          'Depuis, il ne vous propose plus ce produit.',
          'Il évite aussi : karité (butyrospermum parkii), glycérine (glycerin).',
        ],
        3,
      ],
      ['Vous avez donné 5 sur 5 à Lait corps beurre de mangue', ['Pas d’irritation.'], null],
      [
        'Vous avez changé votre profil',
        ['À éviter : parfum, ricin (avant : parfum)', 'Budget : 15 $ (avant : 20 $)'],
        2,
      ],
      ['Vous avez commandé Crème hydratante karité', [], null],
      ['Votre jumeau est né', ['Cheveux 4B, porosité haute, peau sensible.'], 1],
    ])
    expect(learnedFromFeedback(view)).toEqual({
      products: ['Crème hydratante karité'],
      ingredients: ['karité', 'glycérine'],
    })
  })

  it('prévient l’écran après chaque changement', async () => {
    replayApi()
    const profile = toProfile(captured['GET /twins/client'].twin.profile)
    let calls = 0
    const stop = onTwinChange(() => calls++)
    await placeOrder(AICHA, 'p01')
    await sendFeedback(AICHA, { product_id: 'p01', rating: 4, irritation: false })
    await saveTwin(AICHA, 'Aïcha', { ...profile, budget: '' })
    stop()
    await placeOrder(AICHA, 'p05')
    expect(calls).toBe(3)
  })
})
