import { useEffect, useRef } from 'react'
import { pointer, prefersReducedMotion } from '../hooks/useMotion'
import { pickStarColor } from '../starColors'

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k
// strength of the Milky Way haze. 0 = pure black sky with stars only; try 0.1-0.2 for a faint haze
const HAZE = 0
const gauss = () => (Math.random() + Math.random() + Math.random() - 1.5) / 0.75 // about -2..2

// Milky Way colours: cool outer haze -> dusty mid -> warm red-tinted core
const OUTER = [95, 115, 200], MID = [170, 135, 175], CORE = [255, 120, 110]

/** Paints a realistic night sky once: a Milky Way band with dust lanes plus thousands of real-coloured stars. */
function paint(c) {
  const W = c.width, H = c.height
  const ctx = c.getContext('2d')
  ctx.clearRect(0, 0, W, H)
  const u = Math.min(W, H) / 900

  // diagonal band, top-left to bottom-right, brightest toward the lower core
  const p0 = { x: 0.2 * W, y: -0.08 * H }, p1 = { x: 0.78 * W, y: 1.08 * H }
  const dx = p1.x - p0.x, dy = p1.y - p0.y, len = Math.hypot(dx, dy)
  const nx = -dy / len, ny = dx / len
  const center = (t) => ({ x: p0.x + dx * t + Math.sin(t * 3.1 + 0.8) * 0.05 * W, y: p0.y + dy * t })
  const bulge = (t) => Math.exp(-(((t - 0.68) / 0.3) ** 2))
  const half = (t) => Math.min(W, H) * 0.12 * (0.6 + 0.9 * bulge(t))
  const at = (t, off) => { const p = center(t); return { x: p.x + nx * off, y: p.y + ny * off } }

  const blob = (x, y, r, rgb, a) => {
    const g = ctx.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, `rgba(${rgb},${a})`)
    g.addColorStop(1, `rgba(${rgb},0)`)
    ctx.fillStyle = g
    ctx.fillRect(x - r, y - r, r * 2, r * 2)
  }

  // 1) glowing haze
  ctx.globalCompositeOperation = 'lighter'
  const N = HAZE > 0 ? Math.round(260 + 700 * Math.min(1, (W * H) / (1600 * 900))) : 0
  for (let i = 0; i < N; i++) {
    const t = Math.random(), g = gauss()
    const { x, y } = at(t, g * half(t) * 0.9)
    const r = (40 + Math.random() * 120) * u * (0.6 + 0.8 * bulge(t))
    const a = HAZE * (0.012 + Math.random() * 0.03) * (0.35 + 0.65 * bulge(t)) * Math.exp(-Math.abs(g) * 0.45)
    const base = OUTER.map((v, k) => lerp(v, MID[k], clamp(t * 1.4, 0, 1)))
    const m = clamp((t - 0.5) / 0.35, 0, 1) * (0.5 + Math.random() * 0.5)
    const col = base.map((v, k) => Math.round(lerp(v, CORE[k], m)))
    blob(x, y, r, col.join(','), a)
  }
  // a few big warm-red knots in the core
  for (let i = 0; i < (HAZE > 0 ? 6 : 0); i++) {
    const t = 0.62 + Math.random() * 0.18
    const { x, y } = at(t, gauss() * half(t) * 0.4)
    blob(x, y, (160 + Math.random() * 120) * u, '255,70,80', 0.012)
  }

  // 2) dark dust lanes cut into the glow
  ctx.globalCompositeOperation = 'destination-out'
  for (let i = 0; i < (HAZE > 0 ? 170 : 0); i++) {
    const t = Math.random()
    const { x, y } = at(t, gauss() * half(t) * 0.35)
    blob(x, y, (14 + Math.random() * 46) * u * (0.7 + bulge(t)), '0,0,0', 0.07 + Math.random() * 0.16)
  }

  // 3) dense faint stars (more of them inside the band), in real spectral colours
  ctx.globalCompositeOperation = 'source-over'
  const n = clamp(Math.round((W * H) / 420), 1200, 7000)
  for (let i = 0; i < n; i++) {
    let x, y
    if (Math.random() < 0.5) { x = Math.random() * W; y = Math.random() * H }
    else { const t = Math.random(); ({ x, y } = at(t, gauss() * half(t) * 1.3)) }
    if (x < 0 || y < 0 || x > W || y > H) continue
    const mag = Math.pow(Math.random(), 3.2) // lots of faint stars, a few bright ones
    const size = (0.55 + mag * 1.5) * (W / 1900 + 0.6)
    const col = pickStarColor()
    if (mag > 0.85) blob(x, y, size * 5, col, 0.09 * mag)
    ctx.fillStyle = `rgba(${col},${(0.14 + mag * 0.7).toFixed(2)})`
    if (size > 1.2) { ctx.beginPath(); ctx.arc(x, y, size * 0.6, 0, 6.2832); ctx.fill() }
    else ctx.fillRect(x, y, size, size)
  }
}

export default function Sky() {
  const ref = useRef(null)

  useEffect(() => {
    const c = ref.current
    const still = prefersReducedMotion()
    let raf = 0, timer = 0, idle = 0, lw = 0, lh = 0

    const build = () => {
      const dpr = Math.min(window.devicePixelRatio || 1, 1.25)
      c.width = Math.round(window.innerWidth * 1.12 * dpr)
      c.height = Math.round(window.innerHeight * 1.12 * dpr)
      paint(c)
      c.classList.add('ready')
    }
    // paint after first paint so the page appears instantly, then fade the sky in
    const schedule = (ms = 0) => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        if ('requestIdleCallback' in window) idle = requestIdleCallback(build, { timeout: 600 })
        else build()
      }, ms)
    }
    lw = window.innerWidth; lh = window.innerHeight
    schedule(30)

    const onResize = () => {
      if (window.innerWidth === lw && Math.abs(window.innerHeight - lh) < 150) return
      lw = window.innerWidth; lh = window.innerHeight
      schedule(200)
    }
    window.addEventListener('resize', onResize)

    // very slow parallax: the sky drifts a little with the pointer and as you scroll the page
    const tick = () => {
      const mx = window.innerWidth * 0.06, my = window.innerHeight * 0.06
      const max = Math.max(1, document.documentElement.scrollHeight - window.innerHeight)
      const p = clamp(window.pageYOffset / max, 0, 1)
      const x = -pointer.x * mx * 0.5
      const y = (0.5 - p) * my * 1.5 - pointer.y * my * 0.3
      const rot = Math.sin(performance.now() / 1000 * 0.05) * 1.6 // slow, smooth sway (degrees)
      c.style.transform = `translate3d(${x.toFixed(2)}px,${y.toFixed(2)}px,0) rotate(${rot.toFixed(3)}deg)`
      raf = requestAnimationFrame(tick)
    }
    if (!still) raf = requestAnimationFrame(tick)

    return () => {
      cancelAnimationFrame(raf)
      clearTimeout(timer)
      if (idle && 'cancelIdleCallback' in window) cancelIdleCallback(idle)
      window.removeEventListener('resize', onResize)
    }
  }, [])

  return <canvas id="sky" ref={ref} aria-hidden="true" />
}
