import { useEffect, useState } from 'react'
import { useApp, type CustomCard } from '../state'
import { experiences, recipes, roles } from '../content/catalog'
import { allowed, pick } from '../logic/rules'
import { usePersisted } from '../store/usePersisted'
import { authEnabled, logout } from '../auth/cognito'
import { isCoupled } from '../store/store'
import { PAIR_SKIP_KEY } from '../auth/AuthGate'
import { currentPushState, disablePush, enablePush, scheduleCardPush, unscheduleCardPush } from '../push/push'
import type { PushState } from '../push/pushState'

type Sub = 'citas' | 'mazos' | 'boveda' | 'recetas'

function Dates() {
  const { parity } = useApp()
  const pool = experiences.filter((e) => allowed(e.intensity, parity))
  const [exp, setExp] = useState(() => pick(pool))
  const [role, setRole] = useState<[string, string] | null>(null)
  return (
    <div className="stack">
      <div className="card">
        <p className="eyebrow">Generador de citas · nivel {parity.level}</p>
        {exp ? (
          <>
            <h3>{exp.title}</h3>
            <p>{exp.text}</p>
          </>
        ) : (
          <p className="muted">Subid el nivel de anticipación para ver más ideas.</p>
        )}
        <button className="primary" onClick={() => setExp(pick(pool))}>
          Otra idea
        </button>
      </div>
      <div className="card">
        <p className="eyebrow">Ruleta de roles</p>
        {role && (
          <p>
            Tú eres: <b>{role[0]}</b>
            <br />
            Tu pareja es: <b>{role[1]}</b>
          </p>
        )}
        <button
          onClick={() => {
            const a = pick(roles)!
            const b = pick(roles.filter((r) => r !== a))!
            setRole([a, b])
          }}
        >
          Asignar personajes
        </button>
      </div>
    </div>
  )
}

const pushCopy: Record<Exclude<PushState, 'unavailable'>, string> = {
  on: 'Este móvil recibirá un aviso cuando se libere una sorpresa de tu pareja. El aviso nunca muestra el contenido.',
  off: 'Recibe un aviso discreto («Tienes una sorpresa de…») cuando tu pareja libere una tarjeta, aunque la app esté cerrada.',
  'needs-install':
    'En iPhone los avisos solo funcionan con Sintonía en la pantalla de inicio: pulsa Compartir › «Añadir a pantalla de inicio» y ábrela desde allí.',
  denied: 'Las notificaciones están bloqueadas para Sintonía. Actívalas en los ajustes del navegador o del móvil.',
  unsupported: 'Este navegador no admite avisos push.',
}

function PushToggle() {
  const [state, setState] = useState<PushState>()
  const [busy, setBusy] = useState(false)
  const [err, setErr] = useState<string>()
  useEffect(() => {
    void currentPushState().then(setState)
  }, [])
  if (!state || state === 'unavailable') return null
  const toggle = async () => {
    setBusy(true)
    setErr(undefined)
    try {
      setState(await (state === 'on' ? disablePush() : enablePush()))
    } catch (e) {
      setErr((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  return (
    <div className="card">
      <p className="eyebrow">Avisos en este móvil</p>
      <p className="muted">{pushCopy[state]}</p>
      {(state === 'on' || state === 'off') && (
        <button className={state === 'on' ? 'ghost' : 'primary'} disabled={busy} onClick={() => void toggle()}>
          {busy ? 'Un momento…' : state === 'on' ? 'Desactivar avisos' : 'Activar avisos'}
        </button>
      )}
      {err && <p className="err">{err}</p>}
    </div>
  )
}

function Decks() {
  const { couple } = useApp()
  const [cards, setCards] = usePersisted<CustomCard[]>('cards', [])
  const [from, setFrom] = useState<'a' | 'b'>('a')
  const [text, setText] = useState('')
  const [when, setWhen] = useState('')
  const [warn, setWarn] = useState<string>()
  return (
    <div className="stack">
      <PushToggle />
      <div className="card">
        <p className="eyebrow">Crear reto o mensaje sorpresa</p>
        <div className="seg">
          {(['a', 'b'] as const).map((w) => (
            <button key={w} className={from === w ? 'on yes' : ''} onClick={() => setFrom(w)}>
              De {couple[w]}
            </button>
          ))}
        </div>
        <textarea value={text} onChange={(e) => setText(e.target.value)} placeholder="Escribe tu reto o nota…" rows={3} />
        <label>
          Liberar el
          <input type="datetime-local" value={when} onChange={(e) => setWhen(e.target.value)} />
        </label>
        <button
          className="primary"
          disabled={!text.trim() || !when}
          onClick={() => {
            const card: CustomCard = { id: crypto.randomUUID(), from, text: text.trim(), releaseAt: new Date(when).toISOString() }
            setCards((prev) => [...prev, card])
            setText('')
            setWhen('')
            setWarn(undefined)
            // La tarjeta ya está guardada; si falla el aviso, igualmente aparecerá en «Hoy».
            scheduleCardPush(card).catch(() => setWarn('Tarjeta guardada, pero no se pudo programar el aviso al otro móvil.'))
          }}
        >
          Programar
        </button>
        {warn && <p className="err">{warn}</p>}
        <p className="fine">
          Aparecerá en «Hoy» a la hora indicada{isCoupled() ? ' y el móvil de tu pareja recibirá un aviso si los tiene activados' : ''}.
        </p>
      </div>
      {cards
        .filter((c) => !c.seen)
        .map((c) => (
          <div key={c.id} className="card mini">
            <span>
              De {couple[c.from]} · {new Date(c.releaseAt).toLocaleString('es-ES', { dateStyle: 'short', timeStyle: 'short' })}
            </span>
            <p className="muted">{new Date(c.releaseAt) > new Date() ? '🔒 Contenido oculto hasta su hora' : c.text}</p>
            <button
              className="link"
              onClick={() => {
                setCards((p) => p.filter((x) => x.id !== c.id))
                // Si fallara, el aviso no sale igualmente: el servidor comprueba que la tarjeta sigue ahí.
                unscheduleCardPush(c.id).catch(() => {})
              }}
            >
              eliminar
            </button>
          </div>
        ))}
    </div>
  )
}

const senses = ['Olfato', 'Vista', 'Oído', 'Tacto', 'Gusto'] as const
interface VaultData {
  senses: Record<string, number>
  aromas: string
  touch: string
  ambience: string
  sizes: string
  wishlist: { item: string; category: string; link: string }[]
}
const emptyVault: VaultData = { senses: {}, aromas: '', touch: '', ambience: '', sizes: '', wishlist: [] }

function Vault() {
  const { couple } = useApp()
  const [who, setWho] = useState<'a' | 'b'>('a')
  const [vault, setVault] = usePersisted<Record<string, VaultData>>('vault', {})
  const v = vault[who] ?? emptyVault
  const set = (patch: Partial<VaultData>) => setVault((p) => ({ ...p, [who]: { ...v, ...patch } }))
  const [item, setItem] = useState('')

  return (
    <div className="stack">
      <div className="seg">
        {(['a', 'b'] as const).map((w) => (
          <button key={w} className={who === w ? 'on yes' : ''} onClick={() => setWho(w)}>
            {couple[w]}
          </button>
        ))}
      </div>
      <div className="card">
        <p className="eyebrow">Mapa de amor · intensidad sensorial</p>
        {senses.map((s) => (
          <label key={s} className="slider">
            <span>
              {s} <b>{v.senses[s] ?? 3}</b>
            </span>
            <input
              type="range"
              min={1}
              max={5}
              value={v.senses[s] ?? 3}
              onChange={(e) => set({ senses: { ...v.senses, [s]: Number(e.target.value) } })}
            />
          </label>
        ))}
      </div>
      <div className="card">
        <p className="eyebrow">Bóveda secreta</p>
        <label>
          Aromas preferidos
          <input value={v.aromas} onChange={(e) => set({ aromas: e.target.value })} placeholder="vainilla, sándalo, cítricos…" />
        </label>
        <label>
          Tipo de tacto favorito
          <input value={v.touch} onChange={(e) => set({ touch: e.target.value })} placeholder="suave, firme, pluma…" />
        </label>
        <label>
          Ambiente ideal
          <input value={v.ambience} onChange={(e) => set({ ambience: e.target.value })} placeholder="luz, música, temperatura" />
        </label>
        <label>
          Tallas
          <input value={v.sizes} onChange={(e) => set({ sizes: e.target.value })} placeholder="ropa, anillo…" />
        </label>
      </div>
      <div className="card">
        <p className="eyebrow">Lista de deseos</p>
        <div className="inline">
          <input value={item} onChange={(e) => setItem(e.target.value)} placeholder="Antifaz de seda…" />
          <button
            disabled={!item.trim()}
            onClick={() => {
              set({ wishlist: [...v.wishlist, { item: item.trim(), category: 'regalos', link: '' }] })
              setItem('')
            }}
          >
            Añadir
          </button>
        </div>
        <ul className="plain">
          {v.wishlist.map((w, i) => (
            <li key={i}>
              {w.item}{' '}
              <button className="link" onClick={() => set({ wishlist: v.wishlist.filter((_, j) => j !== i) })}>
                quitar
              </button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}

function Recipes() {
  return (
    <div className="stack">
      {recipes.map((r) => (
        <details key={r.id} className="card">
          <summary>
            <h3>{r.title}</h3>
          </summary>
          <p className="eyebrow">Ingredientes</p>
          <p className="muted">{r.ingredients.join(' · ')}</p>
          <ol>
            {r.steps.map((s) => (
              <li key={s}>{s}</li>
            ))}
          </ol>
        </details>
      ))}
    </div>
  )
}

export default function More({ onReset }: { onReset: () => void }) {
  const [sub, setSub] = useState<Sub>('citas')
  const [arm, setArm] = useState(false)
  const subs: [Sub, string][] = [
    ['citas', 'Citas'],
    ['mazos', 'Mazos'],
    ['boveda', 'Bóveda'],
    ['recetas', 'Recetas'],
  ]
  return (
    <section className="stack">
      <div className="seg sub">
        {subs.map(([id, l]) => (
          <button key={id} className={sub === id ? 'on yes' : ''} onClick={() => setSub(id)}>
            {l}
          </button>
        ))}
      </div>
      {sub === 'citas' && <Dates />}
      {sub === 'mazos' && <Decks />}
      {sub === 'boveda' && <Vault />}
      {sub === 'recetas' && <Recipes />}
      {authEnabled && !isCoupled() && (
        <button
          className="link"
          style={{ alignSelf: 'center', marginTop: 10 }}
          onClick={() => {
            localStorage.removeItem(PAIR_SKIP_KEY) // vuelve a mostrar la pantalla de emparejar
            location.reload()
          }}
        >
          Conectar con el móvil de mi pareja
        </button>
      )}
      {authEnabled && (
        <button className="link" style={{ alignSelf: 'center', marginTop: 10 }} onClick={logout}>
          Cerrar sesión
        </button>
      )}
      <button
        className="link danger"
        onClick={() => {
          if (!arm) return setArm(true)
          {
            Object.keys(localStorage)
              .filter((k) => k.startsWith('sintonia:'))
              .forEach((k) => localStorage.removeItem(k))
            onReset()
            location.reload()
          }
        }}
      >
        {arm ? 'Pulsa otra vez para borrar todo' : 'Borrar datos del dispositivo'}
      </button>
    </section>
  )
}
