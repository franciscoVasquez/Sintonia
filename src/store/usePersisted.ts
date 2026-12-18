import { useCallback, useEffect, useState } from 'react'
import { store } from './store'

/** Estado de React respaldado por la capa de datos (local hoy, AWS mañana). */
export function usePersisted<T>(key: string, initial: T) {
  const [value, setValue] = useState<T>(initial)
  const [ready, setReady] = useState(false)

  useEffect(() => {
    let alive = true
    store.get<T>(key).then((v) => {
      if (!alive) return
      if (v !== undefined) setValue(v)
      setReady(true)
    })
    return () => {
      alive = false
    }
  }, [key])

  const update = useCallback(
    (next: T | ((prev: T) => T)) => {
      setValue((prev) => {
        const v = typeof next === 'function' ? (next as (p: T) => T)(prev) : next
        void store.set(key, v)
        return v
      })
    },
    [key],
  )

  return [value, update, ready] as const
}
