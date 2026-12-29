import { describe, expect, it } from 'vitest'
import { CODE_LENGTH, codeTtl, coupleView, newCode, normalizeCode } from './coupleCore.ts'

describe('códigos de invitación', () => {
  it('genera códigos de 6 caracteres sin letras ambiguas', () => {
    const code = newCode((n) => Uint8Array.from({ length: n }, (_, i) => i * 37))
    expect(code).toHaveLength(CODE_LENGTH)
    expect(code).not.toMatch(/[01OIL]/)
    expect(normalizeCode(code)).toBe(code)
  })
  it('normaliza lo que teclea la pareja', () => {
    expect(normalizeCode('abc-234')).toBe('ABC234')
    expect(normalizeCode(' ab c2 34 ')).toBe('ABC234')
  })
  it('rechaza códigos mal formados', () => {
    expect(normalizeCode(undefined)).toBeUndefined()
    expect(normalizeCode('ABC23')).toBeUndefined()
    expect(normalizeCode('ABC2O4')).toBeUndefined() // O no existe en el alfabeto
    expect(normalizeCode(123456)).toBeUndefined()
  })
  it('caduca a los 7 días', () => {
    expect(codeTtl(new Date(0))).toBe(7 * 86400)
  })
})

describe('coupleView', () => {
  it('enseña el código solo mientras falta la pareja', () => {
    expect(coupleView('c1', { members: ['a'], code: 'ABC234' })).toEqual({ coupleId: 'c1', members: 1, code: 'ABC234' })
    expect(coupleView('c1', { members: ['a', 'b'], code: 'ABC234' })).toEqual({ coupleId: 'c1', members: 2 })
  })
})
