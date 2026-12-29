// Matching de la Matriz en servidor. Cada miembro envía SOLO sus positivos (ideas con Sí o Curioso):
// los «No» no salen del móvil. El servidor guarda esa lista en USER#<sub> (nunca la devuelve a la
// pareja) y, cuando han respondido los dos, escribe solo la intersección en el muro compartido.
import { matchPositives } from '../../src/logic/rules.ts'

const ID_RE = /^[a-z0-9_-]{1,64}$/
export const MAX_ITEMS = 500

export const userMatrixKey = (sub: string) => ({ pk: `USER#${sub}`, sk: 'MATRIX' })

export type Parsed = { ok: true; positives: string[] } | { ok: false; message: string }

export function parsePositives(body: unknown): Parsed {
  const list = (body as { positives?: unknown } | null)?.positives
  if (!Array.isArray(list)) return { ok: false, message: 'Faltan las respuestas' }
  if (list.length > MAX_ITEMS) return { ok: false, message: 'Demasiadas respuestas' }
  const ids = new Set<string>()
  for (const id of list) {
    if (typeof id !== 'string' || !ID_RE.test(id)) return { ok: false, message: 'Respuesta no válida' }
    ids.add(id)
  }
  return { ok: true, positives: [...ids].sort() }
}

/** Muro con el mismo formato que la clave compartida `matches` del frontend. */
export function wall(a: string[], b: string[], now: Date) {
  return { ids: matchPositives(a, b).sort(), at: now.toISOString() }
}
