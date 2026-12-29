import { describe, expect, it } from 'vitest'
import { parsePositives, wall } from './matrixCore.ts'

describe('parsePositives', () => {
  it('acepta ids del catálogo, quita duplicados y ordena', () => {
    expect(parsePositives({ positives: ['temperature_play', 'tantric_breathwork', 'temperature_play'] })).toEqual({
      ok: true,
      positives: ['tantric_breathwork', 'temperature_play'],
    })
    expect(parsePositives({ positives: [] })).toEqual({ ok: true, positives: [] })
  })
  it('rechaza lo que no sea una lista de ids', () => {
    expect(parsePositives(null)).toMatchObject({ ok: false })
    expect(parsePositives({ positives: 'x' })).toMatchObject({ ok: false })
    expect(parsePositives({ positives: ['<script>'] })).toMatchObject({ ok: false })
    expect(parsePositives({ positives: Array(501).fill('a') })).toMatchObject({ ok: false })
  })
})

describe('wall', () => {
  it('solo revela lo que los dos marcaron en positivo', () => {
    expect(wall(['a', 'b', 'c'], ['c', 'a', 'd'], new Date(0))).toEqual({ ids: ['a', 'c'], at: '1970-01-01T00:00:00.000Z' })
    expect(wall(['a'], [], new Date(0)).ids).toEqual([])
  })
})
