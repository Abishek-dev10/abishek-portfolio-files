import { useEffect, useRef } from 'react'
import { pointer, prefersReducedMotion } from '../hooks/useMotion'
import { pickStarColor } from '../starColors'

const Z_MIN = 30        // closest a star gets before it flies past the camera
const Z_MAX = 1000      // far plane
const F = 1000          // focal length (== Z_MAX so the far plane maps 1:1 to the screen)
const BASE_SPEED = 55   // constant, gentle flight through space (depth units / second)
const ROLL = 0.014      // slow roll of the whole field (radians / second)
const TRAIL = 0.06      // seconds of motion drawn as a streak
const SCROLL_GAIN = 0.55
const MAX_SPEED = 3200

const rand = (a, b) => a + Math.random() * (b - a)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

/**
 * 3D starfield that is always drifting: a smooth, steady flight through space with a very slow roll.
 * Scrolling speeds the flight up (down = forward, up = backward) and stretches stars into streaks.
 * Every motion is eased and frame-time smoothed so it stays fluid even if a frame is late.
 */
export default function Stars() {
  const ref = useRef(null)

  useEffect(() => {
    const c = ref.current
    const ctx = c.getContext('2d')
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const still = prefersReducedMotion()
    let w = 0, h = 0, stars = [], raf = 0, last = 0
    let lastY = window.pageYOffset
    let vs = 0        // smoothed scroll velocity (px/s)
    let vzS = BASE_SPEED // smoothed flight speed
    let dtS = 0.016   // smoothed frame time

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
      const n = Math.round(clamp((w * h) / 1300, 500, 1600))
      stars = Array.from({ length: n }, () => {
        const s = {
          r: 0.35 + Math.pow(Math.random(), 2.2) * 1.6,
          t: pickStarColor(),
          p: Math.random() * 6.28,
          s: Math.random() * 0.5 + 0.25, // slow twinkle
        }
        place(s, rand(Z_MIN, Z_MAX))
        return s
      })
    }

    const draw = (ts) => {
      const rawDt = last ? (ts - last) / 1000 : 0.016
      last = ts
      // smooth the frame time so a single late frame never makes the stars jump
      dtS += (clamp(rawDt, 0.001, 0.05) - dtS) * 0.15
      const dt = dtS

      // scroll velocity (eased) -> extra flight speed
      const y = window.pageYOffset
      const raw = (y - lastY) / Math.max(rawDt, 0.001)
      lastY = y
      vs += (clamp(raw, -6000, 6000) - vs) * (1 - Math.exp(-dt * 4))
      const target = still ? 0 : clamp(BASE_SPEED + vs * SCROLL_GAIN, -MAX_SPEED, MAX_SPEED)
      vzS += (target - vzS) * (1 - Math.exp(-dt * 5)) // second easing stage = silky speed changes
      const vz = vzS

      // slow roll around the vanishing point
      const ang = still ? 0 : ROLL * dt
      const cs = Math.cos(ang), sn = Math.sin(ang)

      // vanishing point shifts slightly with the pointer
      const cx = w / 2 - pointer.x * 50
      const cy = h / 2 - pointer.y * 36

      ctx.clearRect(0, 0, w, h)
      ctx.lineCap = 'round'

      for (const s of stars) {
        s.z -= vz * dt
        if (ang) { const nx = s.x * cs - s.y * sn; s.y = s.x * sn + s.y * cs; s.x = nx }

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
        const fade = clamp((Z_MAX - s.z) / 160, 0, 1) * clamp((s.z - Z_MIN) / 80, 0, 1)
        const twinkle = still ? 0.85 : 0.72 + 0.28 * Math.sin((ts / 1000) * s.s + s.p)
        const a = 0.8 * (0.25 + 0.75 * (0.35 + depth * 0.65)) * twinkle * fade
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
        } else if (size < 1.1) {
          ctx.fillStyle = col
          ctx.fillRect(sx - size, sy - size, size * 2, size * 2)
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
