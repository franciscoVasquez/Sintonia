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
    // Con dos móviles, la pareja puede haber cambiado algo: recargar al volver a la app.
    const refresh = () => {
      if (document.visibilityState !== 'visible') return
      store.get<T>(key).then((v) => alive && v !== undefined && setValue(v)).catch(() => {})
    }
    document.addEventListener('visibilitychange', refresh)
    return () => {
      alive = false
      document.removeEventListener('visibilitychange', refresh)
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
