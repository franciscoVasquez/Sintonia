import { describe, expect, it } from 'vitest'
import { base64UrlToBytes, isIos, pushState, wantsSchedule, type Env } from './pushState'

const base: Env = {
  apiEnabled: true,
  coupled: true,
  hasPush: true,
  ios: false,
  standalone: false,
  permission: 'default',
  subscribed: false,
}

describe('pushState', () => {
  it('sin backend o sin pareja no se ofrece', () => {
    expect(pushState({ ...base, apiEnabled: false })).toBe('unavailable')
    expect(pushState({ ...base, coupled: false })).toBe('unavailable')
  })

  it('en iPhone pide instalar la app antes que nada', () => {
    expect(pushState({ ...base, ios: true, hasPush: false })).toBe('needs-install')
    expect(pushState({ ...base, ios: true, standalone: true })).toBe('off')
  })

  it('permiso y suscripción', () => {
    expect(pushState({ ...base, hasPush: false })).toBe('unsupported')
    expect(pushState({ ...base, permission: 'denied' })).toBe('denied')
    expect(pushState({ ...base, permission: 'granted' })).toBe('off')
    expect(pushState({ ...base, permission: 'granted', subscribed: true })).toBe('on')
  })
})

describe('isIos', () => {
  it('iPhone e iPad (también el iPad que se presenta como Mac)', () => {
    expect(isIos('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X)', 5)).toBe(true)
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 5)).toBe(true)
    expect(isIos('Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)', 0)).toBe(false)
    expect(isIos('Mozilla/5.0 (Linux; Android 15)', 5)).toBe(false)
  })
})

describe('base64UrlToBytes', () => {
  it('decodifica base64url sin relleno', () => {
    expect([...base64UrlToBytes('AQID_-8')]).toEqual([1, 2, 3, 255, 239])
  })
})

describe('wantsSchedule', () => {
  const now = new Date('2026-12-30T10:00:00Z')
  it('futuras y recién vencidas sí; antiguas o inválidas no', () => {
    expect(wantsSchedule('2026-12-30T11:00:00Z', now)).toBe(true)
    expect(wantsSchedule('2026-12-30T09:58:00Z', now)).toBe(true)
    expect(wantsSchedule('2026-12-29T10:00:00Z', now)).toBe(false)
    expect(wantsSchedule('x', now)).toBe(false)
  })
})
