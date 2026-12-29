import { useEffect, useState, type ReactNode } from 'react'
import { authEnabled, currentSub, handleRedirect, hasSession, login } from './cognito'
import { store } from '../store/store'
import { uploadLocalData } from '../store/migrate'

type Phase = 'checking' | 'signedOut' | 'syncing' | 'ready'

/** Sin backend configurado deja pasar directamente (modo solo-dispositivo de siempre). */
export default function AuthGate({ children }: { children: ReactNode }) {
  const [phase, setPhase] = useState<Phase>(authEnabled ? 'checking' : 'ready')
  const [error, setError] = useState<string>()

  useEffect(() => {
    if (!authEnabled) return
    let alive = true
    ;(async () => {
      try {
        await handleRedirect()
        if (!hasSession()) return alive && setPhase('signedOut')
        setPhase('syncing')
        const sub = currentSub()
        if (sub) await uploadLocalData(store, sub)
        if (alive) setPhase('ready')
      } catch (e) {
        if (!alive) return
        setError((e as Error).message)
        setPhase(hasSession() ? 'ready' : 'signedOut')
      }
    })()
    return () => {
      alive = false
    }
  }, [])

  if (phase === 'ready') return <>{children}</>

  return (
    <div className="setup">
      <div className="logo" aria-hidden>
        <span />
        <span />
      </div>
      <h1>Sintonía</h1>
      {phase === 'signedOut' ? (
        <>
          <p className="muted">Entra con tu correo para compartir la app con tu pareja desde dos móviles.</p>
          <button className="primary" onClick={() => void login()}>
            Entrar
          </button>
          {error && <p className="err">{error}</p>}
          <p className="fine">
            Si ya usabas la app en este móvil, tus datos se subirán a tu cuenta la primera vez que entres. Contenido
            para adultos que participan de forma voluntaria.
          </p>
        </>
      ) : (
        <p className="muted">{phase === 'syncing' ? 'Sincronizando tus datos…' : 'Un momento…'}</p>
      )}
    </div>
  )
}
