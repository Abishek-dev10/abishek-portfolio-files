import { useEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { Item } from './Section'

const chipsParent = { hidden: {}, show: { transition: { staggerChildren: 0.04, delayChildren: 0.25 } } }
const chip = { hidden: { opacity: 0, scale: 0.7 }, show: { opacity: 1, scale: 1, transition: { type: 'spring', stiffness: 380, damping: 22 } } }

/** One skill box: fades in on scroll, chips pop in one by one, neon outline blinks softly. */
export default function SkillRow({ title, chips, index }) {
  const rowRef = useRef(null)
  const [size, setSize] = useState({ w: 0, h: 0 })

  useEffect(() => {
    const row = rowRef.current
    const measure = () => setSize({ w: row.offsetWidth, h: row.offsetHeight })
    measure()
    let ro
    if ('ResizeObserver' in window) { ro = new ResizeObserver(measure); ro.observe(row) }
    else window.addEventListener('resize', measure)
    document.fonts?.ready?.then(measure)
    return () => { ro?.disconnect(); window.removeEventListener('resize', measure) }
  }, [])

  const { w, h } = size
  const r = 7.5, o = 0.5
  const d = w && h
    ? `M${o + r} ${o} H${w - o - r} A${r} ${r} 0 0 1 ${w - o} ${o + r} V${h - o - r} A${r} ${r} 0 0 1 ${w - o - r} ${h - o} H${o + r} A${r} ${r} 0 0 1 ${o} ${h - o - r} V${o + r} A${r} ${r} 0 0 1 ${o + r} ${o} Z`
    : ''
  const gid = `edgeg${index}`

  return (
    <Item ref={rowRef} className="skill-row" style={{ '--i': index }}>
      <dt>{title}</dt>
      <motion.dd variants={chipsParent}>
        {chips.map((c) => <motion.span variants={chip} className="chip" key={c}>{c}</motion.span>)}
      </motion.dd>
      <svg className="edge" aria-hidden="true" viewBox={`0 0 ${w || 1} ${h || 1}`}>
        <defs>
          <linearGradient id={gid} gradientUnits="userSpaceOnUse" x1="0" y1="0" x2={w} y2="0">
            <stop offset="0" stopColor="#FF2D3D" /><stop offset="0.5" stopColor="#FF2D3D" /><stop offset="1" stopColor="#FF2D3D" />
          </linearGradient>
        </defs>
        <path d={d} stroke={`url(#${gid})`} strokeWidth="5" strokeOpacity="0.14" />
        <path d={d} stroke={`url(#${gid})`} strokeWidth="1.3" strokeOpacity="0.4" />
      </svg>
    </Item>
  )
}
