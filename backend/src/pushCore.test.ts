import { describe, expect, it } from 'vitest'
import {
  MAX_SUBS,
  addSub,
  atExpression,
  isCardRelease,
  isGone,
  parseCardId,
  parseSubscription,
  releaseNotice,
  releaseTime,
  removeSubs,
  scheduleName,
  userPushKey,
} from './pushCore.ts'

const keys = { p256dh: 'B' + 'a'.repeat(86), auth: 'x'.repeat(22) }
const fcm = 'https://fcm.googleapis.com/fcm/send/abc:def'

describe('parseSubscription', () => {
  it('acepta una suscripción de Chrome, Firefox y Safari', () => {
    for (const endpoint of [fcm, 'https://updates.push.services.mozilla.com/wpush/v2/x', 'https://web.push.apple.com/QK1']) {
      expect(parseSubscription({ endpoint, keys, expirationTime: null })).toEqual({ ok: true, sub: { endpoint, keys } })
    }
  })

  it('rechaza hosts que no son servicios de push (la Lambda no llama a URLs arbitrarias)', () => {
    for (const endpoint of [
      'https://evil.example.com/push',
      'http://fcm.googleapis.com/fcm/send/x',
      'https://fcm.googleapis.com:8443/x',
      'https://fcm.googleapis.com.evil.com/x',
      'no es url',
    ]) {
      expect(parseSubscription({ endpoint, keys }).ok).toBe(false)
    }
  })

  it('rechaza claves ausentes o mal formadas', () => {
    expect(parseSubscription({ endpoint: fcm }).ok).toBe(false)
    expect(parseSubscription({ endpoint: fcm, keys: { ...keys, auth: 'corta' } }).ok).toBe(false)
    expect(parseSubscription({ endpoint: fcm, keys: { ...keys, p256dh: '<script>'.repeat(11) } }).ok).toBe(false)
    expect(parseSubscription(null).ok).toBe(false)
  })
})

describe('lista de dispositivos', () => {
  const now = new Date('2026-12-30T10:00:00Z')

  it('renueva el mismo dispositivo sin duplicarlo y lo pone primero', () => {
    const a = { endpoint: fcm, keys }
    const b = { endpoint: 'https://web.push.apple.com/b', keys }
    const list = addSub(addSub(addSub(undefined, a, now), b, now), a, new Date('2026-12-31T00:00:00Z'))
    expect(list.map((s) => s.endpoint)).toEqual([a.endpoint, b.endpoint])
    expect(list[0].at).toBe('2026-12-31T00:00:00.000Z')
  })

  it('guarda como mucho MAX_SUBS y descarta el más antiguo', () => {
    let list = addSub(undefined, { endpoint: `${fcm}0`, keys }, now)
    for (let i = 1; i <= MAX_SUBS; i++) list = addSub(list, { endpoint: `${fcm}${i}`, keys }, now)
    expect(list).toHaveLength(MAX_SUBS)
    expect(list.some((s) => s.endpoint === `${fcm}0`)).toBe(false)
  })

  it('borra las suscripciones caducadas (404/410)', () => {
    const list = addSub(addSub(undefined, { endpoint: 'x', keys }, now), { endpoint: 'y', keys }, now)
    expect(removeSubs(list, ['x']).map((s) => s.endpoint)).toEqual(['y'])
    expect(isGone(410)).toBe(true)
    expect(isGone(404)).toBe(true)
    expect(isGone(429)).toBe(false)
  })

  it('clave en la fila del usuario', () => {
    expect(userPushKey('abc')).toEqual({ pk: 'USER#abc', sk: 'PUSH' })
  })
})

describe('programación', () => {
  const now = new Date('2026-12-30T10:00:00Z')

  it('nombre de schedule estable, único por pareja y dentro del límite de Scheduler', () => {
    const n = scheduleName('pareja-1', 'tarjeta-1')
    expect(n).toBe(scheduleName('pareja-1', 'tarjeta-1'))
    expect(n).not.toBe(scheduleName('pareja-2', 'tarjeta-1'))
    expect(n).toMatch(/^[0-9A-Za-z_.-]{1,64}$/)
  })

  it('ids de tarjeta: UUID sí, rutas raras no', () => {
    expect(parseCardId('6f1c2a4e-0b7d-4c55-9a3e-1f2b3c4d5e6f')).toBeDefined()
    expect(parseCardId('../x')).toBeUndefined()
    expect(parseCardId(42)).toBeUndefined()
  })

  it('hora futura: se respeta', () => {
    expect(releaseTime({ releaseAt: '2026-12-30T12:30:00.000Z' }, now)).toEqual({
      ok: true,
      at: new Date('2026-12-30T12:30:00.000Z'),
    })
  })

  it('para «ya» o hace un momento: en un minuto; vencida hace rato: sin aviso', () => {
    expect(releaseTime({ releaseAt: '2026-12-30T09:58:00Z' }, now)).toEqual({ ok: true, at: new Date('2026-12-30T10:01:00Z') })
    expect(releaseTime({ releaseAt: '2026-12-30T09:00:00Z' }, now)).toEqual({ ok: true, at: null })
  })

  it('rechaza horas no válidas o a más de un año', () => {
    expect(releaseTime({}, now).ok).toBe(false)
    expect(releaseTime({ releaseAt: 'mañana' }, now).ok).toBe(false)
    expect(releaseTime({ releaseAt: '2028-01-01T00:00:00Z' }, now).ok).toBe(false)
  })

  it('expresión at() en UTC sin milisegundos', () => {
    expect(atExpression(new Date('2026-12-30T12:30:45.678Z'))).toBe('at(2026-12-30T12:30:45)')
  })

  it('reconoce solo eventos de liberación bien formados', () => {
    const ev = { type: 'card-release', coupleId: 'c', cardId: 'k-1', senderSub: 's' }
    expect(isCardRelease(ev)).toBe(true)
    expect(isCardRelease({ ...ev, cardId: '../x' })).toBe(false)
    expect(isCardRelease({ routeKey: 'GET /couple' })).toBe(false)
    expect(isCardRelease(null)).toBe(false)
  })
})

describe('releaseNotice', () => {
  const cards = JSON.stringify([
    { id: 'k1', from: 'a', text: 'Algo muy íntimo', releaseAt: '2026-12-30T12:00:00Z' },
    { id: 'k2', from: 'b', text: 'Otra', releaseAt: '2026-12-30T12:00:00Z', seen: true },
  ])
  const couple = JSON.stringify({ a: 'Ana', b: 'Luis' })

  it('avisa con el nombre de quien la firma y NUNCA con el texto de la tarjeta', () => {
    const n = releaseNotice(cards, couple, 'k1')!
    expect(n.body).toBe('Tienes una sorpresa de Ana')
    expect(JSON.stringify(n)).not.toContain('íntimo')
    expect(n.tag).toBe('card-k1')
  })

  it('sin aviso si la tarjeta se borró o ya se vio', () => {
    expect(releaseNotice(cards, couple, 'nada')).toBeUndefined()
    expect(releaseNotice(cards, couple, 'k2')).toBeUndefined()
    expect(releaseNotice(undefined, couple, 'k1')).toBeUndefined()
    expect(releaseNotice('{roto', couple, 'k1')).toBeUndefined()
  })

  it('sin nombres guardados: «tu pareja»', () => {
    expect(releaseNotice(cards, undefined, 'k1')!.body).toBe('Tienes una sorpresa de tu pareja')
  })
})
