import { describe, expect, it } from 'vitest'
import { challenges, truths } from './catalog'

describe('catálogo', () => {
  it('no repite ids', () => {
    const ids = [...challenges, ...truths].map((x) => x.id)
    expect(new Set(ids).size).toBe(ids.length)
  })

  it('cada elemento tiene retos suaves (nivel 1-2) para cualquier pareja', () => {
    for (const el of ['tierra', 'fuego', 'agua'] as const) {
      expect(challenges.some((c) => c.element === el && c.intensity <= 2)).toBe(true)
    }
  })
})
