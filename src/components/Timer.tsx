import { useEffect, useState } from 'react'

export function fmt(s: number) {
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`
}

export default function Timer({ seconds, onTick }: { seconds: number; onTick?: (left: number) => void }) {
  const [left, setLeft] = useState(seconds)
  const [running, setRunning] = useState(false)

  useEffect(() => {
    if (!running) return
    const id = window.setInterval(() => setLeft((l) => (l <= 1 ? (setRunning(false), 0) : l - 1)), 1000)
    return () => window.clearInterval(id)
  }, [running])

  useEffect(() => {
    onTick?.(left)
    if (left === 0 && 'vibrate' in navigator) navigator.vibrate?.([200, 100, 200])
  }, [left, onTick])

  return (
    <div className="timer">
      <span className="time">{fmt(left)}</span>
      <button onClick={() => setRunning((r) => !r)}>{running ? 'Pausa' : left === 0 ? 'Fin' : 'Empezar'}</button>
      <button
        className="ghost"
        onClick={() => {
          setRunning(false)
          setLeft(seconds)
        }}
      >
        Reiniciar
      </button>
    </div>
  )
}
