import { useState } from 'react'
import { createCouple, joinCouple, mergeIntoCouple, type CoupleInfo } from '../store/couple'

/** Pantalla tras el login: crear la pareja (y compartir el código) o unirse con un código. */
export default function Pairing({
  info,
  onPaired,
  onSkip,
}: {
  info?: CoupleInfo
  onPaired: (info: CoupleInfo) => void
  onSkip: () => void
}) {
  const [created, setCreated] = useState<CoupleInfo | undefined>(info)
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState('')

  const run = async (fn: () => Promise<void>) => {
    setBusy(true)
    setErr('')
    try {
      await fn()
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }

  // Ya creada: enseñar el código hasta que la pareja se una (o seguir sin esperar).
  if (created) {
    return (
      <div className="setup">
        <Logo />
        <h1>Tu código</h1>
        <p className="muted">Pásale este código a tu pareja. Lo introducirá al entrar en Sintonía desde su móvil.</p>
        <p className="big" style={{ letterSpacing: '.3em', fontSize: '2.2rem', color: 'var(--gold)' }}>
          {created.code}
        </p>
        <button
          onClick={() => {
            if (created.code) void navigator.clipboard?.writeText(created.code)
          }}
        >
          Copiar código
        </button>
        <button className="primary" onClick={() => onPaired(created)}>
          Continuar
        </button>
        <p className="fine">El código caduca en 7 días y solo sirve una vez. Lo que hagáis se verá en los dos móviles.</p>
      </div>
    )
  }

  return (
    <div className="setup">
      <Logo />
      <h1>Conectad vuestros móviles</h1>
      <p className="muted">Uno crea la pareja y comparte su código; el otro lo introduce aquí.</p>
      <button
        className="primary"
        disabled={busy}
        onClick={() =>
          run(async () => {
            const c = await createCouple()
            await mergeIntoCouple() // lo que ya tenía este móvil pasa a ser de los dos
            setCreated(c)
          })
        }
      >
        Crear código para mi pareja
      </button>
      <label>
        Tengo un código
        <input
          value={code}
          onChange={(e) => setCode(e.target.value.toUpperCase())}
          placeholder="ABC234"
          autoCapitalize="characters"
          autoComplete="off"
          maxLength={9}
        />
      </label>
      <button
        disabled={busy || code.replace(/[\s-]/g, '').length !== 6}
        onClick={() =>
          run(async () => {
            const c = await joinCouple(code)
            await mergeIntoCouple() // solo rellena lo que la pareja aún no tenga
            onPaired(c)
          })
        }
      >
        Unirme
      </button>
      {err && <p className="err">{err}</p>}
      <button className="link" style={{ alignSelf: 'center' }} onClick={onSkip}>
        Ahora no, usar solo en este móvil
      </button>
    </div>
  )
}

function Logo() {
  return (
    <div className="logo" aria-hidden>
      <span />
      <span />
    </div>
  )
}
