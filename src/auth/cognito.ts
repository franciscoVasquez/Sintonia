// Login con Cognito (login gestionado + código de autorización con PKCE), sin librerías.
// Solo se activa si el build trae VITE_API_URL, VITE_COGNITO_DOMAIN y VITE_COGNITO_CLIENT_ID.

const domain = (import.meta.env.VITE_COGNITO_DOMAIN as string | undefined)?.replace(/\/$/, '')
const clientId = import.meta.env.VITE_COGNITO_CLIENT_ID as string | undefined

export const authEnabled = Boolean(import.meta.env.VITE_API_URL && domain && clientId)

// Fuera del prefijo `sintonia:` a propósito: no son datos de la app ni se suben a la API.
const TOKENS_KEY = 'sintonia-auth'
const PKCE_KEY = 'sintonia-auth-pkce'

export interface Tokens {
  accessToken: string
  refreshToken?: string
  /** epoch ms en que caduca el access token */
  expiresAt: number
}

// ---------- partes puras (testeadas) ----------

/** Debe coincidir EXACTAMENTE con las callback_urls de infra/variables.tf (app_urls). */
export function redirectUriFor(loc: { origin: string; pathname: string }): string {
  const path = loc.pathname.replace(/index\.html$/, '')
  return loc.origin + (path.endsWith('/') ? path : path + '/')
}

export function authorizeUrl(p: {
  domain: string
  clientId: string
  redirectUri: string
  state: string
  challenge: string
}): string {
  const q = new URLSearchParams({
    response_type: 'code',
    client_id: p.clientId,
    redirect_uri: p.redirectUri,
    scope: 'openid email',
    state: p.state,
    code_challenge_method: 'S256',
    code_challenge: p.challenge,
    lang: 'es', // managed login en español
  })
  return `${p.domain}/oauth2/authorize?${q}`
}

export function base64url(bytes: Uint8Array): string {
  let s = ''
  for (const b of bytes) s += String.fromCharCode(b)
  return btoa(s).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

export async function pkceChallenge(verifier: string): Promise<string> {
  const hash = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(verifier))
  return base64url(new Uint8Array(hash))
}

/** Margen de 60 s para no mandar un token que caduque por el camino. */
export function isFresh(t: Tokens | undefined, now = Date.now()): boolean {
  return !!t && t.expiresAt - 60_000 > now
}

/** Lee el `sub` del JWT (sin verificar: la verificación la hace API Gateway). */
export function jwtSub(token: string): string | undefined {
  try {
    const payload = token.split('.')[1].replace(/-/g, '+').replace(/_/g, '/')
    return JSON.parse(atob(payload)).sub
  } catch {
    return undefined
  }
}

// ---------- flujo en el navegador ----------

const randomString = () => base64url(crypto.getRandomValues(new Uint8Array(32)))

function loadTokens(): Tokens | undefined {
  const raw = localStorage.getItem(TOKENS_KEY)
  return raw ? (JSON.parse(raw) as Tokens) : undefined
}

function saveTokens(t: Tokens | undefined) {
  if (t) localStorage.setItem(TOKENS_KEY, JSON.stringify(t))
  else localStorage.removeItem(TOKENS_KEY)
}

async function tokenRequest(body: Record<string, string>): Promise<Tokens> {
  const res = await fetch(`${domain}/oauth2/token`, {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: clientId!, ...body }),
  })
  if (!res.ok) throw new Error(`Cognito ${res.status}`)
  const j = (await res.json()) as { access_token: string; refresh_token?: string; expires_in: number }
  return { accessToken: j.access_token, refreshToken: j.refresh_token, expiresAt: Date.now() + j.expires_in * 1000 }
}

export async function login(): Promise<void> {
  const verifier = randomString()
  const state = randomString()
  sessionStorage.setItem(PKCE_KEY, JSON.stringify({ verifier, state }))
  location.assign(
    authorizeUrl({
      domain: domain!,
      clientId: clientId!,
      redirectUri: redirectUriFor(location),
      state,
      challenge: await pkceChallenge(verifier),
    }),
  )
}

/** Si volvemos del login con ?code=..., lo canjea por tokens y limpia la URL. */
export async function handleRedirect(): Promise<void> {
  const params = new URLSearchParams(location.search)
  const code = params.get('code')
  const error = params.get('error')
  if (!code && !error) return
  history.replaceState(null, '', redirectUriFor(location))
  if (error) throw new Error(params.get('error_description') ?? error)

  const saved = JSON.parse(sessionStorage.getItem(PKCE_KEY) ?? 'null') as { verifier: string; state: string } | null
  sessionStorage.removeItem(PKCE_KEY)
  if (!saved || saved.state !== params.get('state')) throw new Error('Inicio de sesión no válido, vuelve a intentarlo')

  const t = await tokenRequest({
    grant_type: 'authorization_code',
    code: code!,
    redirect_uri: redirectUriFor(location),
    code_verifier: saved.verifier,
  })
  saveTokens(t)
}

let refreshing: Promise<Tokens> | undefined

/** Access token válido para ApiStore; renueva con el refresh token si hace falta. */
export async function getToken(): Promise<string> {
  const t = loadTokens()
  if (t && isFresh(t)) return t.accessToken
  if (!t?.refreshToken) throw new Error('Sin sesión')
  refreshing ??= tokenRequest({ grant_type: 'refresh_token', refresh_token: t.refreshToken })
    .then((n) => {
      const next = { ...n, refreshToken: n.refreshToken ?? t.refreshToken }
      saveTokens(next)
      return next
    })
    .catch((e) => {
      saveTokens(undefined) // refresh caducado o revocado → volver a entrar
      throw e
    })
    .finally(() => (refreshing = undefined))
  return (await refreshing).accessToken
}

export function hasSession(): boolean {
  return !!loadTokens()
}

export function currentSub(): string | undefined {
  const t = loadTokens()
  return t ? jwtSub(t.accessToken) : undefined
}

export function logout(): void {
  saveTokens(undefined)
  const q = new URLSearchParams({ client_id: clientId!, logout_uri: redirectUriFor(location) })
  location.assign(`${domain}/logout?${q}`)
}
