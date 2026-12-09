import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../hooks/useMotion'

THREE.ColorManagement.enabled = false

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k

/** How the hero reacts to each assistant state. */
const MODES = {
  idle:      { visor: 0xff2d3d, core: 0xffd9dd, ring: 1,   thrust: 1,   pulse: 2 },
  thinking:  { visor: 0xffd9dd, core: 0xff8a94, ring: 4,   thrust: 1.5, pulse: 8 },
  listening: { visor: 0xff8a94, core: 0xff2d3d, ring: 2.5, thrust: 1.3, pulse: 5 },
  speaking:  { visor: 0xff2d3d, core: 0xffd9dd, ring: 2,   thrust: 1.4, pulse: 10 },
}

const basic = (color) => new THREE.MeshBasicMaterial({ color })
const glow = (color, opacity) =>
  new THREE.MeshBasicMaterial({ color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })

function buildHero() {
  const scene = new THREE.Scene()
  const root = new THREE.Group()  // floats, rolls into turns, faces the direction of travel
  const hero = new THREE.Group()  // leans forward while flying
  root.add(hero)
  scene.add(root)

  const armor = new THREE.MeshPhongMaterial({ color: 0xb3122a, emissive: 0x2a0309, specular: 0xff9aa5, shininess: 80 })
  const silver = new THREE.MeshPhongMaterial({ color: 0xe9e6ee, emissive: 0x1a0a0e, specular: 0xffffff, shininess: 110 })
  const suit = new THREE.MeshPhongMaterial({ color: 0x1a1420, emissive: 0x08040a, specular: 0x553344, shininess: 40 })
  const visorMat = basic(0xff2d3d)
  const coreMat = basic(0xffd9dd)

  /* ----- torso ----- */
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.17, 0.46, 8), armor)
  torso.scale.z = 0.72
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.18, 0.07, 8), silver)
  belt.position.y = -0.25; belt.scale.z = 0.72
  const pelvis = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.15, 0.16, 8), suit)
  pelvis.position.y = -0.35; pelvis.scale.z = 0.7
  const neck = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.08, 0.08, 10), suit)
  neck.position.y = 0.27
  hero.add(torso, belt, pelvis, neck)

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.115, 0.115, 0.02, 6), silver)
  plate.rotation.x = Math.PI / 2; plate.position.set(0, 0.06, 0.158)
  const ringFrame = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.012, 8, 24), silver)
  ringFrame.position.set(0, 0.06, 0.172)
  const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.06), coreMat)
  core.position.set(0, 0.06, 0.18)
  hero.add(plate, ringFrame, core)

  /* ----- head ----- */
  const head = new THREE.Group()
  head.position.y = 0.44
  const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.19, 28, 20), silver)
  helmet.scale.set(1, 1.12, 1.05)
  const frame = new THREE.Mesh(new THREE.SphereGeometry(0.17, 24, 16), suit)
  frame.scale.set(1, 0.36, 0.52); frame.position.set(0, 0.01, 0.13)
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.16, 24, 16), visorMat)
  visor.scale.set(0.95, 0.26, 0.5); visor.position.set(0, 0.012, 0.145)
  const crest = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.1, 0.24), armor)
  crest.position.set(0, 0.2, -0.02); crest.rotation.x = 0.12
  head.add(helmet, frame, visor, crest)
  ;[-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.SphereGeometry(0.045, 12, 10), armor)
    ear.position.set(s * 0.19, 0, 0)
    head.add(ear)
  })
  hero.add(head)

  /* ----- arms ----- */
  const makeArm = (side) => {
    const shoulder = new THREE.Group()
    shoulder.position.set(side * 0.3, 0.17, 0)
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.115, 16, 12), armor)
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.06, 0.17, 6, 10), suit)
    upper.position.y = -0.17
    const elbow = new THREE.Group()
    elbow.position.y = -0.3
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.065, 0.17, 6, 10), armor)
    fore.position.y = -0.15
    const hand = new THREE.Mesh(new THREE.SphereGeometry(0.07, 12, 10), silver)
    hand.position.y = -0.3
    elbow.add(fore, hand)
    shoulder.add(pad, upper, elbow)
    hero.add(shoulder)
    return { shoulder, elbow }
  }
  const armL = makeArm(-1), armR = makeArm(1)

  /* ----- legs with jet boots ----- */
  const flames = []
  const makeLeg = (side) => {
    const hip = new THREE.Group()
    hip.position.set(side * 0.1, -0.4, 0)
    const thigh = new THREE.Mesh(new THREE.CapsuleGeometry(0.075, 0.2, 6, 10), suit)
    thigh.position.y = -0.17
    const knee = new THREE.Group()
    knee.position.y = -0.32
    const shin = new THREE.Mesh(new THREE.CapsuleGeometry(0.07, 0.18, 6, 10), armor)
    shin.position.y = -0.16
    const boot = new THREE.Mesh(new THREE.CylinderGeometry(0.075, 0.1, 0.11, 10), silver)
    boot.position.y = -0.36
    const outer = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.55, 16, 1, true), glow(0xff2d3d, 0.6))
    outer.rotation.x = Math.PI; outer.position.y = -0.66
    const inner = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.35, 12, 1, true), glow(0xffd9dd, 0.85))
    inner.rotation.x = Math.PI; inner.position.y = -0.56
    knee.add(shin, boot, outer, inner)
    hip.add(thigh, knee)
    hero.add(hip)
    flames.push(outer, inner)
    return { hip, knee, outer, inner }
  }
  const legL = makeLeg(-1), legR = makeLeg(1)

  /* ----- back thruster pack ----- */
  const pack = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.26, 0.1), suit)
  pack.position.set(0, 0.04, -0.15)
  hero.add(pack)
  const backFlames = []
  ;[-1, 1].forEach((s) => {
    const n = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.1, 10), silver)
    n.rotation.x = Math.PI / 2; n.position.set(s * 0.08, 0.02, -0.22)
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.5, 12, 1, true), glow(0xff2d3d, 0.55))
    f.rotation.x = -Math.PI / 2; f.position.set(s * 0.08, 0.02, -0.5)
    hero.add(n, f)
    backFlames.push(f)
  })

  /* ----- energy ring with orbiting drones ----- */
  const ringTilt = new THREE.Group()
  ringTilt.rotation.set(1.15, 0, 0.35)
  const ringSpin = new THREE.Group()
  ringTilt.add(ringSpin)
  ringSpin.add(new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.012, 8, 96), glow(0xff2d3d, 0.55)))
  const drones = [0, 1, 2].map((i) => {
    const d = new THREE.Mesh(new THREE.OctahedronGeometry(0.055), basic(i === 0 ? 0xffd9dd : 0xff2d3d))
    const a = (i / 3) * TAU
    d.position.set(Math.cos(a) * 0.8, Math.sin(a) * 0.8, 0)
    ringSpin.add(d)
    return d
  })
  root.add(ringTilt)

  /* ----- lights ----- */
  scene.add(new THREE.AmbientLight(0xffffff, 1.5))
  const key = new THREE.DirectionalLight(0xffffff, 2.2)
  key.position.set(2, 3, 4)
  const redLight = new THREE.PointLight(0xff1f3d, 25, 9)
  redLight.position.set(-2.6, 0.5, 2.6)
  const paleLight = new THREE.PointLight(0xffd9dd, 18, 9)
  paleLight.position.set(2.6, -1, 2)
  scene.add(key, redLight, paleLight)

  hero.scale.setScalar(0.85)
  return { scene, root, hero, head, visor, visorMat, core, coreMat, armL, armR, legL, legR, flames, backFlames, ringSpin, drones }
}

/**
 * An original armored space-hero robot: it flies with a forward lean, leans into turns, waves on hover,
 * and its visor / chest core / energy ring react to the assistant state (listening, thinking, speaking).
 */
export default function HeroBot({ mode = 'idle', fallback, motionRef }) {
  const ref = useRef(null)
  const modeRef = useRef(mode)
  const [failed, setFailed] = useState(false)
  modeRef.current = mode

  useEffect(() => {
    const cv = ref.current
    if (!cv || failed) return
    const reduce = prefersReducedMotion()
    let renderer, raf = 0, disposed = false
    try {
      renderer = new THREE.WebGLRenderer({ canvas: cv, alpha: true, antialias: true, powerPreference: 'low-power' })
      renderer.outputColorSpace = THREE.LinearSRGBColorSpace
      renderer.setClearColor(0x000000, 0)

      const c = buildHero()
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50)
      camera.position.set(0, 0.1, 5.6)
      camera.lookAt(0, -0.25, 0)

      const size = () => {
        const w = cv.clientWidth || 96, h = cv.clientHeight || 96
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      size()
      window.addEventListener('resize', size)

      const look = { x: 0, y: 0, tx: 0, ty: 0 }
      let hover = false
      const onMove = (e) => {
        const r = cv.getBoundingClientRect()
        look.tx = clamp((e.clientX - (r.left + r.width / 2)) / 500, -1, 1)
        look.ty = clamp((e.clientY - (r.top + r.height / 2)) / 500, -1, 1)
      }
      const enter = () => { hover = true }
      const leave = () => { hover = false }
      if (!reduce) {
        window.addEventListener('pointermove', onMove, { passive: true })
        cv.addEventListener('pointerenter', enter)
        cv.addEventListener('pointerleave', leave)
      }

      const visorTarget = new THREE.Color()
      const coreTarget = new THREE.Color()
      let hoverAmt = 0, wave = 0, bank = 0, pitch = 0, spd = 0, prevT = 0
      const t0 = performance.now()

      const draw = (t) => {
        const dt = clamp(t - prevT, 0, 0.05)
        prevT = t
        const m = MODES[modeRef.current] || MODES.idle

        hoverAmt += ((hover ? 1 : 0) - hoverAmt) * 0.1
        look.x += (look.tx - look.x) * 0.08
        look.y += (look.ty - look.y) * 0.08

        // flight (velocity comes from useRoam)
        const mv = motionRef?.current || { vx: 0, vy: 0 }
        bank += (clamp(mv.vx / 260, -1, 1) - bank) * 0.1
        pitch += (clamp(mv.vy / 300, -1, 1) - pitch) * 0.1
        spd += (Math.hypot(mv.vx, mv.vy) - spd) * 0.1
        const cruise = Math.min(1, spd / 110)

        c.root.position.y = Math.sin(t * 1.6) * 0.07 + hoverAmt * 0.05
        c.root.rotation.z = -bank * 0.55 + Math.sin(t * 1.1) * 0.03
        c.root.rotation.y = bank * 0.7 + Math.sin(t * 0.5) * 0.25 * (1 - cruise)
        c.hero.rotation.x = 0.1 + cruise * 0.55 + pitch * 0.2 // superhero lean while flying

        // head follows the cursor, kept level while leaning
        c.head.rotation.y = look.x * 0.9
        c.head.rotation.x = look.y * 0.5 - cruise * 0.45

        // arms: relaxed -> right fist forward in flight; wave on hover (or now and then when idle)
        const auto = modeRef.current === 'idle' && (t % 8) > 6.4
        wave += ((hover || auto ? 1 : 0) - wave) * 0.12
        const rx = lerp(lerp(0, -2.4, cruise), 0, wave)
        const rz = lerp(lerp(0.25, 0.05, cruise), 2.5 + Math.sin(t * 8) * 0.3, wave)
        c.armR.shoulder.rotation.set(rx, 0, rz)
        c.armR.elbow.rotation.x = -wave * 0.3 - cruise * 0.1
        c.armL.shoulder.rotation.set(cruise * 0.7, 0, -0.25 + Math.sin(t * 1.3) * 0.04)
        c.armL.elbow.rotation.x = -0.15
        ;[c.legL, c.legR].forEach((l, i) => {
          l.hip.rotation.x = Math.sin(t * 1.4 + i) * 0.05
          l.knee.rotation.x = 0.08 + cruise * 0.25
        })

        // jet flames
        const f = m.thrust * (1 + spd / 150) * (1 + 0.18 * Math.sin(t * 30) + 0.1 * Math.sin(t * 47))
        c.legL.outer.scale.set(1, f, 1); c.legR.outer.scale.set(1, f * 0.96, 1)
        c.legL.inner.scale.set(1, f * 0.9, 1); c.legR.inner.scale.set(1, f * 0.88, 1)
        c.backFlames.forEach((b) => b.scale.set(1, 0.4 + cruise * 1.4 + 0.1 * Math.sin(t * 35), 1))

        // visor + chest core react to the assistant state
        visorTarget.setHex(m.visor)
        c.visorMat.color.lerp(visorTarget, 0.15)
        c.visor.scale.y = 0.26 * (modeRef.current === 'speaking' ? 1 + 0.35 * Math.sin(t * 14) : 1)
        coreTarget.setHex(m.core)
        c.coreMat.color.lerp(coreTarget, 0.15)
        c.core.scale.setScalar(1 + 0.25 * Math.sin(t * m.pulse))
        c.core.rotation.y = t * 1.5

        // energy ring + drones
        c.ringSpin.rotation.z += dt * (0.8 * m.ring + hoverAmt * 1.5)
        c.drones.forEach((d) => { d.rotation.x = t * 2; d.rotation.y = t * 1.3 })

        renderer.render(c.scene, camera)
      }

      if (reduce) {
        draw(1.3)
      } else {
        const frame = (now) => {
          if (disposed) return
          if (!document.hidden) draw((now - t0) / 1000)
          raf = requestAnimationFrame(frame)
        }
        raf = requestAnimationFrame(frame)
      }

      return () => {
        disposed = true
        cancelAnimationFrame(raf)
        window.removeEventListener('resize', size)
        window.removeEventListener('pointermove', onMove)
        cv.removeEventListener('pointerenter', enter)
        cv.removeEventListener('pointerleave', leave)
        c.scene.traverse((o) => {
          o.geometry?.dispose?.()
          const mats = Array.isArray(o.material) ? o.material : o.material ? [o.material] : []
          mats.forEach((mt) => mt.dispose?.())
        })
        renderer.dispose()
      }
    } catch (err) {
      renderer?.dispose?.()
      setFailed(true)
    }
  }, [failed])

  if (failed) return fallback || null
  return <canvas ref={ref} className="robot-canvas" aria-hidden="true" />
}
