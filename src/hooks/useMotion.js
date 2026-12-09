import { useEffect, useState } from 'react'

export const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  !!window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches

export function useReducedMotion() {
  const [r, setR] = useState(prefersReducedMotion)
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)')
    const on = () => setR(mq.matches)
    mq.addEventListener('change', on)
    return () => mq.removeEventListener('change', on)
  }, [])
  return r
}

/** Shared smoothed pointer position (-0.5..0.5) used by stars + orb parallax. */
export const pointer = { x: 0, y: 0, tx: 0, ty: 0 }

export function usePointerTracker() {
  useEffect(() => {
    if (prefersReducedMotion()) return
    const move = (e) => {
      pointer.tx = e.clientX / window.innerWidth - 0.5
      pointer.ty = e.clientY / window.innerHeight - 0.5
    }
    window.addEventListener('pointermove', move, { passive: true })
    let raf
    const tick = () => {
      pointer.x += (pointer.tx - pointer.x) * 0.06
      pointer.y += (pointer.ty - pointer.y) * 0.06
      raf = requestAnimationFrame(tick)
    }
    tick()
    return () => {
      window.removeEventListener('pointermove', move)
      cancelAnimationFrame(raf)
    }
  }, [])
}

/** Briefly highlights the section you landed on (CSS class `arrive`). */
function arrive(target) {
  target.classList.remove('arrive')
  void target.offsetWidth // restart the animation if it is already running
  target.classList.add('arrive')
  setTimeout(() => target.classList.remove('arrive'), 1500)
}

const FADE_OUT = 220 // ms
const FADE_IN = 480  // ms

/**
 * Page "teleport": no visible scrolling. The page fades out, jumps while invisible,
 * then fades back in. `getEnd` returns the scroll position, `after` runs once landed.
 */
function teleport(getEnd, after) {
  const wrap = document.querySelector('.wrap')
  const jump = () => window.scrollTo({ top: getEnd(), behavior: 'instant' })

  if (prefersReducedMotion() || !wrap || !wrap.animate) { jump(); after(); return }

  // restart cleanly if another fade is still running (fast double clicks)
  const from = parseFloat(getComputedStyle(wrap).opacity) || 1
  wrap.getAnimations().forEach((a) => a.cancel())

  const out = wrap.animate([{ opacity: from }, { opacity: 0 }], { duration: FADE_OUT * from, easing: 'ease-in', fill: 'forwards' })
  out.onfinish = () => {
    jump()
    wrap.animate([{ opacity: 0 }, { opacity: 1 }], { duration: FADE_IN, easing: 'ease-out' })
    out.cancel() // the fade-in already covers the element, so there is no flash
    after()
  }
}

/** Fade-jump to a section by id. */
export function scrollToId(id) {
  const target = document.getElementById(id)
  if (!target) return
  try { history.pushState(null, '', '#' + id) } catch (e) { /* ignore */ }
  teleport(
    () => Math.max(0, target.getBoundingClientRect().top + window.pageYOffset - 12),
    () => {
      target.setAttribute('tabindex', '-1')
      target.focus({ preventScroll: true })
      arrive(target)
    }
  )
}

/** Fade-jump all the way back to the top. */
export function scrollToTop() {
  try { history.pushState(null, '', window.location.pathname + window.location.search) } catch (e) { /* ignore */ }
  teleport(() => 0, () => { document.getElementById('main')?.focus({ preventScroll: true }) })
}
