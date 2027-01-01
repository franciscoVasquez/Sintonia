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

// Centro de cada sector en la rueda (conic-gradient en index.css, grados en sentido horario desde arriba).
const sectorCenter: Record<Element, number> = { tierra: 60, fuego: 180, agua: 300 }

type Result = { kind: 'truth'; item: Truth } | { kind: 'dare'; item: Challenge } | { kind: 'none' }
type Mode = 'any' | 'truth' | 'dare' | Element

/** Siguiente rotación (siempre hacia delante) para que la aguja quede sobre `target`, o al azar si no hay. */
function nextSpin(current: number, target?: number): number {
  const base = current + 720
  if (target === undefined) return base + Math.floor(Math.random() * 360)
  const jitter = Math.floor(Math.random() * 70) - 35 // no siempre en el centro exacto
  const want = (((360 - target - jitter) % 360) + 360) % 360
  return base + ((want - (base % 360) + 360) % 360)
}

export default function Wheel() {
  const { parity, unlocked } = useApp()
  const [res, setRes] = useState<Result | null>(null)
  const [spin, setSpin] = useState(0)
  const [mode, setMode] = useState<Mode | null>(null)

  // Intensidad 4+ también respeta la Pausa Tántrica.
  const ok = (i: number) => allowed(i as never, parity) && (i < 4 || unlocked)

  const roll = (m: Mode) => {
    setMode(m)
    const el = m === 'tierra' || m === 'fuego' || m === 'agua' ? m : undefined
    const kind = m === 'any' ? (Math.random() < 0.5 ? 'truth' : 'dare') : m === 'truth' ? 'truth' : 'dare'
    let next: Result
    if (kind === 'truth') {
      const t = pick(truths.filter((t) => ok(t.intensity)))
      next = t ? { kind: 'truth', item: t } : { kind: 'none' }
    } else {
      const c = pick(challenges.filter((c) => ok(c.intensity) && (!el || c.element === el)))
      next = c ? { kind: 'dare', item: c } : { kind: 'none' }
    }
    // La rueda se detiene en el elemento del reto que ha salido.
    const target = next.kind === 'dare' ? sectorCenter[next.item.element] : el ? sectorCenter[el] : undefined
    setSpin((s) => nextSpin(s, target))
    setRes(null)
    window.setTimeout(() => setRes(next), 900)
  }

  const on = (m: Mode) => (mode === m ? ' on' : '')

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

      <div className="btnrow modes">
        <button className={'mode' + on('any')} onClick={() => roll('any')}>
          Girar
        </button>
        <button className={'mode' + on('truth')} onClick={() => roll('truth')}>
          Verdad
        </button>
        <button className={'mode' + on('dare')} onClick={() => roll('dare')}>
          Reto
        </button>
      </div>
      <div className="elements">
        {elements.map((e) => (
          <button key={e.id} className={`el el-${e.id}${on(e.id)}`} onClick={() => roll(e.id)}>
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
          <p>
            {mode === 'truth'
              ? 'No hay verdades para vuestro nivel actual. Subid el nivel.'
              : 'No hay retos de este elemento para vuestro nivel actual. Subid el nivel o probad otro elemento.'}
          </p>
        </div>
      )}

      <Anticipation />
    </section>
  )
}
