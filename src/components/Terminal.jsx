import { useEffect, useState } from 'react'
import { TERMINAL } from '../data'
import { prefersReducedMotion } from '../hooks/useMotion'
import Tilt from './Tilt'

const Line = ({ l, text }) => (
  <>
    <span className={l.cls}>{l.mark}</span>{text}{'\n'}
  </>
)

/** Terminal that types out its commands, then blinks a cursor. */
export default function Terminal() {
  const reduce = prefersReducedMotion()
  const [done, setDone] = useState(reduce ? TERMINAL.length : 0)
  const [typed, setTyped] = useState(0)
  const [started, setStarted] = useState(reduce)

  useEffect(() => {
    if (reduce) return
    const t = setTimeout(() => setStarted(true), 900)
    return () => clearTimeout(t)
  }, [reduce])

  useEffect(() => {
    if (!started || done >= TERMINAL.length) return
    const ln = TERMINAL[done]
    if (ln.cls === 'ok') {
      const t = setTimeout(() => { setDone((d) => d + 1); setTyped(0) }, 380)
      return () => clearTimeout(t)
    }
    if (typed < ln.text.length) {
      const t = setTimeout(() => setTyped((n) => n + 1), 45)
      return () => clearTimeout(t)
    }
    const t = setTimeout(() => { setDone((d) => d + 1); setTyped(0) }, 450)
    return () => clearTimeout(t)
  }, [started, done, typed])

  const current = TERMINAL[done]
  const showCursor = !reduce

  return (
    <Tilt
      className="term"
      role="img"
      aria-label="Sample terminal output showing a Terraform apply, a Helm deploy to EKS and green CloudWatch alarms"
    >
      <div className="term-head"><span>deploy.log</span><span>sample output</span></div>
      <div className="hero-term" aria-hidden="true">
        {/* invisible full copy reserves the final height so nothing jumps */}
        <pre className="ghost">
          {TERMINAL.map((l, i) => <Line key={i} l={l} text={l.text} />)}
        </pre>
        <pre>
          {TERMINAL.slice(0, done).map((l, i) => <Line key={i} l={l} text={l.text} />)}
          {current && current.cls === 'dim' && started && (
            <><span className="dim">{current.mark}</span>{current.text.slice(0, typed)}</>
          )}
          {showCursor && <span className="cursor">▌</span>}
        </pre>
      </div>
    </Tilt>
  )
}
