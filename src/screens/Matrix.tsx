import { useState } from 'react'
import { useApp } from '../state'
import { exploreItems } from '../content/catalog'
import type { Rating } from '../content/types'
import { matches } from '../logic/rules'
import { open, seal, type Sealed } from '../logic/vault'
import { usePersisted } from '../store/usePersisted'

type Who = 'a' | 'b'
type Answers = Record<string, Rating>
type Mode = { kind: 'home' } | { kind: 'pin'; who: Who } | { kind: 'answer'; who: Who; pin: string; answers: Answers } | { kind: 'reveal' }

const opts: { v: Rating; label: string }[] = [
  { v: 'yes', label: 'Sí' },
  { v: 'curious', label: 'Curioso' },
  { v: 'no', label: 'No' },
]

export default function Matrix() {
  const { couple } = useApp()
  const [sealed, setSealed] = usePersisted<Partial<Record<Who, Sealed>>>('matrix', {})
  const [wall, setWall] = usePersisted<{ ids: string[]; at: string } | null>('matches', null)
  const [mode, setMode] = useState<Mode>({ kind: 'home' })
  const [pin, setPin] = useState('')
  const [pin2, setPin2] = useState('')
  const [err, setErr] = useState('')

  const reset = () => {
    setPin('')
    setPin2('')
    setErr('')
  }

  if (mode.kind === 'pin') {
    const who = mode.who
    const existing = sealed[who]
    return (
      <section className="stack">
        <div className="card">
          <p className="eyebrow">Turno privado</p>
          <h3>{couple[who]}</h3>
          <p className="muted">
            {existing
              ? 'Introduce tu PIN para editar tus respuestas.'
              : 'Elige un PIN de al menos 4 dígitos. Tus respuestas se cifran con él: tu pareja no podrá verlas.'}
          </p>
          <input
            className="pin"
            type="password"
            inputMode="numeric"
            autoComplete="off"
            value={pin}
            onChange={(e) => setPin(e.target.value)}
            placeholder="PIN"
          />
          {err && <p className="err">{err}</p>}
          <div className="btnrow">
            <button className="ghost" onClick={() => (reset(), setMode({ kind: 'home' }))}>
              Cancelar
            </button>
            <button
              className="primary"
              disabled={pin.length < 4}
              onClick={async () => {
                let answers: Answers = {}
                if (existing) {
                  const o = await open<Answers>(pin, existing)
                  if (!o) return setErr('PIN incorrecto')
                  answers = o
                }
                setMode({ kind: 'answer', who, pin, answers })
                reset()
              }}
            >
              Continuar
            </button>
          </div>
        </div>
      </section>
    )
  }

  if (mode.kind === 'answer') {
    const { who, answers } = mode
    const complete = exploreItems.every((i) => answers[i.id])
    return (
      <section className="stack">
        <p className="eyebrow center">Respuestas de {couple[who]} · solo tú las ves</p>
        {exploreItems.map((i) => (
          <div key={i.id} className="card item">
            <h3>{i.label}</h3>
            <p className="muted">{i.description}</p>
            <div className="seg">
              {opts.map((o) => (
                <button
                  key={o.v}
                  className={answers[i.id] === o.v ? `on ${o.v}` : ''}
                  onClick={() => setMode({ ...mode, answers: { ...answers, [i.id]: o.v } })}
                >
                  {o.label}
                </button>
              ))}
            </div>
          </div>
        ))}
        <button
          className="primary"
          disabled={!complete}
          onClick={async () => {
            const s = await seal(mode.pin, answers)
            setSealed((prev) => ({ ...prev, [who]: s }))
            setWall(null) // las respuestas cambiaron: hay que volver a revelar
            setMode({ kind: 'home' })
          }}
        >
          {complete ? 'Guardar y cifrar' : 'Responde todo para guardar'}
        </button>
      </section>
    )
  }

  if (mode.kind === 'reveal') {
    return (
      <section className="stack">
        <div className="card">
          <p className="eyebrow">Revelación conjunta</p>
          <p className="muted">Cada uno introduce su PIN. Solo se mostrará lo que ambos hayáis marcado Sí o Curioso.</p>
          <label>
            PIN de {couple.a}
            <input className="pin" type="password" inputMode="numeric" value={pin} onChange={(e) => setPin(e.target.value)} />
          </label>
          <label>
            PIN de {couple.b}
            <input className="pin" type="password" inputMode="numeric" value={pin2} onChange={(e) => setPin2(e.target.value)} />
          </label>
          {err && <p className="err">{err}</p>}
          <div className="btnrow">
            <button className="ghost" onClick={() => (reset(), setMode({ kind: 'home' }))}>
              Cancelar
            </button>
            <button
              className="primary"
              onClick={async () => {
                const a = await open<Answers>(pin, sealed.a!)
                const b = await open<Answers>(pin2, sealed.b!)
                if (!a || !b) return setErr('Algún PIN no es correcto')
                // Solo persistimos las coincidencias, nunca los "No".
                setWall({ ids: matches(a, b), at: new Date().toISOString() })
                reset()
                setMode({ kind: 'home' })
              }}
            >
              Revelar
            </button>
          </div>
        </div>
      </section>
    )
  }

  const both = sealed.a && sealed.b
  const shown = exploreItems.filter((i) => wall?.ids.includes(i.id))
  return (
    <section className="stack">
      <div className="card hero">
        <p className="eyebrow">Motor de coincidencias secretas</p>
        <p>
          Cada uno marca <b>Sí</b>, <b>No</b> o <b>Curioso</b> en privado. Una idea solo aparece en el muro si ninguno
          ha dicho que no. Los «No» nunca se revelan.
        </p>
      </div>
      <div className="btnrow">
        {(['a', 'b'] as const).map((w) => (
          <button key={w} onClick={() => setMode({ kind: 'pin', who: w })}>
            {sealed[w] ? '✓ ' : ''}
            {couple[w]}
          </button>
        ))}
      </div>
      <button className="primary" disabled={!both} onClick={() => setMode({ kind: 'reveal' })}>
        {both ? 'Revelar coincidencias' : 'Faltan respuestas'}
      </button>

      {wall && (
        <>
          <h2>Muro compartido</h2>
          {shown.length === 0 && <p className="muted">Aún no hay coincidencias. ¡Probad a actualizar vuestras respuestas!</p>}
          {shown.map((i) => (
            <div key={i.id} className="card match">
              <h3>♡ {i.label}</h3>
              <p className="muted">{i.description}</p>
            </div>
          ))}
        </>
      )}
    </section>
  )
}
