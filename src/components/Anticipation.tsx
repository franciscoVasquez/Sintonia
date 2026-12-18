import { useApp } from '../state'

const labels = ['', 'Calma', 'Cercanía', 'Juego', 'Deseo', 'Fuego']

export default function Anticipation() {
  const { couple, levels, setLevels, parity } = useApp()
  return (
    <div className="card">
      <p className="eyebrow">Nivel de anticipación</p>
      {(['a', 'b'] as const).map((k) => (
        <label key={k} className="slider">
          <span>
            {couple[k]} <b>{levels[k]}</b> <small>{labels[levels[k]]}</small>
          </span>
          <input
            type="range"
            min={1}
            max={5}
            value={levels[k]}
            onChange={(e) => setLevels({ ...levels, [k]: Number(e.target.value) })}
          />
        </label>
      ))}
      <p className={`parity ${parity.highSync ? 'high' : ''}`}>
        {parity.highSync
          ? '✦ Modo Sintonía Alta: retos avanzados habilitados'
          : `Retos adaptados al nivel ${parity.level} (${labels[parity.level]}), el más bajo de los dos.`}
      </p>
    </div>
  )
}
