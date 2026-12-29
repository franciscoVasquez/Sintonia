// Emparejamiento: un miembro crea la pareja y comparte un código; el otro se une con él.
import { ApiStore, SHARED_KEYS, apiFetch, type KeyValueStore } from './store'

export interface CoupleInfo {
  coupleId: string
  members: number
  /** Código de invitación, mientras falta la pareja. */
  code?: string
}

export const getCouple = () => apiFetch<CoupleInfo>('/couple')
export const createCouple = async () => (await apiFetch<CoupleInfo>('/couples', 'POST', {}))!
export const joinCouple = async (code: string) => (await apiFetch<CoupleInfo>('/couples/join', 'POST', { code }))!

/**
 * Lleva a la pareja los datos que ya tenía este usuario, solo en las claves que la pareja aún no
 * tiene: nunca pisa lo que haya subido el otro. No borra nada de la cuenta del usuario.
 */
export async function mergeIntoCouple(
  user: KeyValueStore = new ApiStore('user'),
  couple: KeyValueStore = new ApiStore('couple'),
  keys: Iterable<string> = SHARED_KEYS,
): Promise<number> {
  let copied = 0
  for (const key of keys) {
    if ((await couple.get(key)) !== undefined) continue
    const mine = await user.get(key)
    if (mine === undefined) continue
    await couple.set(key, mine)
    copied++
  }
  return copied
}

export interface MatrixStatus {
  mineSubmitted: boolean
  partnerSubmitted: boolean
  partnerJoined: boolean
  /** Solo cuando ya han respondido los dos: el muro recalculado. */
  matches?: { ids: string[]; at: string }
}

export const getMatrixStatus = () => apiFetch<MatrixStatus>('/couple/matrix')
/** Envía solo los Sí/Curioso: los «No» no salen del móvil. */
export const submitMatrix = async (positives: string[]) =>
  (await apiFetch<MatrixStatus>('/couple/matrix', 'PUT', { positives }))!
