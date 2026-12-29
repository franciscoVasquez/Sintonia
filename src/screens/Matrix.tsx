import { useEffect, useState } from 'react'
import { useApp } from '../state'
import { exploreItems } from '../content/catalog'
import type { Rating } from '../content/types'
import { matches, positives } from '../logic/rules'
import { open, seal, type Sealed } from '../logic/vault'
import { usePersisted } from '../store/usePersisted'
import { apiEnabled, isCoupled } from '../store/store'
import { getMatrixStatus, submitMatrix, type MatrixStatus } from '../store/couple'

type Who = 'a' | 'b'
type Answers = Record<string, Rating>
type Mode = { kind: 'home' } | { kind: 'pin'; who: Who } | { kind: 'answer'; who: Who; pin: string; answers: Answers } | { kind: 'reveal' }

const opts: { v: Rating; label: string }[] = [
  { v: 'yes', label: 'Sí' },
  { v: 'curious', label: 'Curioso' },
  { v: 'no', label: 'No' },
]

/** Con pareja en dos móviles, el matching lo hace el servidor; si no, el modo de un solo móvil de siempre. */
export default function Matrix() {
  return apiEnabled && isCoupled() ? <MatrixShared /> : <MatrixLocal />
}

function MatrixLocal() {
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

type Wall = { ids: string[]; at: string } | null
type SharedMode =
  | { kind: 'home' }
  | { kind: 'pin' }
  | { kind: 'answer'; pin: string; answers: Answers; legacyWho?: Who }

/**
 * Modo pareja (dos móviles): cada uno responde en el suyo. Sus respuestas completas se guardan
 * cifradas con su PIN en su parte privada (`matrix-mine`); al servidor solo van los Sí/Curioso, y el
 * servidor escribe en el muro compartido (`matches`) únicamente las coincidencias.
 */
function MatrixShared() {
  const [mine, setMine] = usePersisted<Sealed | null>('matrix-mine', null)
  // Respuestas del modo de un móvil (cifradas, compartidas): se migran a `matrix-mine` y se quitan.
  const [legacy, setLegacy] = usePersisted<Partial<Record<Who, Sealed>>>('matrix', {})
  const [wall, setWall] = usePersisted<Wall>('matches', null)
  const [status, setStatus] = useState<MatrixStatus>()
  const [mode, setMode] = useState<SharedMode>({ kind: 'home' })
  const [pin, setPin] = useState('')
  const [err, setErr] = useState('')
  const [busy, setBusy] = useState(false)

  useEffect(() => {
    getMatrixStatus()
      .then(setStatus)
      .catch(() => {})
  }, [])

  if (mode.kind === 'pin') {
    return (
      <section className="stack">
        <div className="card">
          <p className="eyebrow">Tus respuestas</p>
          <p className="muted">
            {mine
              ? 'Introduce tu PIN para ver y cambiar tus respuestas.'
              : 'Elige un PIN de al menos 4 dígitos. Tus respuestas se guardan cifradas con él; tu pareja nunca las ve.'}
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
            <button className="ghost" onClick={() => (setPin(''), setErr(''), setMode({ kind: 'home' }))}>
              Cancelar
            </button>
            <button
              className="primary"
              disabled={pin.length < 4}
              onClick={async () => {
                let answers: Answers = {}
                let legacyWho: Who | undefined
                if (mine) {
                  const o = await open<Answers>(pin, mine)
                  if (!o) return setErr('PIN incorrecto')
                  answers = o
                } else {
                  // ¿Respondió antes en el modo de un móvil con este PIN? Recuperar esas respuestas.
                  for (const w of ['a', 'b'] as const) {
                    const o = legacy[w] && (await open<Answers>(pin, legacy[w]!))
                    if (o) {
                      answers = o
                      legacyWho = w
                      break
                    }
                  }
                }
                setMode({ kind: 'answer', pin, answers, legacyWho })
                setPin('')
                setErr('')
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
    const { answers } = mode
    const complete = exploreItems.every((i) => answers[i.id])
    return (
      <section className="stack">
        <p className="eyebrow center">Tus respuestas · solo tú las ves</p>
        {mode.legacyWho && <p className="fine">Hemos recuperado las respuestas que guardaste en este móvil.</p>}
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
        {err && <p className="err">{err}</p>}
        <button
          className="primary"
          disabled={!complete || busy}
          onClick={async () => {
            setBusy(true)
            setErr('')
            try {
              setMine(await seal(mode.pin, answers))
              const res = await submitMatrix(positives(answers)) // los «No» no salen del móvil
              setStatus(res)
              if (res.matches) setWall(res.matches)
              const who = mode.legacyWho
              if (who) setLegacy(({ [who]: _moved, ...rest }) => rest)
              setMode({ kind: 'home' })
            } catch (e) {
              setErr((e as Error).message)
            } finally {
              setBusy(false)
            }
          }}
        >
          {complete ? 'Guardar y enviar' : 'Responde todo para guardar'}
        </button>
      </section>
    )
  }

  const shown = exploreItems.filter((i) => wall?.ids.includes(i.id))
  const waiting = !status
    ? ''
    : !status.mineSubmitted
      ? 'Aún no has respondido.'
      : !status.partnerJoined
        ? 'Tu pareja aún no ha conectado su móvil.'
        : !status.partnerSubmitted
          ? 'Esperando las respuestas de tu pareja.'
          : 'Los dos habéis respondido: el muro está al día.'
  return (
    <section className="stack">
      <div className="card hero">
        <p className="eyebrow">Motor de coincidencias secretas</p>
        <p>
          Cada uno marca <b>Sí</b>, <b>No</b> o <b>Curioso</b> en su móvil. Solo aparece en el muro lo que los dos queréis.
          Los «No» nunca salen de tu móvil.
        </p>
      </div>
      <button className="primary" onClick={() => setMode({ kind: 'pin' })}>
        {status?.mineSubmitted ? '✓ Cambiar mis respuestas' : 'Responder'}
      </button>
      {waiting && <p className="muted">{waiting}</p>}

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
