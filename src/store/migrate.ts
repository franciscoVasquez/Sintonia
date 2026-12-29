// Primera vez que alguien entra con cuenta: sube lo que ya tenía en este móvil (claves `sintonia:*`)
// para no perder datos reales. No borra nada del localStorage y nunca pisa datos que ya estén en la API.
// Las respuestas de la Matriz viajan tal cual se guardan: cifradas con el PIN.
import type { KeyValueStore } from './store'

const PREFIX = 'sintonia:'
const flagKey = (sub: string) => `sintonia-migrated:${sub}`

export function localKeys(storage: Storage): string[] {
  const keys: string[] = []
  for (let i = 0; i < storage.length; i++) {
    const k = storage.key(i)
    if (k?.startsWith(PREFIX)) keys.push(k.slice(PREFIX.length))
  }
  return keys
}

/** Devuelve cuántas claves se han subido. Idempotente gracias a la marca por usuario. */
export async function uploadLocalData(
  api: KeyValueStore,
  sub: string,
  storage: Storage = localStorage,
): Promise<number> {
  if (storage.getItem(flagKey(sub))) return 0
  let uploaded = 0
  for (const key of localKeys(storage)) {
    const raw = storage.getItem(PREFIX + key)
    if (raw == null) continue
    if ((await api.get(key)) !== undefined) continue // la API manda
    await api.set(key, JSON.parse(raw))
    uploaded++
  }
  storage.setItem(flagKey(sub), new Date().toISOString())
  return uploaded
}
