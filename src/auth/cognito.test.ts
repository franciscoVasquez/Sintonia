import { describe, expect, it } from 'vitest'
import { authorizeUrl, base64url, isFresh, jwtSub, pkceChallenge, redirectUriFor } from './cognito'

describe('redirectUriFor', () => {
  it('coincide con las callback URLs de Cognito', () => {
    expect(redirectUriFor({ origin: 'https://franciscovasquez.github.io', pathname: '/Sintonia/' })).toBe(
      'https://franciscovasquez.github.io/Sintonia/',
    )
    expect(redirectUriFor({ origin: 'https://franciscovasquez.github.io', pathname: '/Sintonia/index.html' })).toBe(
      'https://franciscovasquez.github.io/Sintonia/',
    )
    expect(redirectUriFor({ origin: 'https://franciscovasquez.github.io', pathname: '/Sintonia' })).toBe(
      'https://franciscovasquez.github.io/Sintonia/',
    )
    expect(redirectUriFor({ origin: 'http://localhost:5173', pathname: '/' })).toBe('http://localhost:5173/')
  })
})

describe('PKCE', () => {
  it('calcula el challenge S256 = base64url(sha256(verifier))', async () => {
    const verifier = 'dBjftJeZ4CVP-mB92K27uhbUJU1p1r7wW1gFWFOEjXk'
    // Valor de referencia calculado aparte con node:crypto (sha256 → base64url).
    expect(await pkceChallenge(verifier)).toBe('bwWFMyPfdG9qreDhH2lmftFx_dFeLDalzcT1gb_j68g')
  })
  it('base64url sin relleno', () => {
    expect(base64url(new Uint8Array([251, 255]))).toBe('-_8')
  })
  it('authorizeUrl lleva code + PKCE', () => {
    const u = new URL(
      authorizeUrl({ domain: 'https://x.auth.eu-south-2.amazoncognito.com', clientId: 'c', redirectUri: 'http://localhost:5173/', state: 's', challenge: 'h' }),
    )
    expect(u.pathname).toBe('/oauth2/authorize')
    expect(Object.fromEntries(u.searchParams)).toMatchObject({
      response_type: 'code',
      client_id: 'c',
      code_challenge_method: 'S256',
      code_challenge: 'h',
      state: 's',
      lang: 'es',
    })
  })
})

describe('tokens', () => {
  it('isFresh deja margen de 60 s', () => {
    expect(isFresh(undefined)).toBe(false)
    expect(isFresh({ accessToken: 'a', expiresAt: 1_000_000 }, 1_000_000 - 30_000)).toBe(false)
    expect(isFresh({ accessToken: 'a', expiresAt: 1_000_000 }, 1_000_000 - 120_000)).toBe(true)
  })
  it('jwtSub lee el sub', () => {
    const payload = btoa(JSON.stringify({ sub: 'abc-123' })).replace(/=+$/, '')
    expect(jwtSub(`h.${payload}.s`)).toBe('abc-123')
    expect(jwtSub('basura')).toBeUndefined()
  })
})
