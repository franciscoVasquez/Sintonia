import { describe, expect, it } from 'vitest'
import { MAX_VALUE_BYTES, checkBody, itemKey, parseKey } from './kvCore.ts'

describe('parseKey', () => {
  it('acepta las claves del frontend', () => {
    expect(parseKey('levels')).toBe('levels')
    expect(parseKey('matrix%3Aenc')).toBe('matrix:enc')
  })
  it('rechaza claves vacías, raras o demasiado largas', () => {
    expect(parseKey(undefined)).toBeUndefined()
    expect(parseKey('')).toBeUndefined()
    expect(parseKey('a%2Fb')).toBeUndefined()
    expect(parseKey('%E0%A4%A')).toBeUndefined()
    expect(parseKey('x'.repeat(201))).toBeUndefined()
  })
})

describe('itemKey', () => {
  it('aísla cada clave bajo el sub del usuario', () => {
    expect(itemKey('abc', 'levels')).toEqual({ pk: 'USER#abc', sk: 'KV#levels' })
  })
})

describe('checkBody', () => {
  it('acepta JSON válido, también en base64', () => {
    expect(checkBody('{"a":1}')).toEqual({ ok: true, json: '{"a":1}' })
    expect(checkBody(Buffer.from('[1,2]').toString('base64'), true)).toEqual({ ok: true, json: '[1,2]' })
  })
  it('rechaza vacío, JSON roto y valores enormes', () => {
    expect(checkBody(undefined)).toMatchObject({ ok: false, status: 400 })
    expect(checkBody('{no')).toMatchObject({ ok: false, status: 400 })
    expect(checkBody(`"${'x'.repeat(MAX_VALUE_BYTES)}"`)).toMatchObject({ ok: false, status: 413 })
  })
})
