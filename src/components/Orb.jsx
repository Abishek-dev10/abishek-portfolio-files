import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { pointer, prefersReducedMotion } from '../hooks/useMotion'

const TAU = Math.PI * 2
const A = 2.7
const Z = 0.7
const NAMES = ['Plan', 'Code', 'Build', 'Test', 'Release', 'Deploy', 'Operate', 'Monitor']

// keep colours identical to the original hand-written page
THREE.ColorManagement.enabled = false

function lem(t, v) {
  const sn = Math.sin(t), cs = Math.cos(t), d = 1 + sn * sn
  return v.set((A * cs) / d, (A * sn * cs) / d, Z * sn)
}
const ad = (x, y) => {
  const d = Math.abs(x - y) % TAU
  return d > Math.PI ? TAU - d : d
}

function makeLabel(text) {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 256; c.height = 64
  g.fillStyle = 'rgba(5,2,11,0.78)'; g.fillRect(2, 8, 252, 48)
  g.strokeStyle = 'rgba(0,240,255,0.6)'; g.lineWidth = 2; g.strokeRect(2, 8, 252, 48)
  g.fillStyle = '#EBE4FF'; g.font = '500 26px ui-monospace, Menlo, Consolas, monospace'
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 128, 33)
  return new THREE.CanvasTexture(c)
}

/** 3D DevOps infinity loop (Dev loop left, Ops loop right) with travelling packets. */
function useThreeOrb(ref, enabled, onFail) {
  useEffect(() => {
    if (!enabled) return
    const cv = ref.current
    const reduce = prefersReducedMotion()
    let renderer, raf, visible = true, disposed = false
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true })
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace
      const scene = new THREE.Scene()
      const camera = new THREE.PerspectiveCamera(40, 1, 0.1, 50)
      camera.position.set(0, 0, 7.6)
      const group = new THREE.Group()
      scene.add(group)

      const C1 = new THREE.Color(0x00f0ff), C2 = new THREE.Color(0xff2e93)
      const pts = []
      for (let i = 0; i < 240; i++) pts.push(lem((i / 240) * TAU, new THREE.Vector3()))
      const curve = new THREE.CatmullRomCurve3(pts, true)
      const tube = new THREE.TubeGeometry(curve, 400, 0.07, 10, true)
      const pos = tube.attributes.position
      const col = new Float32Array(pos.count * 3), tmp = new THREE.Color()
      for (let i = 0; i < pos.count; i++) {
        tmp.copy(C1).lerp(C2, Math.min(1, Math.max(0, (pos.getX(i) / A + 1) / 2)))
        col[i * 3] = tmp.r; col[i * 3 + 1] = tmp.g; col[i * 3 + 2] = tmp.b
      }
      tube.setAttribute('color', new THREE.BufferAttribute(col, 3))
      group.add(new THREE.Mesh(tube, new THREE.MeshBasicMaterial({ vertexColors: true })))
      group.add(new THREE.Mesh(
        new THREE.TubeGeometry(curve, 200, 0.2, 8, true),
        new THREE.MeshBasicMaterial({ color: 0x9a5bff, transparent: true, opacity: 0.14, blending: THREE.AdditiveBlending, depthWrite: false })
      ))

      const nodes = NAMES.map((name, k) => {
        const tk = Math.PI * (0.625 + 0.25 * k)
        const p = lem(tk, new THREE.Vector3())
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.15, 16, 12), new THREE.MeshBasicMaterial({ color: k < 4 ? 0x00f0ff : 0xff2e93 }))
        m.position.copy(p)
        group.add(m)
        const inner = Math.abs(p.x) < 1
        const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: makeLabel(name), transparent: true, depthTest: false }))
        sp.position.set(p.x + (inner ? Math.sign(p.x) * 0.55 : 0), p.y + Math.sign(p.y) * (inner ? 0.5 : 0.55), p.z)
        sp.scale.set(1.3, 0.34, 1)
        sp.renderOrder = 10
        group.add(sp)
        return { m, t: tk }
      })

      const packets = [0, 1, 2, 3].map((i) => {
        const m = new THREE.Mesh(new THREE.SphereGeometry(0.1, 12, 10), new THREE.MeshBasicMaterial({ color: 0xffffff }))
        group.add(m)
        const q = { t: (i * Math.PI) / 2, m }
        lem(q.t, m.position)
        return q
      })

      const size = () => {
        const w = cv.clientWidth || 300, h = cv.clientHeight || 220
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.5))
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
        renderer.render(scene, camera)
      }
      size()
      window.addEventListener('resize', size)

      // hover zoom
      let zc = 0, zt = 0
      const zin = () => { zt = 1 }, zout = () => { zt = 0 }
      if (!reduce) {
        cv.addEventListener('pointerenter', zin)
        cv.addEventListener('pointerleave', zout)
        cv.addEventListener('pointercancel', zout)
      }

      const io = 'IntersectionObserver' in window
        ? new IntersectionObserver((e) => { visible = e[0].isIntersecting })
        : null
      io?.observe(cv)

      const t0 = performance.now()
      let prev = t0
      const frame = (now) => {
        if (disposed) return
        if (visible) {
          const t = (now - t0) / 1000
          const dt = Math.min(0.05, (now - prev) / 1000)
          prev = now
          zc += (zt - zc) * 0.08
          camera.position.z = 7.6 - 2.1 * zc
          group.rotation.y = reduce ? 0.35 : Math.sin(t * 0.5) * 0.55 + pointer.x * 0.6
          group.rotation.x = 0.22 + pointer.y * 0.4 + (reduce ? 0 : Math.sin(t * 0.37) * 0.06)
          if (!reduce) {
            packets.forEach((q) => { q.t += dt * 0.55; lem(q.t, q.m.position) })
            nodes.forEach((n) => {
              let near = 9
              packets.forEach((q) => { near = Math.min(near, ad(q.t, n.t)) })
              n.m.scale.setScalar(1 + 0.9 * Math.max(0, 1 - near / 0.35))
            })
          }
          renderer.render(scene, camera)
        }
        if (!reduce) raf = requestAnimationFrame(frame)
      }
      raf = requestAnimationFrame(frame)

      return () => {
        disposed = true
        cancelAnimationFrame(raf)
        window.removeEventListener('resize', size)
        cv.removeEventListener('pointerenter', zin)
        cv.removeEventListener('pointerleave', zout)
        cv.removeEventListener('pointercancel', zout)
        io?.disconnect()
        scene.traverse((o) => {
          o.geometry?.dispose?.()
          if (o.material) { o.material.map?.dispose?.(); o.material.dispose?.() }
        })
        renderer.dispose()
      }
    } catch (err) {
      renderer?.dispose?.()
      onFail()
    }
  }, [ref, enabled, onFail])
}

/** 2D fallback when WebGL is unavailable. */
function useCanvasOrb(ref, enabled) {
  useEffect(() => {
    if (!enabled) return
    const c = ref.current
    const g = c.getContext('2d')
    if (!g) return
    const reduce = prefersReducedMotion()
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5)
    const t0 = performance.now()
    const packets = [0, 1.57, 3.14, 4.71]
    let w = 0, h = 0, raf, visible = true

    const P = (t, ry, rx) => {
      const sn = Math.sin(t), cs = Math.cos(t), d = 1 + sn * sn
      const x = (A * cs) / d, y = (A * sn * cs) / d, z = Z * sn
      const x1 = x * Math.cos(ry) + z * Math.sin(ry), z1 = -x * Math.sin(ry) + z * Math.cos(ry)
      const y1 = y * Math.cos(rx) - z1 * Math.sin(rx), z2 = y * Math.sin(rx) + z1 * Math.cos(rx)
      const k = 7.6 / (7.6 - z2), sc = Math.min(w / 6.4, h / 2.6)
      return { x: w / 2 + x1 * k * sc, y: h / 2 - y1 * k * sc, f: (x / A + 1) / 2 }
    }
    const paint = (now) => {
      const t = (now - t0) / 1000
      const ry = reduce ? 0.35 : Math.sin(t * 0.5) * 0.55 + pointer.x * 0.6
      const rx = 0.22 + pointer.y * 0.4
      const N = 180
      g.clearRect(0, 0, w, h)
      g.lineCap = 'round'
      for (let i = 0; i < N; i++) {
        const a = P((i / N) * TAU, ry, rx), b = P(((i + 1) / N) * TAU, ry, rx)
        g.beginPath(); g.moveTo(a.x, a.y); g.lineTo(b.x, b.y)
        g.strokeStyle = 'rgba(154,91,255,0.16)'; g.lineWidth = 11; g.stroke()
        g.strokeStyle = `rgb(${Math.round(a.f * 255)},${Math.round(240 - a.f * 194)},${Math.round(255 - a.f * 108)})`
        g.lineWidth = 3; g.stroke()
      }
      for (let i = 0; i < 8; i++) {
        const a = P(Math.PI * (0.625 + 0.25 * i), ry, rx)
        g.beginPath(); g.arc(a.x, a.y, 4.5, 0, TAU); g.fillStyle = i < 4 ? '#00f0ff' : '#ff2e93'; g.fill()
      }
      packets.forEach((p) => {
        const a = P(p + (reduce ? 0 : t * 0.55), ry, rx)
        g.beginPath(); g.arc(a.x, a.y, 3.2, 0, TAU); g.fillStyle = '#fff'; g.fill()
      })
    }
    const size = () => {
      w = c.clientWidth || 300; h = c.clientHeight || 220
      c.width = w * dpr; c.height = h * dpr
      g.setTransform(dpr, 0, 0, dpr, 0, 0)
      paint(performance.now())
    }
    size()
    window.addEventListener('resize', size)
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((e) => { visible = e[0].isIntersecting }) : null
    io?.observe(c)
    const loop = (now) => { if (visible) paint(now); raf = requestAnimationFrame(loop) }
    if (!reduce) raf = requestAnimationFrame(loop)
    return () => { cancelAnimationFrame(raf); window.removeEventListener('resize', size); io?.disconnect() }
  }, [ref, enabled])
}

export default function Orb() {
  const glRef = useRef(null)
  const flatRef = useRef(null)
  const [fallback, setFallback] = useState(false)
  const fail = useRef(() => setFallback(true)).current

  useThreeOrb(glRef, !fallback, fail)
  useCanvasOrb(flatRef, fallback)

  return fallback
    ? <canvas id="orb" key="2d" ref={flatRef} aria-hidden="true" />
    : <canvas id="orb" key="gl" ref={glRef} aria-hidden="true" />
}
