// Partes puras de la Lambda /kv/{key}: validación y claves. Sin AWS SDK → testeables con Vitest.

/** Mismas claves que usa usePersisted en el frontend (sin el prefijo `sintonia:`). */
const KEY_RE = /^[A-Za-z0-9._:-]{1,200}$/

/** Por debajo del límite de 400 KB por ítem de DynamoDB, con margen para pk/sk/atributos. */
export const MAX_VALUE_BYTES = 350 * 1024

export function parseKey(raw: string | undefined): string | undefined {
  if (raw == null) return undefined
  let key: string
  try {
    key = decodeURIComponent(raw)
  } catch {
    return undefined
  }
  return KEY_RE.test(key) ? key : undefined
}

/** El pk sale SIEMPRE del `sub` del JWT: nadie puede leer ni escribir las claves de otro. */
export function itemKey(sub: string, key: string) {
  return { pk: `USER#${sub}`, sk: `KV#${key}` }
}

export type BodyCheck = { ok: true; json: string } | { ok: false; status: number; message: string }

/** Valida que el cuerpo es JSON y cabe en un ítem. Se guarda como texto para no depender de tipos de DynamoDB. */
export function checkBody(body: string | undefined, isBase64Encoded = false): BodyCheck {
  if (body == null || body === '') return { ok: false, status: 400, message: 'Cuerpo vacío' }
  const text = isBase64Encoded ? Buffer.from(body, 'base64').toString('utf8') : body
  if (Buffer.byteLength(text, 'utf8') > MAX_VALUE_BYTES) {
    return { ok: false, status: 413, message: 'Valor demasiado grande' }
  }
  try {
    JSON.parse(text)
  } catch {
    return { ok: false, status: 400, message: 'JSON no válido' }
  }
  return { ok: true, json: text }
}
