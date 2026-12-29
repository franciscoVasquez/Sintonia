import { useEffect, useMemo, useState } from 'react'
import { Ctx, type Couple } from './state'
import { usePersisted } from './store/usePersisted'
import { deepUnlocked, parity, weekKey } from './logic/rules'
import { weeklyArc } from './content/catalog'
import Today from './screens/Today'
import Wheel from './screens/Wheel'
import Night from './screens/Night'
import Matrix from './screens/Matrix'
import More from './screens/More'
import Setup from './screens/Setup'

type Tab = 'hoy' | 'ruleta' | 'noche' | 'matriz' | 'mas'

const tabs: { id: Tab; label: string; icon: string }[] = [
  { id: 'hoy', label: 'Hoy', icon: '☀' },
  { id: 'ruleta', label: 'Ruleta', icon: '◎' },
  { id: 'noche', label: 'Noche', icon: '☾' },
  { id: 'matriz', label: 'Deseos', icon: '♡' },
  { id: 'mas', label: 'Más', icon: '✦' },
]

export default function App() {
  const [couple, setCouple, ready] = usePersisted<Couple | null>('couple', null)
  const [levels, setLevels] = usePersisted('levels', { a: 3, b: 3 })
  const week = weekKey(new Date())
  const [prep, setPrep] = usePersisted<Record<string, string[]>>('prep', {})
  const [tab, setTab] = useState<Tab>('hoy')

  // Al tocar un aviso push con la app ya abierta, el service worker pide ir a «Hoy».
  useEffect(() => {
    if (!('serviceWorker' in navigator)) return
    const onMessage = (e: MessageEvent<{ type?: string; tab?: Tab }>) => {
      if (e.data?.type === 'open-tab' && e.data.tab && tabs.some((t) => t.id === e.data.tab)) setTab(e.data.tab)
    }
    navigator.serviceWorker.addEventListener('message', onMessage)
    return () => navigator.serviceWorker.removeEventListener('message', onMessage)
  }, [])

  const donePrompts = prep[week] ?? []
  // Solo cuentan como "preparación" los pasos de etapas no profundas (lun–jue).
  const prepIds = useMemo(
    () => new Set(weeklyArc.filter((s) => !s.deep).flatMap((s, i) => s.prompts.map((_, j) => `${i}-${j}`))),
    [],
  )
  const prepDone = donePrompts.filter((id) => prepIds.has(id)).length

  if (!ready) return null
  if (!couple) return <Setup onDone={setCouple} />

  const p = parity(levels.a, levels.b)
  const ctx = {
    couple,
    levels,
    setLevels,
    parity: p,
    unlocked: deepUnlocked(new Date(), prepDone),
    prepDone,
    donePrompts,
    markPrep: (id: string) =>
      setPrep((prev) => {
        const cur = prev[week] ?? []
        const next = cur.includes(id) ? cur.filter((x) => x !== id) : [...cur, id]
        return { [week]: next }
      }),
  }

  return (
    <Ctx.Provider value={ctx}>
      <div className="app">
        <header className="top">
          <span className="brand">Sintonía</span>
          <span className="pair">
            {couple.a} <em>&amp;</em> {couple.b}
          </span>
        </header>
        <main>
          {tab === 'hoy' && <Today />}
          {tab === 'ruleta' && <Wheel />}
          {tab === 'noche' && <Night />}
          {tab === 'matriz' && <Matrix />}
          {tab === 'mas' && <More onReset={() => setCouple(null)} />}
        </main>
        <nav className="tabs">
          {tabs.map((t) => (
            <button key={t.id} className={tab === t.id ? 'on' : ''} onClick={() => setTab(t.id)}>
              <span className="ic">{t.icon}</span>
              {t.label}
            </button>
          ))}
        </nav>
      </div>
    </Ctx.Provider>
  )
}
