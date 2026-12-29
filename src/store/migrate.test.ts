import { describe, expect, it } from 'vitest'
import { uploadLocalData } from './migrate'
import type { KeyValueStore } from './store'

class MemStorage implements Storage {
  private m = new Map<string, string>()
  get length() {
    return this.m.size
  }
  clear() {
    this.m.clear()
  }
  getItem(k: string) {
    return this.m.get(k) ?? null
  }
  key(i: number) {
    return [...this.m.keys()][i] ?? null
  }
  removeItem(k: string) {
    this.m.delete(k)
  }
  setItem(k: string, v: string) {
    this.m.set(k, v)
  }
}

class MemApi implements KeyValueStore {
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

describe('uploadLocalData', () => {
  it('sube solo las claves sintonia:* que la API aún no tiene, sin borrar nada local', async () => {
    const s = new MemStorage()
    s.setItem('sintonia:couple', '{"a":"A","b":"B"}')
    s.setItem('sintonia:levels', '{"a":4,"b":2}')
    s.setItem('sintonia-auth', '{"accessToken":"x"}')
    s.setItem('otra-app', '1')
    const api = new MemApi()
    api.data.set('levels', { a: 1, b: 1 })

    expect(await uploadLocalData(api, 'u1', s)).toBe(1)
    expect(api.data.get('couple')).toEqual({ a: 'A', b: 'B' })
    expect(api.data.get('levels')).toEqual({ a: 1, b: 1 })
    expect(api.data.has('auth')).toBe(false)
    expect(s.getItem('sintonia:couple')).not.toBeNull()
  })

  it('no repite la subida para el mismo usuario', async () => {
    const s = new MemStorage()
    s.setItem('sintonia:prep', '{}')
    const api = new MemApi()
    expect(await uploadLocalData(api, 'u1', s)).toBe(1)
    api.data.clear()
    expect(await uploadLocalData(api, 'u1', s)).toBe(0)
    expect(await uploadLocalData(api, 'u2', s)).toBe(1)
  })
})
