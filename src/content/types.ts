export type Element = 'tierra' | 'fuego' | 'agua'
export type Rating = 'yes' | 'no' | 'curious'
/** 1 = suave … 5 = máxima intensidad (requiere Modo Sintonía Alta) */
export type Intensity = 1 | 2 | 3 | 4 | 5

export interface Truth {
  id: string
  category: 'vulnerabilidad' | 'apreciacion'
  text: string
  intensity: Intensity
}

export interface Challenge {
  id: string
  element: Element
  title: string
  text: string
  minutes: number
  intensity: Intensity
}

export interface WeeklyStage {
  days: number[] // 0 = domingo … 6 = sábado
  name: string
  focus: string
  deep: boolean // true → contenido bloqueado hasta completar preparación o fin de semana
  prompts: string[]
}

export interface ExploreItem {
  id: string
  label: string
  description: string
}

export interface Experience {
  id: string
  title: string
  text: string
  intensity: Intensity
}

export interface Recipe {
  id: string
  title: string
  ingredients: string[]
  steps: string[]
}
