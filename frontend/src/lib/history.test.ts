import { beforeEach, describe, expect, it } from 'vitest'
import { resetMocks } from '../mocks/server'
import { fetchTwinView, placeOrder, register, saveTwin, sendFeedback } from './api'
import type { ClientSession } from './contract'
import { buildHistory, learnedFromFeedback } from './history'
import type { Profile } from './profile'
import { onTwinChange } from './twinChanges'

const aicha: Profile = {
  hairType: '4B',
  porosity: 'haute',
  sensitiveSkin: true,
  avoid: ['parfum'],
  goals: ['hydratation'],
  budget: '20',
  africanMakers: true,
}
const { signal } = new AbortController()
// Les textes affichés contiennent des espaces insécables
const plain = (text: string) => text.replace(/\s/g, ' ')

beforeEach(resetMocks)

describe('histoire du jumeau', () => {
  it('raconte les événements, du plus récent au plus ancien', async () => {
    const session = (await register('Aïcha', '1234')) as ClientSession
    const id = await saveTwin(session, aicha)
    await placeOrder(id, 'p01')
    await saveTwin({ ...session, client_id: id }, { ...aicha, budget: '15', avoid: ['parfum', 'lanoline'] })
    await sendFeedback(id, { product_id: 'p05', rating: 5, irritation: false })
    await sendFeedback(id, { product_id: 'p01', rating: 1, irritation: true })

    const view = await fetchTwinView(id, signal)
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
        ['À éviter : parfum, lanoline (avant : parfum)', 'Budget : 15 $ (avant : 20 $)'],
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
    const session = (await register('Aïcha', '1234')) as ClientSession
    const id = await saveTwin(session, aicha)
    let calls = 0
    const stop = onTwinChange(() => calls++)
    await placeOrder(id, 'p01')
    await sendFeedback(id, { product_id: 'p01', rating: 4, irritation: false })
    await saveTwin({ ...session, client_id: id }, { ...aicha, budget: '' })
    stop()
    await placeOrder(id, 'p05')
    expect(calls).toBe(3)
  })
})
