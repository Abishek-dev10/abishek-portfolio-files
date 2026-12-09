import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from './useMotion'
import { START_DELAY } from '../components/Loader'

/**
 * Makes a fixed-position element fly around the whole viewport on a smooth, looping path.
 *  - pauses (hovers in place) while pointed at / focused, or when `paused` is true
 *  - flies back to its dock (bottom-right corner) when `docked` is true
 *  - writes its velocity to the returned ref so the 3D ship can bank and lean into turns
 */
export default function useRoam(wrapRef, { docked, paused, enabled = true }) {
  const live = useRef({ docked, paused })
  live.current = { docked, paused }
  const motion = useRef({ vx: 0, vy: 0 })

  useEffect(() => {
    const wrap = wrapRef.current
    if (!wrap) return
    const roam = enabled && !prefersReducedMotion()
    const coarse = !!window.matchMedia?.('(pointer: coarse)').matches

    // safe-area insets (iPhone notch / home bar) measured through a hidden probe
    const probe = document.createElement('div')
    probe.setAttribute('aria-hidden', 'true')
    probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;padding:0 env(safe-area-inset-right,0px) env(safe-area-inset-bottom,0px) 0'
    document.body.appendChild(probe)

    let vw = 0, vh = 0, S = 96, insR = 0, insB = 0
    const measure = () => {
      vw = window.innerWidth; vh = window.innerHeight
      S = wrap.offsetWidth || 96
      const cs = getComputedStyle(probe)
      insR = parseFloat(cs.paddingRight) || 0
      insB = parseFloat(cs.paddingBottom) || 0
    }
    measure()

    const dock = () => ({ x: vw - 6 - insR - S / 2, y: vh - 6 - insB - S / 2 })
    const pos = { ...dock() }
    let side = ''
    const place = () => {
      wrap.style.transform = `translate3d(${(pos.x - S / 2).toFixed(1)}px,${(pos.y - S / 2).toFixed(1)}px,0)`
      const s = pos.x > vw / 2 ? 'left' : 'right' // which side the speech bubble opens to
      if (s !== side) { side = s; wrap.dataset.side = s }
    }
    place()

    const onResize = () => { measure(); if (!roam) { Object.assign(pos, dock()); place() } }
    window.addEventListener('resize', onResize)

    if (!roam) {
      return () => { window.removeEventListener('resize', onResize); probe.remove() }
    }

    // Lissajous-style loop: sweeps the whole screen without ever repeating exactly
    const pathPos = (ph) => {
      const m = S / 2 + 12
      const ax = Math.max(0, vw / 2 - m), ay = Math.max(0, vh / 2 - m)
      return {
        x: vw / 2 + ax * 0.96 * Math.sin(ph * 0.23 + 0.6) + Math.sin(ph * 1.9) * 10,
        y: vh / 2 + ay * 0.94 * Math.sin(ph * 0.37) + Math.cos(ph * 1.4) * 10,
      }
    }

    let hover = false
    const on = () => { hover = true }
    const off = (e) => { if (!e.relatedTarget || !wrap.contains(e.relatedTarget)) hover = false }
    wrap.addEventListener('pointerover', on)
    wrap.addEventListener('pointerout', off)
    wrap.addEventListener('focusin', on)
    wrap.addEventListener('focusout', off)

    let ph = Math.random() * 20, sp = 0, last = 0, raf = 0, parkedBefore = true, leftAt = 0
    const takeOff = performance.now() / 1000 + START_DELAY + 2.5 // sit at the dock while the page loads

    const frame = (now) => {
      raf = requestAnimationFrame(frame)
      const t = now / 1000
      const dt = Math.min(0.05, last ? t - last : 0.016)
      last = t
      if (dt <= 0) return

      const { docked: d, paused: p } = live.current
      const park = d || t < takeOff
      if (parkedBefore && !park) leftAt = t
      parkedBefore = park

      const maxSpeed = coarse ? 0.55 : 1 // slower on touch screens so it is easy to tap
      const want = park || p || hover ? 0 : maxSpeed
      sp += (want - sp) * (1 - Math.exp(-dt * 3.5))
      ph += dt * sp

      const target = park ? dock() : pathPos(ph)
      // gentle departure from the dock, tighter once it is cruising
      const rate = park ? 3 : 2.2 + 2.8 * Math.min(1, (t - leftAt) / 3)
      const k = 1 - Math.exp(-dt * rate)
      const px = pos.x, py = pos.y
      pos.x += (target.x - pos.x) * k
      pos.y += (target.y - pos.y) * k

      const m = motion.current
      m.vx += ((pos.x - px) / dt - m.vx) * 0.15
      m.vy += ((pos.y - py) / dt - m.vy) * 0.15
      place()
    }
    raf = requestAnimationFrame(frame)

    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
      wrap.removeEventListener('pointerover', on)
      wrap.removeEventListener('pointerout', off)
      wrap.removeEventListener('focusin', on)
      wrap.removeEventListener('focusout', off)
      probe.remove()
    }
  }, [wrapRef, enabled])

  return motion
}
