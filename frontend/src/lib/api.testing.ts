// Pour les tests : rejoue de vraies réponses de l'API, relevées après ce parcours d'Aïcha sur la base de
// démonstration : commande de p01, budget à 15 et ricin ajouté à ce qu'elle évite, 5 sur 5 à p05, puis
// irritation avec p01.
import { vi } from 'vitest'
import captures from './api.captures.json'
import { setIngredients } from './ingredients'

export const AICHA = '00000000-0000-4000-8000-000000000001'
export const captured = captures
export const { signal } = new AbortController()

export type Call = { method: string; path: string; body: unknown }

/** Remplace le réseau. Renvoie la liste des écritures reçues par l'API. */
export function replayApi(status = 200): Call[] {
  const writes: Call[] = []
  setIngredients(captures['GET /ingredients'])
  const reads: [RegExp, unknown][] = [
    [/^\/ingredients$/, captures['GET /ingredients']],
    [/^\/products$/, captures['GET /products']],
    [/^\/demo\/example$/, { profile: captures['GET /twins/client'].twin.profile, ranking: captures['GET /recommendations'] }],
    [/^\/twins\/client\//, captures['GET /twins/client']],
    [/^\/twins\/commercial$/, captures['GET /twins/commercial']],
    [/^\/salon\/demand$/, { clients: 2, lines: [] }],
    [/^\/salon\/feedback$/, []],
    [/^\/suppliers$/, []],
    [/^\/events\?/, captures['GET /events']],
    [/^\/orders(\?|$)/, captures['GET /orders']],
    [/^\/openapi\.json$/, { paths: { '/products': { get: {} }, '/products/{product_id}': { get: {} } } }],
    [/^\/clients\/[^/]+\/recommendations\?/, captures['GET /recommendations']],
  ]
  vi.stubGlobal('fetch', async (url: string, { method, body }: RequestInit) => {
    const path = url.replace(/^\/api/, '')
    if (status !== 200) return new Response('{}', { status })
    if (method !== 'GET') {
      writes.push({ method: method!, path, body: body ? JSON.parse(String(body)) : undefined })
      return Response.json({ client_id: 'nouveau', access_token: 'jeton-test', role: 'client', after: { recommendations: [] } })
    }
    const found = reads.find(([route]) => route.test(path))
    return found ? Response.json(found[1]) : new Response('{}', { status: 404 })
  })
  return writes
}
