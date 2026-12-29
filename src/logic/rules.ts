// Reglas de negocio puras (sin UI ni almacenamiento) → fáciles de testear
// y de portar tal cual a una Lambda cuando haya backend en AWS.
import type { Intensity, Rating } from '../content/types'

export interface Parity {
  level: Intensity
  highSync: boolean
}

/** Algoritmo de Paridad: manda el nivel más bajo; ambos a 5 → Modo Sintonía Alta. */
export function parity(a: number, b: number): Parity {
  const clamp = (n: number) => Math.min(5, Math.max(1, Math.round(n)))
  const ca = clamp(a)
  const cb = clamp(b)
  return { level: Math.min(ca, cb) as Intensity, highSync: ca === 5 && cb === 5 }
}

/** Un contenido es jugable si su intensidad cabe en el nivel; el 5 exige Sintonía Alta. */
export function allowed(intensity: Intensity, p: Parity): boolean {
  if (intensity === 5) return p.highSync
  return intensity <= p.level
}

export const PREP_REQUIRED = 2

/** Pausa Tántrica: lo profundo se desbloquea en fin de semana o tras N preparaciones. */
export function deepUnlocked(date: Date, prepDoneThisWeek: number): boolean {
  const d = date.getDay()
  const weekend = d === 5 || d === 6 || d === 0
  return weekend || prepDoneThisWeek >= PREP_REQUIRED
}

/** Clave ISO de semana (lunes como inicio) para contar preparaciones. */
export function weekKey(date: Date): string {
  const d = new Date(Date.UTC(date.getFullYear(), date.getMonth(), date.getDate()))
  const day = d.getUTCDay() || 7
  d.setUTCDate(d.getUTCDate() + 4 - day)
  const yearStart = new Date(Date.UTC(d.getUTCFullYear(), 0, 1))
  const week = Math.ceil(((d.getTime() - yearStart.getTime()) / 86400000 + 1) / 7)
  return `${d.getUTCFullYear()}-W${String(week).padStart(2, '0')}`
}

/** Motor de Coincidencias Secretas: solo se revela si ninguno dijo "No". */
export function isMatch(a?: Rating, b?: Rating): boolean {
  const ok = (r?: Rating) => r === 'yes' || r === 'curious'
  return ok(a) && ok(b)
}

/** Lo único que sale del móvil en el matching de servidor: las ideas con Sí o Curioso (nunca los «No»). */
export function positives(answers: Record<string, Rating>): string[] {
  return Object.keys(answers).filter((k) => isMatch(answers[k], answers[k]))
}

/** Coincidencias a partir de las listas de positivos de cada uno (lo que guarda el servidor). */
export function matchPositives(a: string[], b: string[]): string[] {
  const asRatings = (ids: string[]) => Object.fromEntries(ids.map((id) => [id, 'yes' as Rating]))
  return matches(asRatings(a), asRatings(b))
}

export function matches(
  a: Record<string, Rating>,
  b: Record<string, Rating>,
): string[] {
  return Object.keys(a).filter((k) => isMatch(a[k], b[k]))
}

export function pick<T>(list: T[], rnd: () => number = Math.random): T | undefined {
  if (list.length === 0) return undefined
  return list[Math.floor(rnd() * list.length)]
}
