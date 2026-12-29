import { describe, expect, it } from 'vitest'
import { allowed, deepUnlocked, isMatch, matchPositives, matches, parity, positives, weekKey } from './rules'

describe('parity', () => {
  it('usa el nivel más bajo', () => {
    expect(parity(5, 2)).toEqual({ level: 2, highSync: false })
  })
  it('activa Sintonía Alta solo con 5 y 5', () => {
    expect(parity(5, 5).highSync).toBe(true)
    expect(parity(5, 4).highSync).toBe(false)
  })
  it('intensidad 5 requiere Sintonía Alta', () => {
    expect(allowed(5, parity(5, 4))).toBe(false)
    expect(allowed(5, parity(5, 5))).toBe(true)
    expect(allowed(3, parity(3, 4))).toBe(true)
    expect(allowed(4, parity(3, 4))).toBe(false)
  })
})

describe('deepUnlocked', () => {
  it('se abre en fin de semana', () => {
    expect(deepUnlocked(new Date(2026, 11, 18), 0)).toBe(true) // viernes
  })
  it('entre semana requiere preparación', () => {
    const tue = new Date(2026, 11, 15)
    expect(deepUnlocked(tue, 1)).toBe(false)
    expect(deepUnlocked(tue, 2)).toBe(true)
  })
})

describe('motor de coincidencias', () => {
  it('Sí + Curioso = coincidencia; un No la oculta', () => {
    expect(isMatch('yes', 'curious')).toBe(true)
    expect(isMatch('curious', 'curious')).toBe(true)
    expect(isMatch('yes', 'no')).toBe(false)
    expect(isMatch('yes', undefined)).toBe(false)
  })
  it('reproduce la tabla del documento', () => {
    const a = { breath: 'yes', temp: 'curious', dom: 'yes', cata: 'yes' } as const
    const b = { breath: 'curious', temp: 'curious', dom: 'no', cata: 'yes' } as const
    expect(matches(a, b)).toEqual(['breath', 'temp', 'cata'])
  })
})

describe('weekKey', () => {
  it('agrupa lunes y domingo en la misma semana', () => {
    expect(weekKey(new Date(2026, 11, 14))).toBe(weekKey(new Date(2026, 11, 20)))
  })
})

describe('matching de servidor', () => {
  it('positives solo deja Sí y Curioso: los «No» no salen del móvil', () => {
    expect(positives({ a: 'yes', b: 'no', c: 'curious' }).sort()).toEqual(['a', 'c'])
  })
  it('matchPositives equivale a matches() sobre las respuestas completas', () => {
    const a = { x: 'yes', y: 'no', z: 'curious', w: 'yes' } as const
    const b = { x: 'curious', y: 'yes', z: 'curious', w: 'no' } as const
    expect(matchPositives(positives(a), positives(b)).sort()).toEqual(matches(a, b).sort())
  })
})
