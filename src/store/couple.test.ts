import { describe, expect, it } from 'vitest'
import { mergeIntoCouple } from './couple'
import { SHARED_KEYS, kvPath, type KeyValueStore } from './store'

class Mem implements KeyValueStore {
  data = new Map<string, unknown>()
  async get<T>(k: string) {
    return this.data.get(k) as T | undefined
  }
  async set<T>(k: string, v: T) {
    this.data.set(k, v)
  }
  async remove(k: string) {
    this.data.delete(k)
  }
}

describe('kvPath', () => {
  it('sin pareja, todo va a los datos del usuario', () => {
    expect(kvPath('levels', false)).toBe('/kv/levels')
  })
  it('con pareja, las claves compartidas van a la pareja y el resto sigue siendo privado', () => {
    expect(kvPath('levels', true)).toBe('/couple/kv/levels')
    expect(kvPath('matrix', true)).toBe('/couple/kv/matrix')
    expect(kvPath('algo-privado', true)).toBe('/kv/algo-privado')
  })
  it('se puede forzar el ámbito (para la fusión)', () => {
    expect(kvPath('levels', true, 'user')).toBe('/kv/levels')
    expect(kvPath('levels', false, 'couple')).toBe('/couple/kv/levels')
  })
  it('comparte todas las claves que usan hoy las pantallas', () => {
    expect([...SHARED_KEYS].sort()).toEqual(['cards', 'couple', 'levels', 'matches', 'matrix', 'prep', 'vault'])
  })
})

describe('mergeIntoCouple', () => {
  it('copia lo mío solo donde la pareja no tiene nada', async () => {
    const user = new Mem()
    const couple = new Mem()
    user.data.set('couple', { a: 'A', b: 'B' })
    user.data.set('levels', { a: 5, b: 5 })
    couple.data.set('levels', { a: 2, b: 3 })

    expect(await mergeIntoCouple(user, couple, ['couple', 'levels', 'prep'])).toBe(1)
    expect(couple.data.get('couple')).toEqual({ a: 'A', b: 'B' })
    expect(couple.data.get('levels')).toEqual({ a: 2, b: 3 }) // no pisa
    expect(couple.data.has('prep')).toBe(false)
    expect(user.data.get('levels')).toEqual({ a: 5, b: 5 }) // no borra
  })
})
