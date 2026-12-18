// Capa de datos intercambiable.
//  - Fase 1 (GitHub Pages): LocalStore → localStorage del dispositivo.
//  - Fase 2 (AWS): ApiStore → API Gateway + Lambda + DynamoDB, con Cognito.
// La interfaz es asíncrona desde el principio para que el cambio no toque la UI.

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

/** Esqueleto para la fase AWS. Activar con VITE_API_URL en el build. */
export class ApiStore implements KeyValueStore {
  private baseUrl: string
  private token: () => Promise<string>
  constructor(baseUrl: string, token: () => Promise<string>) {
    this.baseUrl = baseUrl
    this.token = token
  }
  private async req(method: string, key: string, body?: unknown) {
    const res = await fetch(`${this.baseUrl}/kv/${encodeURIComponent(key)}`, {
      method,
      headers: { 'content-type': 'application/json', authorization: `Bearer ${await this.token()}` },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
    if (res.status === 404) return undefined
    if (!res.ok) throw new Error(`API ${res.status}`)
    return res.status === 204 ? undefined : res.json()
  }
  async get<T>(key: string) {
    return (await this.req('GET', key)) as T | undefined
  }
  async set<T>(key: string, value: T) {
    await this.req('PUT', key, value)
  }
  async remove(key: string) {
    await this.req('DELETE', key)
  }
}

const apiUrl = import.meta.env.VITE_API_URL as string | undefined

export const store: KeyValueStore = apiUrl
  ? new ApiStore(apiUrl, async () => '') // TODO fase AWS: token de Cognito
  : new LocalStore()
