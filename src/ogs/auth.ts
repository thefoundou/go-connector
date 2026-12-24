/** OGS sign-in: OAuth2 authorization code with PKCE. https://docs.online-go.com/oauth2.html */

import type { EngineInfo } from '../engineProtocol.ts'
import { type PastGame, pastGamesPath, readPastGame } from './history.ts'
import { forgetSummaries } from './summaries.ts'

export interface AppConfig {
  ogsOrigin: string
  ogsClientId: string
  engine: EngineInfo
}
export interface OgsUser {
  id: number
  username: string
  jwt: string
}
export interface OgsActiveGame {
  id: number
  name: string
  opponents: string
  size: number
}

const TOKEN = 'ogs-token'
const PENDING = 'ogs-pending'

let config: Promise<AppConfig> | undefined
export const getConfig = () =>
  (config ??= fetch('/config').then((r) => {
    if (!r.ok) throw new Error('The game server is not running.')
    return r.json()
  }).catch((e) => {
    config = undefined
    throw e
  }))

const redirectUri = () => `${location.origin}/ogs-callback`
const base64url = (b: Uint8Array) =>
  btoa(String.fromCharCode(...b)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
const random = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

function storedToken(): string | null {
  try {
    const t = JSON.parse(localStorage.getItem(TOKEN) ?? 'null')
    return t && t.expires > Date.now() ? t.access : null
  } catch {
    return null
  }
}
export const isSignedIn = () => storedToken() !== null

export async function startSignIn() {
  const { ogsOrigin, ogsClientId } = await getConfig()
  const verifier = random()
  const state = random()
  sessionStorage.setItem(PENDING, JSON.stringify({ verifier, state }))
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  const query = new URLSearchParams({
    client_id: ogsClientId,
    response_type: 'code',
    redirect_uri: redirectUri(),
    scope: 'read write',
    state,
    code_challenge: base64url(new Uint8Array(hash)),
    code_challenge_method: 'S256',
  })
  location.assign(`${ogsOrigin}/oauth2/authorize/?${query}`)
}

/** Finish signing in when OGS sends the browser back to /ogs-callback. */
export async function finishSignIn(search: string) {
  const query = new URLSearchParams(search)
  const pending = JSON.parse(sessionStorage.getItem(PENDING) ?? 'null')
  sessionStorage.removeItem(PENDING)
  if (query.get('error')) throw new Error('OGS sign-in was cancelled.')
  const code = query.get('code')
  if (!code || !pending || query.get('state') !== pending.state)
    throw new Error('That sign-in link did not match. Please try again.')
  const { ogsClientId } = await getConfig()
  const r = await fetch('/ogs-api/oauth2/token/', {
    method: 'POST',
    body: new URLSearchParams({
      grant_type: 'authorization_code',
      code,
      redirect_uri: redirectUri(),
      client_id: ogsClientId,
      code_verifier: pending.verifier,
    }),
  })
  if (!r.ok) throw new Error(`OGS refused the sign-in (${r.status}).`)
  const t = await r.json()
  localStorage.setItem(
    TOKEN,
    JSON.stringify({ access: t.access_token, expires: Date.now() + t.expires_in * 1000 }),
  )
}

export async function signOut() {
  const token = storedToken()
  localStorage.removeItem(TOKEN)
  forgetSummaries()
  if (!token) return
  const { ogsClientId } = await getConfig()
  await fetch('/ogs-api/oauth2/revoke_token/', {
    method: 'POST',
    body: new URLSearchParams({ token, client_id: ogsClientId }),
  }).catch(() => {})
}

async function get(path: string) {
  const token = storedToken()
  const r = await fetch(`/ogs-api${path}`, {
    headers: token ? { authorization: `Bearer ${token}` } : {},
  })
  if (r.status === 401) localStorage.removeItem(TOKEN)
  if (!r.ok) throw new Error(`OGS answered with an error (${r.status}).`)
  return r.json()
}

export async function getUser(): Promise<OgsUser | null> {
  if (!isSignedIn()) return null
  const c = await get('/api/v1/ui/config')
  if (!c.user?.id || !c.user_jwt) return null
  return { id: c.user.id, username: c.user.username, jwt: c.user_jwt }
}

export async function getActiveGames(): Promise<OgsActiveGame[]> {
  const { active_games = [] } = await get('/api/v1/ui/overview')
  return active_games.map((g: any) => ({
    id: g.id,
    name: g.name ?? `Game ${g.id}`,
    opponents: `${g.black?.username ?? 'Black'} vs ${g.white?.username ?? 'White'}`,
    size: g.width ?? 19,
  }))
}

/** Finished games, newest first. Pages start at 1. */
export async function getPastGames(userId: number, page: number): Promise<{ games: PastGame[]; more: boolean }> {
  const { results = [], next } = await get(pastGamesPath(userId, page))
  return { games: results.map((g: any) => readPastGame(g, userId)), more: Boolean(next) }
}
