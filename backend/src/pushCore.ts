// Partes puras de los avisos push y los mazos programados. Sin AWS SDK.
//
// Modelo (tabla única):
//   USER#<sub>   PUSH   { subs: [{ endpoint, keys: { p256dh, auth }, at }] }   → un elemento por dispositivo
// EventBridge Scheduler: un schedule de un solo uso por tarjeta (grupo sintonia-cards) que invoca
// la Lambda con un CardReleaseEvent. El aviso NUNCA lleva el texto de la tarjeta: se ve en la
// pantalla de bloqueo.
import { createHash } from 'node:crypto'

export const userPushKey = (sub: string) => ({ pk: `USER#${sub}`, sk: 'PUSH' })

/** Máximo de dispositivos por usuario: al pasarse, se descarta el más antiguo. */
export const MAX_SUBS = 5

export interface PushSub {
  endpoint: string
  keys: { p256dh: string; auth: string }
  /** Última vez que este dispositivo se suscribió (ISO). */
  at: string
}

/**
 * Servicios de push de los navegadores. Solo se envía a estos hosts: la Lambda no hace
 * peticiones a URLs arbitrarias que alguien registre como «suscripción».
 */
const PUSH_HOSTS = [
  /^fcm\.googleapis\.com$/, // Chrome, Edge (Android y escritorio)
  /^android\.googleapis\.com$/,
  /^updates\.push\.services\.mozilla\.com$/, // Firefox
  /^[a-z0-9-]+\.push\.services\.mozilla\.com$/,
  /^web\.push\.apple\.com$/, // Safari / PWA en iPhone
  /^[a-z0-9-]+\.push\.apple\.com$/,
  /^[a-z0-9-]+\.notify\.windows\.com$/, // Edge en Windows
]

const B64URL = /^[A-Za-z0-9_-]+={0,2}$/

export type ParsedSub = { ok: true; sub: Omit<PushSub, 'at'> } | { ok: false; message: string }

/** Valida lo que manda el navegador (`PushSubscription.toJSON()`). */
export function parseSubscription(body: unknown): ParsedSub {
  const b = body as { endpoint?: unknown; keys?: { p256dh?: unknown; auth?: unknown } } | null
  const endpoint = b?.endpoint
  if (typeof endpoint !== 'string' || endpoint.length > 1024) return { ok: false, message: 'Suscripción no válida' }
  let url: URL
  try {
    url = new URL(endpoint)
  } catch {
    return { ok: false, message: 'Suscripción no válida' }
  }
  if (url.protocol !== 'https:' || url.port !== '' || !PUSH_HOSTS.some((re) => re.test(url.hostname)))
    return { ok: false, message: 'Servicio de avisos no admitido' }
  const p256dh = b?.keys?.p256dh
  const auth = b?.keys?.auth
  // p256dh: punto P-256 sin comprimir (65 bytes ≈ 87 caracteres); auth: 16 bytes ≈ 22.
  if (typeof p256dh !== 'string' || !B64URL.test(p256dh) || p256dh.length < 80 || p256dh.length > 100)
    return { ok: false, message: 'Suscripción no válida' }
  if (typeof auth !== 'string' || !B64URL.test(auth) || auth.length < 16 || auth.length > 32)
    return { ok: false, message: 'Suscripción no válida' }
  return { ok: true, sub: { endpoint, keys: { p256dh, auth } } }
}

/** Añade (o renueva) un dispositivo; el más reciente primero y como mucho MAX_SUBS. */
export function addSub(list: PushSub[] | undefined, sub: Omit<PushSub, 'at'>, now: Date): PushSub[] {
  const rest = (list ?? []).filter((s) => s.endpoint !== sub.endpoint)
  return [{ ...sub, at: now.toISOString() }, ...rest].slice(0, MAX_SUBS)
}

export function removeSubs(list: PushSub[] | undefined, endpoints: Iterable<string>): PushSub[] {
  const gone = new Set(endpoints)
  return (list ?? []).filter((s) => !gone.has(s.endpoint))
}

/** 404/410 del servicio de push: la suscripción ya no existe y se borra. */
export const isGone = (statusCode: unknown) => statusCode === 404 || statusCode === 410

// ── Mazos programados ────────────────────────────────────────────────────────

const CARD_ID = /^[A-Za-z0-9-]{1,64}$/
export const parseCardId = (raw: unknown) => (typeof raw === 'string' && CARD_ID.test(raw) ? raw : undefined)

/**
 * Nombre del schedule: único por pareja y tarjeta (los ids de tarjeta los crea el móvil) y dentro
 * del límite de 64 caracteres [0-9A-Za-z-_.] de Scheduler.
 */
export function scheduleName(coupleId: string, cardId: string): string {
  return `card-${createHash('sha256').update(`${coupleId}:${cardId}`).digest('hex').slice(0, 40)}`
}

/** Margen mínimo: Scheduler necesita una hora futura. */
export const MIN_LEAD_MS = 60_000
/** Tarjetas ya vencidas hace más de esto no se avisan (aparecen directamente en «Hoy»). */
export const PAST_GRACE_MS = 5 * 60_000
export const MAX_AHEAD_MS = 366 * 86_400_000

export type ParsedRelease = { ok: true; at: Date } | { ok: true; at: null } | { ok: false; message: string }

/**
 * Cuándo disparar el aviso. `at: null` → no hace falta (la tarjeta ya venció hace rato).
 * Una tarjeta para «ya» o con el reloj del móvil algo adelantado se avisa en un minuto.
 */
export function releaseTime(body: unknown, now: Date): ParsedRelease {
  const raw = (body as { releaseAt?: unknown } | null)?.releaseAt
  if (typeof raw !== 'string') return { ok: false, message: 'Falta la hora' }
  const t = Date.parse(raw)
  if (Number.isNaN(t)) return { ok: false, message: 'Hora no válida' }
  const n = now.getTime()
  if (t < n - PAST_GRACE_MS) return { ok: true, at: null }
  if (t > n + MAX_AHEAD_MS) return { ok: false, message: 'Demasiado lejos en el futuro' }
  return { ok: true, at: new Date(Math.max(t, n + MIN_LEAD_MS)) }
}

/** `at(yyyy-mm-ddThh:mm:ss)` en UTC, redondeado al segundo. */
export function atExpression(at: Date): string {
  return `at(${at.toISOString().slice(0, 19)})`
}

/** Lo que Scheduler entrega a la Lambda. Sin texto de la tarjeta ni nombres. */
export interface CardReleaseEvent {
  type: 'card-release'
  coupleId: string
  cardId: string
  /** Quien la programó: no se le avisa a sí mismo. */
  senderSub: string
}

export function isCardRelease(ev: unknown): ev is CardReleaseEvent {
  const e = ev as Partial<CardReleaseEvent> | null
  return (
    !!e &&
    e.type === 'card-release' &&
    typeof e.coupleId === 'string' &&
    typeof e.senderSub === 'string' &&
    parseCardId(e.cardId) !== undefined
  )
}

interface StoredCard {
  id?: unknown
  from?: unknown
  releaseAt?: unknown
  seen?: unknown
}

/**
 * Decide el aviso a partir de los datos compartidos (`cards` y `couple`) en el momento de
 * dispararse: si la tarjeta se borró o ya se vio, no se avisa. Devuelve solo lo que se puede
 * enseñar en una pantalla de bloqueo.
 */
export function releaseNotice(
  cardsJson: string | undefined,
  coupleJson: string | undefined,
  cardId: string,
): { title: string; body: string; tag: string; url: string } | undefined {
  let cards: StoredCard[]
  try {
    cards = cardsJson ? (JSON.parse(cardsJson) as StoredCard[]) : []
  } catch {
    return undefined
  }
  const card = Array.isArray(cards) ? cards.find((c) => c?.id === cardId) : undefined
  if (!card || card.seen) return undefined

  let names: { a?: unknown; b?: unknown } = {}
  try {
    names = coupleJson ? (JSON.parse(coupleJson) as typeof names) : {}
  } catch {
    // sin nombres: texto genérico
  }
  const raw = card.from === 'a' ? names?.a : card.from === 'b' ? names?.b : undefined
  const name = typeof raw === 'string' && raw.trim() ? raw.trim().slice(0, 40) : 'tu pareja'
  return { title: 'Sintonía', body: `Tienes una sorpresa de ${name}`, tag: `card-${cardId}`, url: './' }
}
