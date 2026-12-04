import { useRef, useState } from 'react'
import { CV_FILE } from '../data'
import { prefersReducedMotion } from '../hooks/useMotion'

export default function CvButton() {
  const btn = useRef(null)
  const inner = useRef(null)
  const timer = useRef(null)
  const base = 'Download CV'
  const [label, setLabel] = useState(base)
  const [err, setErr] = useState(false)
  const [status, setStatus] = useState('')
  const reduce = prefersReducedMotion()

  const say = (text, bad = false) => { setLabel(text); setStatus(text); setErr(bad) }

  const onMove = (e) => {
    if (e.pointerType === 'touch') return
    const r = btn.current.getBoundingClientRect()
    const x = e.clientX - r.left, y = e.clientY - r.top
    btn.current.style.setProperty('--mx', x + 'px')
    btn.current.style.setProperty('--my', y + 'px')
    if (!reduce) {
      const nx = Math.max(-1, Math.min(1, (x - r.width / 2) / (r.width / 2)))
      const ny = Math.max(-1, Math.min(1, (y - r.height / 2) / (r.height / 2)))
      inner.current.style.transform = `translate(${(nx * 5).toFixed(1)}px,${(ny * 3).toFixed(1)}px)`
    }
  }

  const onClick = (e) => {
    const b = btn.current
    if (!reduce) {
      const r = b.getBoundingClientRect()
      const size = Math.max(r.width, r.height) * 2
      const rip = document.createElement('span')
      rip.className = 'rip'
      rip.style.width = rip.style.height = size + 'px'
      rip.style.left = (e.clientX || r.left + r.width / 2) - r.left - size / 2 + 'px'
      rip.style.top = (e.clientY || r.top + r.height / 2) - r.top - size / 2 + 'px'
      b.appendChild(rip)
      setTimeout(() => rip.remove(), 700)
    }
    clearTimeout(timer.current)
    say('Starting download…')
    let ok = true
    const check = fetch(b.href, { method: 'HEAD' }).then((res) => { ok = res.ok }).catch(() => { ok = true })
    Promise.all([check, new Promise((r) => setTimeout(r, 700))]).then(() => {
      say(ok ? 'Download started' : 'CV file not found', !ok)
      timer.current = setTimeout(() => { setLabel(base); setStatus(''); setErr(false) }, 2600)
    })
  }

  return (
    <>
      <a
        ref={btn}
        className={`btn primary cv${err ? ' err' : ''}`}
        href={import.meta.env.BASE_URL + CV_FILE}
        download="Abishek_M_DevOps_Resume.docx"
        onPointerMove={onMove}
        onPointerLeave={() => { if (inner.current) inner.current.style.transform = '' }}
        onClick={onClick}
      >
        <span className="btn-in" ref={inner}>
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 4v11" /><path d="M7 11l5 5 5-5" /><path d="M5 20h14" />
          </svg>
          <span className="lbl">{label}</span>
        </span>
      </a>
      <span className="sr" role="status" aria-live="polite">{status}</span>
    </>
  )
}
