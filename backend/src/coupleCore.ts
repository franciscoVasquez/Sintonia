// Partes puras del emparejamiento: claves de DynamoDB y códigos de invitación. Sin AWS SDK.
//
// Modelo (tabla única):
//   USER#<sub>      COUPLE   { coupleId }                      → a qué pareja pertenezco
//   COUPLE#<id>     META     { members: [sub], code, createdAt }
//   CODE#<code>     CODE     { coupleId, ttl }                  → invitación (caduca por TTL)
//   COUPLE#<id>     KV#<k>   { data }                           → datos compartidos

/** Sin 0/O, 1/I/L: se dicta y se copia sin errores. */
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789'
export const CODE_LENGTH = 6
export const CODE_TTL_DAYS = 7
export const MAX_MEMBERS = 2

export function newCode(random: (n: number) => Uint8Array): string {
  const bytes = random(CODE_LENGTH)
  let code = ''
  // 256 % 31 ≠ 0 → un sesgo mínimo, irrelevante para un código de un solo uso que caduca.
  for (const b of bytes) code += ALPHABET[b % ALPHABET.length]
  return code
}

/** Acepta minúsculas, espacios y guiones ("abc-234" → "ABC234"). */
export function normalizeCode(raw: unknown): string | undefined {
  if (typeof raw !== 'string') return undefined
  const code = raw.toUpperCase().replace(/[\s-]/g, '')
  if (code.length !== CODE_LENGTH) return undefined
  for (const ch of code) if (!ALPHABET.includes(ch)) return undefined
  return code
}

export const userCoupleKey = (sub: string) => ({ pk: `USER#${sub}`, sk: 'COUPLE' })
export const coupleMetaKey = (coupleId: string) => ({ pk: `COUPLE#${coupleId}`, sk: 'META' })
export const codeKey = (code: string) => ({ pk: `CODE#${code}`, sk: 'CODE' })
export const coupleKvKey = (coupleId: string, key: string) => ({ pk: `COUPLE#${coupleId}`, sk: `KV#${key}` })

export function codeTtl(now: Date): number {
  return Math.floor(now.getTime() / 1000) + CODE_TTL_DAYS * 86400
}

export interface CoupleView {
  coupleId: string
  members: number
  /** Solo mientras falta la pareja: para volver a enseñarlo. */
  code?: string
}

export function coupleView(coupleId: string, meta: { members?: string[]; code?: string } | undefined): CoupleView {
  const members = meta?.members?.length ?? 0
  return { coupleId, members, ...(members < MAX_MEMBERS && meta?.code ? { code: meta.code } : {}) }
}
