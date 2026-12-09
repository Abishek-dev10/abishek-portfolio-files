import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { NAV } from '../data'
import { START_DELAY } from './Loader'
import { scrollToId } from '../hooks/useMotion'

const ICON = {
  pipeline: <><circle cx="6" cy="6" r="2.2" /><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="12" r="2.2" /><path d="M6 8.2v7.6M8.2 6H13a3 3 0 0 1 3 3v.8" /></>,
  skills: <><path d="M12 3.5l9 4.8-9 4.8-9-4.8z" /><path d="M3 12.6l9 4.8 9-4.8M3 16.8l9 4.7 9-4.7" /></>,
  experience: <><rect x="3" y="7.5" width="18" height="12.5" rx="2.2" /><path d="M9 7.5V5.8A1.8 1.8 0 0 1 10.8 4h2.4A1.8 1.8 0 0 1 15 5.8v1.7M3 13.2h18" /></>,
  projects: <><rect x="4" y="4" width="7" height="7" rx="1.8" /><rect x="13" y="4" width="7" height="7" rx="1.8" /><rect x="4" y="13" width="7" height="7" rx="1.8" /><rect x="13" y="13" width="7" height="7" rx="1.8" /></>,
  education: <><path d="M2.5 9.2L12 4.5l9.5 4.7L12 14z" /><path d="M6 11.6v4.4c0 1.5 2.7 3 6 3s6-1.5 6-3v-4.4M21.5 9.2V14" /></>,
  contact: <><rect x="3" y="5" width="18" height="14" rx="2.4" /><path d="M3.5 7.5L12 13.2l8.5-5.7" /></>,
}
// soft neon per section: pink, green, purple, red, cyan, orange
const COLORS = ['#ff5cc8', '#39ff14', '#b26bff', '#ff4a5a', '#38e8ff', '#ff9a3c']
const SHORT = { pipeline: 'Pipeline', skills: 'Skills', experience: 'Work', projects: 'Projects', education: 'Study', contact: 'Contact' }

/** Floating glass dock: icons in a dark pill, with a frosted "lens" that slides to the current section and shows its label. */
export default function Navbar() {
  const lensRef = useRef(null)
  const linkRefs = useRef({})
  const placed = useRef(false)
  const [active, setActive] = useState(null)
  const cur = active || NAV[0][0]
  const idx = Math.max(0, NAV.findIndex(([id]) => id === cur))

  // scroll-spy
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id) })
    }, { rootMargin: '-40% 0px -55% 0px' })
    NAV.forEach(([id]) => { const s = document.getElementById(id); if (s) io.observe(s) })
    return () => io.disconnect()
  }, [])

  const place = useCallback(() => {
    const lens = lensRef.current, a = linkRefs.current[cur]
    if (!lens || !a) return
    if (!placed.current) lens.style.transition = 'none'
    lens.style.transform = `translateX(${a.offsetLeft + a.offsetWidth / 2 - lens.offsetWidth / 2}px)`
    if (!placed.current) { void lens.offsetWidth; lens.style.transition = ''; placed.current = true }
  }, [cur])

  useLayoutEffect(place, [place])
  useEffect(() => {
    window.addEventListener('resize', place)
    document.fonts?.ready?.then(place)
    return () => window.removeEventListener('resize', place)
  }, [place])

  return (
    <>
      <header className="topbar">
        <div className="mark">Abishek's portfolio</div>
      </header>
      <div className="dock-wrap">
        <motion.nav
          className="dock"
          aria-label="Sections"
          style={{ '--c': COLORS[idx % COLORS.length] }}
          initial={{ y: -30, opacity: 0 }}
          animate={{ y: 0, opacity: 1 }}
          transition={{ duration: 0.8, delay: START_DELAY, ease: [0.22, 0.61, 0.36, 1] }}
        >
          <span ref={lensRef} className="dock-lens" aria-hidden="true" />
          {NAV.map(([id, label], i) => (
            <a
              key={id}
              href={'#' + id}
              ref={(el) => { linkRefs.current[id] = el }}
              title={label}
              aria-label={label}
              aria-current={active === id ? 'true' : undefined}
              data-on={cur === id ? '1' : undefined}
              style={{ '--ic': COLORS[i % COLORS.length] }}
              onClick={(e) => { e.preventDefault(); scrollToId(id) }}
            >
              <svg viewBox="0 0 24 24" aria-hidden="true">{ICON[id] || ICON.projects}</svg>
              <span aria-hidden="true">{SHORT[id] || label}</span>
            </a>
          ))}
        </motion.nav>
      </div>
    </>
  )
}
