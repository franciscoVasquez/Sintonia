import { useState } from 'react'
import { useApp } from '../state'
import { challenges, truths } from '../content/catalog'
import type { Challenge, Element, Truth } from '../content/types'
import { allowed, pick } from '../logic/rules'
import Anticipation from '../components/Anticipation'
import Timer from '../components/Timer'

const elements: { id: Element; name: string; sub: string }[] = [
  { id: 'tierra', name: 'Tierra', sub: 'Nutrición y presencia' },
  { id: 'fuego', name: 'Fuego', sub: 'Pasión y contraste' },
  { id: 'agua', name: 'Agua', sub: 'Fluidez y sensibilidad' },
]

type Result = { kind: 'truth'; item: Truth } | { kind: 'dare'; item: Challenge } | { kind: 'none' }

export default function Wheel() {
  const { parity, unlocked } = useApp()
  const [res, setRes] = useState<Result | null>(null)
  const [spin, setSpin] = useState(0)

  // Intensidad 4+ también respeta la Pausa Tántrica.
  const ok = (i: number) => allowed(i as never, parity) && (i < 4 || unlocked)

  const roll = (mode: 'truth' | 'dare' | 'any', el?: Element) => {
    setSpin((s) => s + 720 + Math.floor(Math.random() * 360))
    const kind = mode === 'any' ? (Math.random() < 0.5 ? 'truth' : 'dare') : mode
    window.setTimeout(() => {
      if (kind === 'truth') {
        const t = pick(truths.filter((t) => ok(t.intensity)))
        setRes(t ? { kind: 'truth', item: t } : { kind: 'none' })
      } else {
        const c = pick(challenges.filter((c) => ok(c.intensity) && (!el || c.element === el)))
        setRes(c ? { kind: 'dare', item: c } : { kind: 'none' })
      }
    }, 900)
  }

  return (
    <section className="stack">
      <div className="wheelwrap">
        <div className="wheel" style={{ transform: `rotate(${spin}deg)` }}>
          <span className="w-t">Tierra</span>
          <span className="w-f">Fuego</span>
          <span className="w-a">Agua</span>
        </div>
        <div className="needle" />
      </div>

      <div className="btnrow">
        <button className="primary" onClick={() => roll('any')}>
          Girar
        </button>
        <button onClick={() => roll('truth')}>Verdad</button>
        <button onClick={() => roll('dare')}>Reto</button>
      </div>
      <div className="elements">
        {elements.map((e) => (
          <button key={e.id} className={`el el-${e.id}`} onClick={() => roll('dare', e.id)}>
            <b>{e.name}</b>
            <small>{e.sub}</small>
          </button>
        ))}
      </div>

      {res?.kind === 'truth' && (
        <div className="card result">
          <p className="eyebrow">Verdad · {res.item.category === 'apreciacion' ? 'Apreciación' : 'Vulnerabilidad'}</p>
          <p className="big">{res.item.text}</p>
        </div>
      )}
      {res?.kind === 'dare' && (
        <div className={`card result el-${res.item.element}`}>
          <p className="eyebrow">
            Reto · {res.item.element} · {res.item.minutes} min
          </p>
          <h3>{res.item.title}</h3>
          <p>{res.item.text}</p>
          <Timer seconds={res.item.minutes * 60} key={res.item.id} />
        </div>
      )}
      {res?.kind === 'none' && (
        <div className="card result">
          <p>No hay retos de este elemento para vuestro nivel actual. Subid el nivel o probad otro elemento.</p>
        </div>
      )}

      <Anticipation />
    </section>
  )
}
