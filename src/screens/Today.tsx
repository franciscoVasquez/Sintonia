import { useApp, type CustomCard } from '../state'
import { microDates, weeklyArc } from '../content/catalog'
import { PREP_REQUIRED } from '../logic/rules'
import { usePersisted } from '../store/usePersisted'
import Anticipation from '../components/Anticipation'

const dayNames = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado']

export default function Today() {
  const { unlocked, prepDone, donePrompts, markPrep, couple } = useApp()
  const [cards, setCards] = usePersisted<CustomCard[]>('cards', [])
  const now = new Date()
  const day = now.getDay()
  const dayOfYear = Math.floor((+now - +new Date(now.getFullYear(), 0, 0)) / 86400000)
  const micro = microDates[dayOfYear % microDates.length]
  const released = cards.filter((c) => !c.seen && new Date(c.releaseAt) <= now)

  return (
    <section className="stack">
      <div className="card hero">
        <p className="eyebrow">Micro-cita de hoy · {dayNames[day]}</p>
        <p className="big">{micro}</p>
      </div>

      {released.map((c) => (
        <div key={c.id} className="card surprise">
          <p className="eyebrow">Sorpresa de {c.from === 'a' ? couple.a : couple.b}</p>
          <p className="big">{c.text}</p>
          <button
            className="ghost"
            onClick={() => setCards((prev) => prev.map((x) => (x.id === c.id ? { ...x, seen: true } : x)))}
          >
            Guardar como vista
          </button>
        </div>
      ))}

      <Anticipation />

      <h2>Arco de la semana</h2>
      {weeklyArc.map((s, i) => {
        const current = s.days.includes(day)
        const locked = s.deep && !unlocked
        return (
          <div key={s.name} className={`card stage ${current ? 'current' : ''} ${locked ? 'locked' : ''}`}>
            <div className="row">
              <p className="eyebrow">{s.days.map((d) => dayNames[d].slice(0, 3)).join(' · ')}</p>
              {current && <span className="pill">Hoy</span>}
              {locked && <span className="pill lock">Bloqueado</span>}
            </div>
            <h3>{s.name}</h3>
            <p className="muted">{s.focus}</p>
            {locked ? (
              <p className="lockmsg">
                Pausa Tántrica: se abre el viernes o al completar {PREP_REQUIRED} pasos de preparación ({prepDone}/
                {PREP_REQUIRED}).
              </p>
            ) : (
              <ul className="checks">
                {s.prompts.map((p, j) => {
                  const id = `${i}-${j}`
                  const done = donePrompts.includes(id)
                  return (
                    <li key={id}>
                      <button className={done ? 'done' : ''} onClick={() => markPrep(id)}>
                        <span className="box">{done ? '✓' : ''}</span>
                        {p}
                      </button>
                    </li>
                  )
                })}
              </ul>
            )}
          </div>
        )
      })}
    </section>
  )
}
