import { useEffect, useRef, useState } from 'react'
import { CHARACTER, PIPELINE } from '../data'
import { prefersReducedMotion } from '../hooks/useMotion'
import { createOffice, TASKS } from './officeScene'

const CAPTION = [
  'Terraform defines the network, permissions and servers as code.',
  'Every commit is built and tested automatically.',
  'The app is packaged with Docker and released with Helm.',
  'Runs on EKS with auto scaling and Multi-AZ failover.',
  'CloudWatch, Prometheus and Grafana watch it around the clock.',
]

/** 3D office: a rigged engineer walks between five desks and works at each; a pop-up above the monitor shows what he is doing. */
export default function Office3D({ onFail }) {
  const cvRef = useRef(null)
  const popRef = useRef(null)
  const api = useRef(null)
  const [active, setActive] = useState(0)
  const [typed, setTyped] = useState({ station: 0, chars: -1 })

  useEffect(() => {
    let o
    try {
      o = createOffice(cvRef.current, {
        pipeline: PIPELINE, character: CHARACTER, reduce: prefersReducedMotion(), popEl: popRef.current,
        onActive: setActive, onType: (station, chars) => setTyped({ station, chars }),
      })
    } catch (e) {
      onFail()
      return
    }
    api.current = o
    return () => { o.dispose(); api.current = null }
  }, [onFail])

  const full = TASKS[typed.station].lines.join('\n')
  const shown = full.slice(0, Math.max(0, typed.chars))
  return (
    <div className="flow" role="group" aria-label="How I work: five stages from plan to observe">
      <div className="flow-head"><span>How a release moves</span><span>commit → production</span></div>
      <div className="o3-wrap">
        <canvas ref={cvRef} className="o3" role="img" aria-label="A 3D office where an engineer walks between five desks, one per stage, and types at each" />
        <div className="work-pop" ref={popRef} aria-live="off">
          <div className="wp-h"><i />Doing now · {PIPELINE[typed.station].title}</div>
          <div className="wp-t">{TASKS[typed.station].doing}</div>
          <pre className="wp-log"><span>{shown}</span><span className="wp-caret" /><span className="wp-ghost">{full.slice(shown.length)}</span></pre>
        </div>
      </div>
      <p className="flow-cap"><b>{PIPELINE[active].title}.</b> {CAPTION[active]} <span>{PIPELINE[active].items.join(' · ')}</span></p>
      <div className="flow-nav">
        {PIPELINE.map((s, i) => (
          <button key={s.title} type="button" onClick={() => api.current?.go(i)} aria-current={i === active ? 'step' : undefined} className={i === active ? 'on' : ''}>
            <i>{i + 1}</i>{s.title}
          </button>
        ))}
      </div>
    </div>
  )
}
