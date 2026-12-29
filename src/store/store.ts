import { authEnabled, getToken, login } from '../auth/cognito'

// Capa de datos intercambiable.
//  - Sin backend (VITE_API_URL vacío): LocalStore → localStorage del dispositivo.
//  - Con backend: ApiStore → API Gateway + Lambda + DynamoDB, con Cognito.
// Las pantallas solo ven KeyValueStore (vía usePersisted): no saben dónde se guarda cada clave.

export interface KeyValueStore {
  get<T>(key: string): Promise<T | undefined>
  set<T>(key: string, value: T): Promise<void>
  remove(key: string): Promise<void>
}

const PREFIX = 'sintonia:'

export class LocalStore implements KeyValueStore {
  async get<T>(key: string) {
    const raw = localStorage.getItem(PREFIX + key)
    return raw == null ? undefined : (JSON.parse(raw) as T)
  }
  async set<T>(key: string, value: T) {
    localStorage.setItem(PREFIX + key, JSON.stringify(value))
  }
  async remove(key: string) {
    localStorage.removeItem(PREFIX + key)
  }
}

/**
 * Claves de la pareja: con pareja emparejada se guardan en COUPLE#<id> y las ven los dos móviles.
 * La Matriz viaja cifrada con el PIN de cada uno (los «No» nunca salen en claro). Una clave que
 * no esté aquí es privada de cada usuario.
 */
export const SHARED_KEYS: ReadonlySet<string> = new Set(['couple', 'levels', 'prep', 'cards', 'matches', 'matrix', 'vault'])

export type Scope = 'user' | 'couple'

/** Ruta de la API para una clave. Pura (testeada). */
export function kvPath(key: string, coupled: boolean, force?: Scope): string {
  const scope: Scope = force ?? (coupled && SHARED_KEYS.has(key) ? 'couple' : 'user')
  return `${scope === 'couple' ? '/couple/kv/' : '/kv/'}${encodeURIComponent(key)}`
}

const apiUrl = import.meta.env.VITE_API_URL as string | undefined
export const apiEnabled = Boolean(apiUrl && authEnabled)

let coupled = false
/** Lo fija AuthGate al saber si el usuario tiene pareja. */
export function setCoupled(value: boolean) {
  coupled = value
}
export const isCoupled = () => coupled

/** Token de Cognito; si no hay sesión válida, manda a la pantalla de login. */
async function token() {
  try {
    return await getToken()
  } catch (e) {
    await login()
    throw e
  }
}

export class ApiError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

/** fetch autenticado contra la API. 404 → undefined; 401 → vuelve al login. */
export async function apiFetch<T>(path: string, method = 'GET', body?: unknown): Promise<T | undefined> {
  const res = await fetch(`${apiUrl}${path}`, {
    method,
    headers: { 'content-type': 'application/json', authorization: `Bearer ${await token()}` },
    body: body === undefined ? undefined : JSON.stringify(body),
  })
  if (res.status === 404 && method === 'GET') return undefined
  if (res.status === 401) {
    await login() // token rechazado (revocado o de otro pool): volver a entrar
    throw new ApiError(401, 'Sesión caducada')
  }
  if (!res.ok) {
    const msg = await res
      .json()
      .then((j: { message?: string }) => j.message)
      .catch(() => undefined)
    throw new ApiError(res.status, msg ?? `Error ${res.status}`)
  }
  return res.status === 204 ? undefined : ((await res.json()) as T)
}

export class ApiStore implements KeyValueStore {
  private scope?: Scope
  /** Sin `scope`: decide por clave (SHARED_KEYS y si hay pareja). */
  constructor(scope?: Scope) {
    this.scope = scope
  }
  async get<T>(key: string) {
    return apiFetch<T>(kvPath(key, coupled, this.scope))
  }
  async set<T>(key: string, value: T) {
    await apiFetch(kvPath(key, coupled, this.scope), 'PUT', value)
  }
  async remove(key: string) {
    await apiFetch(kvPath(key, coupled, this.scope), 'DELETE')
  }
}

export const store: KeyValueStore = apiEnabled ? new ApiStore() : new LocalStore()
