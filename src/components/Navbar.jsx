import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { motion } from 'framer-motion'
import { NAV } from '../data'
import { START_DELAY } from './Loader'
import { scrollToId } from '../hooks/useMotion'

export default function Navbar() {
  const navRef = useRef(null)
  const pillRef = useRef(null)
  const linkRefs = useRef({})
  const placed = useRef(false)
  const [active, setActive] = useState(null)
  const [hover, setHover] = useState(null)

  // scroll-spy
  useEffect(() => {
    if (!('IntersectionObserver' in window)) return
    const io = new IntersectionObserver((es) => {
      es.forEach((e) => { if (e.isIntersecting) setActive(e.target.id) })
    }, { rootMargin: '-40% 0px -55% 0px' })
    NAV.forEach(([id]) => { const s = document.getElementById(id); if (s) io.observe(s) })
    return () => io.disconnect()
  }, [])

  // sliding pill
  const place = useCallback(() => {
    const pill = pillRef.current
    const a = linkRefs.current[hover || active]
    if (!pill) return
    if (!a) { pill.style.opacity = '0'; return }
    if (!placed.current) pill.style.transition = 'none'
    pill.style.opacity = '1'
    pill.style.width = a.offsetWidth + 'px'
    pill.style.height = a.offsetHeight + 'px'
    pill.style.transform = `translate(${a.offsetLeft}px,${a.offsetTop}px)`
    if (!placed.current) { void pill.offsetWidth; pill.style.transition = ''; placed.current = true }
  }, [hover, active])

  useLayoutEffect(place, [place])
  useEffect(() => {
    window.addEventListener('resize', place)
    document.fonts?.ready?.then(place)
    return () => window.removeEventListener('resize', place)
  }, [place])

  // keep active link visible when the nav scrolls sideways (phones)
  useEffect(() => {
    const nav = navRef.current, a = linkRefs.current[active]
    if (a && nav.scrollWidth > nav.clientWidth + 2) {
      nav.scrollTo({ left: Math.max(0, a.offsetLeft - 24), behavior: 'smooth' })
    }
  }, [active])

  return (
    <motion.header
      className="bar"
      initial={{ y: -30, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.8, delay: START_DELAY, ease: [0.22, 0.61, 0.36, 1] }}
    >
      <div className="mark">abishek<span>@</span>cloud</div>
      <nav ref={navRef} className="has-pill" aria-label="Sections" onPointerLeave={() => setHover(null)}>
        <span ref={pillRef} className="nav-pill" aria-hidden="true" />
        {NAV.map(([id, label]) => (
          <a
            key={id}
            href={'#' + id}
            ref={(el) => { linkRefs.current[id] = el }}
            aria-current={active === id ? 'true' : undefined}
            onClick={(e) => { e.preventDefault(); scrollToId(id) }}
            onPointerEnter={() => setHover(id)}
            onFocus={() => setHover(id)}
            onBlur={() => setHover(null)}
          >
            {label}
          </a>
        ))}
      </nav>
    </motion.header>
  )
}
