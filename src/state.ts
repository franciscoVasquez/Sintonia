import { createContext, useContext } from 'react'
import type { Parity } from './logic/rules'

export interface Couple {
  a: string
  b: string
}

export interface CustomCard {
  id: string
  from: 'a' | 'b'
  text: string
  releaseAt: string // ISO
  seen?: boolean
}

export interface AppCtx {
  couple: Couple
  levels: { a: number; b: number }
  setLevels: (l: { a: number; b: number }) => void
  parity: Parity
  unlocked: boolean
  prepDone: number
  markPrep: (promptId: string) => void
  donePrompts: string[]
}

export const Ctx = createContext<AppCtx>(null as never)
export const useApp = () => useContext(Ctx)
