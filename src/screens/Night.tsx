import { useEffect, useState } from 'react'
import { nightTricks } from '../content/catalog'
import { useApp } from '../state'
import Timer, { fmt } from '../components/Timer'

function Breathing() {
  const { seconds, inhale, exhale } = nightTricks.breathing
  const [running, setRunning] = useState(false)
  const [t, setT] = useState(0)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setT((x) => (x + 1 >= seconds ? (setRunning(false), seconds) : x + 1)), 1000)
    return () => window.clearInterval(id)
  }, [running, seconds])

  const cycle = inhale + exhale
  const pos = t % cycle
  const phase = pos < inhale ? 'Inhala' : 'Exhala'

  return (
    <div className="card">
      <p className="eyebrow">Truco nocturno · 3 min</p>
      <h3>{nightTricks.breathing.title}</h3>
      <p className="muted">{nightTricks.breathing.text}</p>
      <div className="breath">
        <div
          className={`orb ${running ? (phase === 'Inhala' ? 'in' : 'out') : ''}`}
          style={{ ['--in' as string]: `${inhale}s`, ['--out' as string]: `${exhale}s` }}
        >
          <span>{running ? phase : t >= seconds ? 'Hecho' : 'Listos'}</span>
        </div>
      </div>
      <div className="timer">
        <span className="time">{fmt(seconds - t)}</span>
        <button className="primary" onClick={() => setRunning((r) => !r)}>
          {running ? 'Pausa' : 'Empezar'}
        </button>
        <button className="ghost" onClick={() => (setRunning(false), setT(0))}>
          Reiniciar
        </button>
      </div>
    </div>
  )
}

function Temple() {
  const { couple } = useApp()
  const [giver, setGiver] = useState<'a' | 'b'>('a')
  const receiver = giver === 'a' ? 'b' : 'a'
  return (
    <div className="card">
      <p className="eyebrow">Truco nocturno · 10 min</p>
      <h3>{nightTricks.temple.title}</h3>
      <p className="muted">{nightTricks.temple.text}</p>
      <p>
        Donante: <b>{couple[giver]}</b> · Receptor/a: <b>{couple[receiver]}</b>{' '}
        <button className="link" onClick={() => setGiver(receiver)}>
          intercambiar
        </button>
      </p>
      <Timer seconds={nightTricks.temple.seconds} />
    </div>
  )
}

export default function Night() {
  return (
    <section className="stack">
      <Breathing />
      <Temple />
    </section>
  )
}
