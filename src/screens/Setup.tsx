import { useState } from 'react'
import type { Couple } from '../state'
import { authEnabled } from '../auth/cognito'

export default function Setup({ onDone }: { onDone: (c: Couple) => void }) {
  const [a, setA] = useState('')
  const [b, setB] = useState('')
  const ok = a.trim() && b.trim()
  return (
    <div className="setup">
      <div className="logo" aria-hidden>
        <span />
        <span />
      </div>
      <h1>Sintonía</h1>
      <p className="muted">Rituales, juegos y un motor de deseos secretos para conectar en pareja.</p>
      <label>
        Primer miembro
        <input value={a} onChange={(e) => setA(e.target.value)} placeholder="Nombre" />
      </label>
      <label>
        Segundo miembro
        <input value={b} onChange={(e) => setB(e.target.value)} placeholder="Nombre" />
      </label>
      <button className="primary" disabled={!ok} onClick={() => onDone({ a: a.trim(), b: b.trim() })}>
        Empezar
      </button>
      <p className="fine">
        {authEnabled ? 'Se guarda en tu cuenta privada.' : 'Todo se guarda solo en este dispositivo.'} Contenido para adultos que participan de forma voluntaria; cualquiera
        puede parar en cualquier momento.
      </p>
    </div>
  )
}
