import { useEffect, useRef } from 'react'
import { pointer, prefersReducedMotion } from '../hooks/useMotion'

const TINTS = ['0,240,255', '255,46,147', '255,255,255', '160,120,255']
const Z_MIN = 30      // closest a star gets before it flies past the camera
const Z_MAX = 1000    // far plane
const F = 1000        // focal length (== Z_MAX so the far plane maps 1:1 to the screen)
const BASE_SPEED = 22 // gentle idle drift forward (depth units / second)
const TRAIL = 0.075   // seconds of motion drawn as a streak
const SCROLL_GAIN = 0.7
const MAX_SPEED = 3600

const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/**
 * 3D starfield. The camera flies forward while you scroll down and backward while
 * you scroll up; the faster you scroll (or the nav jumps), the longer the stars streak.
 */
export default function Stars() {
  const ref = useRef(null)

  useEffect(() => {
    const c = ref.current
    const ctx = c.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const still = prefersReducedMotion()
    let w = 0, h = 0, stars = [], raf = 0, last = 0
    let lastY = window.pageYOffset, vs = 0 // smoothed scroll velocity (px/s)

    // put a star at depth z, at a random spot that lands on screen at that depth
    const place = (s, z) => {
      s.z = z
      s.x = rand(-0.58, 0.58) * w * (z / F)
      s.y = rand(-0.58, 0.58) * h * (z / F)
    }

    const build = () => {
      w = window.innerWidth; h = window.innerHeight
      c.width = w * dpr; c.height = h * dpr
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0)
      const n = Math.round(clamp((w * h) / 7000, 90, 260))
      stars = Array.from({ length: n }, () => {
        const s = {
          r: Math.random() * 1.1 + 0.5,
          t: TINTS[Math.floor(Math.random() * TINTS.length)],
          p: Math.random() * 6.28,
          s: Math.random() * 0.8 + 0.4,
        }
        place(s, rand(Z_MIN, Z_MAX))
        return s
      })
    }

    const draw = (ts) => {
      const rawDt = last ? (ts - last) / 1000 : 0.016
      const dt = clamp(rawDt, 0.001, 0.05)
      last = ts

      // scroll velocity -> forward / backward camera speed
      const y = window.pageYOffset
      const raw = (y - lastY) / Math.max(rawDt, 0.001)
      lastY = y
      vs += (clamp(raw, -9000, 9000) - vs) * (1 - Math.exp(-dt * 8))
      const vz = still ? 0 : clamp(BASE_SPEED + vs * SCROLL_GAIN, -MAX_SPEED, MAX_SPEED)

      // vanishing point shifts slightly with the pointer
      const cx = w / 2 - pointer.x * 50
      const cy = h / 2 - pointer.y * 36

      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'

      for (const s of stars) {
        s.z -= vz * dt

        let k = F / s.z
        let sx = cx + s.x * k, sy = cy + s.y * k
        if (s.z < Z_MIN || Math.abs(sx - cx) > w * 0.58 || Math.abs(sy - cy) > h * 0.58) {
          if (vz >= 0) place(s, Z_MAX - rand(0, 70))       // flew past: respawn far away
          else place(s, Z_MIN + rand(10, 90))             // going backward: respawn near
          k = F / s.z; sx = cx + s.x * k; sy = cy + s.y * k
        } else if (s.z > Z_MAX) {
          place(s, Z_MIN + rand(10, 90))
          k = F / s.z; sx = cx + s.x * k; sy = cy + s.y * k
        }

        const depth = 1 - (s.z - Z_MIN) / (Z_MAX - Z_MIN)           // 0 far .. 1 near
        const size = s.r * (0.45 + depth * 1.7)
        const fade = clamp((Z_MAX - s.z) / 140, 0, 1) * clamp((s.z - Z_MIN) / 60, 0, 1)
        const twinkle = still ? 0.8 : 0.55 + 0.45 * Math.sin((ts / 1000) * s.s + s.p)
        const a = (0.25 + 0.75 * (0.35 + depth * 0.65)) * twinkle * fade
        if (a <= 0.01) continue

        // streak = where the star was a moment ago
        const tz = Math.max(1, s.z + vz * TRAIL)
        const tk = F / tz
        let tx = cx + s.x * tk, ty = cy + s.y * tk
        const dx = tx - sx, dy = ty - sy
        const len = Math.hypot(dx, dy)
        const col = `rgba(${s.t},${a.toFixed(2)})`

        if (len > size * 1.3) {
          if (len > 280) { tx = sx + (dx / len) * 280; ty = sy + (dy / len) * 280 }
          ctx.strokeStyle = col
          ctx.lineWidth = Math.max(0.8, size)
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(tx, ty); ctx.stroke()
        } else {
          ctx.fillStyle = col
          ctx.beginPath(); ctx.arc(sx, sy, size, 0, 6.2832); ctx.fill()
        }
      }
      if (!still) raf = requestAnimationFrame(draw)
    }

    build()
    draw(0)
    if (!still) raf = requestAnimationFrame(draw)

    let lw = window.innerWidth, lh = window.innerHeight
    const onResize = () => {
      if (window.innerWidth === lw && Math.abs(window.innerHeight - lh) < 150) return
      lw = window.innerWidth; lh = window.innerHeight
      build()
      if (still) draw(0)
    }
    window.addEventListener('resize', onResize)
    return () => {
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return <canvas id="stars" ref={ref} aria-hidden="true" />
}
