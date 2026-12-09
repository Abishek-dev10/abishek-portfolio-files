import { useEffect, useRef, useState } from 'react'
import * as THREE from 'three'
import { prefersReducedMotion } from '../hooks/useMotion'

// same colour handling as Orb.jsx so the palette matches the rest of the page
THREE.ColorManagement.enabled = false

const TAU = Math.PI * 2
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k

/** How the craft behaves in each assistant state. */
const MODES = {
  idle:      { eye: 0xff2d3d, eyeScale: 1,    thrust: 1,    rim: 1,   bulb: 0xffd9dd, bulbRate: 4 },
  thinking:  { eye: 0xffd9dd, eyeScale: 0.85, thrust: 1.6,  rim: 2.2, bulb: 0xffd9dd, bulbRate: 9 },
  listening: { eye: 0xff8a94, eyeScale: 1.3,  thrust: 1.4,  rim: 1.6, bulb: 0xff2d3d, bulbRate: 7 },
  speaking:  { eye: 0xff2d3d, eyeScale: 1,    thrust: 1.5,  rim: 1.8, bulb: 0xff2d3d, bulbRate: 12 },
}

const basic = (color, extra = {}) => new THREE.MeshBasicMaterial({ color, ...extra })

function buildCraft() {
  const root = new THREE.Group()   // whole craft: bobs, tilts
  const ship = new THREE.Group()   // yaw sway
  root.add(ship)

  /* ---------- saucer hull ---------- */
  const profile = [
    [0, -0.34], [0.45, -0.36], [0.85, -0.26], [1.25, -0.08], [1.46, 0.04],
    [1.38, 0.13], [1.0, 0.2], [0.6, 0.26], [0, 0.3],
  ].map(([x, y]) => new THREE.Vector2(x, y))
  const hull = new THREE.Mesh(
    new THREE.LatheGeometry(profile, 64),
    new THREE.MeshPhongMaterial({ color: 0x4A2228, emissive: 0x1A0508, specular: 0xFFB3B8, shininess: 90, side: THREE.DoubleSide })
  )
  ship.add(hull)

  const rim = new THREE.Mesh(new THREE.TorusGeometry(1.42, 0.045, 12, 96), basic(0xFF2D3D))
  rim.rotation.x = Math.PI / 2
  rim.position.y = 0.07
  ship.add(rim)

  // chasing rim lights
  const lights = []
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * TAU
    const base = new THREE.Color(i % 2 ? 0xFF2D3D : 0xFFB0B8)
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.065, 12, 10), basic(base.getHex()))
    m.position.set(Math.cos(a) * 1.2, 0.2, Math.sin(a) * 1.2)
    ship.add(m)
    lights.push({ m, base })
  }

  // thruster nozzle + flame
  const nozzle = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 0.14, 24), new THREE.MeshPhongMaterial({ color: 0x2A1216, shininess: 60 }))
  nozzle.position.y = -0.42
  ship.add(nozzle)
  const flameOuter = new THREE.Mesh(
    new THREE.ConeGeometry(0.4, 1.0, 24, 1, true),
    basic(0xFF2D3D, { transparent: true, opacity: 0.5, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  )
  flameOuter.rotation.x = Math.PI
  flameOuter.position.y = -0.98
  const flameInner = new THREE.Mesh(
    new THREE.ConeGeometry(0.22, 0.7, 20, 1, true),
    basic(0xFFD9DD, { transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide })
  )
  flameInner.rotation.x = Math.PI
  flameInner.position.y = -0.84
  ship.add(flameOuter, flameInner)

  /* ---------- cockpit dome (glass) ---------- */
  const dome = new THREE.Mesh(
    new THREE.SphereGeometry(0.9, 40, 20, 0, TAU, 0, Math.PI / 2),
    new THREE.MeshPhongMaterial({ color: 0xFFC9CE, transparent: true, opacity: 0.2, specular: 0xffffff, shininess: 150, depthWrite: false, side: THREE.DoubleSide })
  )
  dome.position.y = 0.26
  dome.renderOrder = 5
  const domeRing = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.035, 10, 64), new THREE.MeshPhongMaterial({ color: 0xFF5C6A, shininess: 80 }))
  domeRing.rotation.x = Math.PI / 2
  domeRing.position.y = 0.27

  /* ---------- the robot ---------- */
  const white = new THREE.MeshPhongMaterial({ color: 0xFFF1F3, emissive: 0x1A0A0E, specular: 0xffffff, shininess: 90 })
  const dark = new THREE.MeshPhongMaterial({ color: 0x08020A, specular: 0x7A2F3A, shininess: 150 })
  const violet = new THREE.MeshPhongMaterial({ color: 0xFF1F3D, shininess: 70 })

  const robot = new THREE.Group()
  robot.scale.setScalar(0.62)
  robot.position.y = 0.3 + 0.25 * 0.62

  const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.17, 0.16, 8, 16), white)
  robot.add(body)
  const chest = new THREE.Mesh(new THREE.SphereGeometry(0.05, 12, 10), basic(0xFF2D3D))
  chest.position.set(0, 0.03, 0.165)
  robot.add(chest)

  const makeArm = (side) => {
    const g = new THREE.Group()
    g.position.set(side * 0.25, 0.12, 0)
    const arm = new THREE.Mesh(new THREE.CapsuleGeometry(0.055, 0.15, 6, 10), white)
    arm.position.y = -0.13
    g.add(arm)
    return g
  }
  const armL = makeArm(-1), armR = makeArm(1)
  robot.add(armL, armR)

  const head = new THREE.Group()
  head.position.y = 0.52
  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.34, 32, 24), white)
  skull.scale.set(1, 0.88, 0.95)
  head.add(skull)
  const visor = new THREE.Mesh(new THREE.SphereGeometry(0.28, 32, 20), dark)
  visor.scale.set(1, 0.62, 0.45)
  visor.position.set(0, 0.0, 0.24)
  head.add(visor)

  const eyeMat = basic(0xFF2D3D)
  const eyes = new THREE.Group()
  ;[-1, 1].forEach((s) => {
    const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 14, 12), eyeMat)
    e.scale.set(1, 1.25, 0.4)
    e.position.set(s * 0.1, 0.02, 0.35)
    eyes.add(e)
  })
  head.add(eyes)
  ;[-1, 1].forEach((s) => {
    const ear = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.07, 16), violet)
    ear.rotation.z = Math.PI / 2
    ear.position.set(s * 0.35, 0, 0)
    head.add(ear)
  })
  const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8), violet)
  stem.position.y = 0.4
  head.add(stem)
  const bulbMat = basic(0xFF1F3D)
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.05, 14, 12), bulbMat)
  bulb.position.y = 0.52
  head.add(bulb)
  robot.add(head)

  ship.add(robot, dome, domeRing)

  /* ---------- lighting ---------- */
  const scene = new THREE.Scene()
  scene.add(root)
  scene.add(new THREE.AmbientLight(0xffffff, 1.5))
  const key = new THREE.DirectionalLight(0xffffff, 2.2)
  key.position.set(2, 3, 4)
  scene.add(key)
  const pinkLight = new THREE.PointLight(0xFF1F3D, 25, 9)
  pinkLight.position.set(-2.6, 0.5, 2.6)
  const cyanLight = new THREE.PointLight(0xFF2D3D, 20, 9)
  cyanLight.position.set(2.6, -1, 2)
  scene.add(pinkLight, cyanLight)

  return { scene, root, ship, lights, flameOuter, flameInner, head, eyes, eyeMat, bulb, bulbMat, armL, armR, chest }
}

/**
 * A little 3D robot flying a saucer-shaped spaceship. It bobs, blinks, waves, follows
 * your cursor with its head, and changes colour / thruster power with the assistant `mode`.
 */
export default function RobotShip({ mode = 'idle', fallback, motionRef }) {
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

      const c = buildCraft()
      const camera = new THREE.PerspectiveCamera(36, 1, 0.1, 50)
      camera.position.set(0, 0.55, 5.6)
      camera.lookAt(0, -0.05, 0)

      const size = () => {
        const w = cv.clientWidth || 96, h = cv.clientHeight || 96
        renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2))
        renderer.setSize(w, h, false)
        camera.aspect = w / h
        camera.updateProjectionMatrix()
      }
      size()
      window.addEventListener('resize', size)

      // cursor look + hover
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

      const eyeTarget = new THREE.Color()
      const bulbTarget = new THREE.Color()
      const tmp = new THREE.Color()
      let hoverAmt = 0, wave = 0, bank = 0, pitch = 0, spd = 0
      const t0 = performance.now()

      const draw = (t) => {
        const m = MODES[modeRef.current] || MODES.idle
        hoverAmt += ((hover ? 1 : 0) - hoverAmt) * 0.1
        look.x += (look.tx - look.x) * 0.08
        look.y += (look.ty - look.y) * 0.08

        // flight: lean into turns, nose up/down, thrusters scale with speed (velocity comes from useRoam)
        const mv = motionRef?.current || { vx: 0, vy: 0 }
        bank += (clamp(mv.vx / 260, -1, 1) - bank) * 0.1
        pitch += (clamp(mv.vy / 300, -1, 1) - pitch) * 0.1
        spd += (Math.hypot(mv.vx, mv.vy) - spd) * 0.1
        const cruise = Math.min(1, spd / 120)

        c.root.position.y = Math.sin(t * 1.5) * 0.07 + hoverAmt * 0.06
        c.root.rotation.z = Math.sin(t * 1.1) * 0.06 - bank * 0.35
        c.root.rotation.x = 0.16 + Math.sin(t * 0.9) * 0.03 + pitch * 0.18
        c.ship.rotation.y = Math.sin(t * 0.45) * 0.4 * (1 - cruise) + bank * 0.55

        // rim lights chase around the saucer
        c.lights.forEach((l, i) => {
          const k = 0.5 + 0.5 * Math.sin(t * 4 * m.rim - i * 0.52)
          l.m.material.color.copy(l.base).multiplyScalar(0.3 + 0.7 * k)
          l.m.scale.setScalar(0.8 + 0.6 * k)
        })

        // thruster flicker
        const f = m.thrust * (1 + spd / 160) * (1 + 0.16 * Math.sin(t * 31 + 1) + 0.08 * Math.sin(t * 47))
        c.flameOuter.scale.set(1 + 0.05 * Math.sin(t * 25), f, 1 + 0.05 * Math.sin(t * 25))
        c.flameInner.scale.set(1, f * 0.95, 1)

        // head follows the cursor, with a lazy idle look-around
        c.head.rotation.y = look.x * 0.9 + Math.sin(t * 0.8) * 0.18 * (1 - hoverAmt)
        c.head.rotation.x = look.y * 0.5

        // eyes: colour per mode, blink, talk
        eyeTarget.setHex(m.eye)
        c.eyeMat.color.lerp(eyeTarget, 0.15)
        const blink = (t % 4.2) < 0.12 ? 0.1 : 1
        const talk = modeRef.current === 'speaking' ? 1 + 0.35 * Math.sin(t * 14) : 1
        c.eyes.scale.set(m.eyeScale, m.eyeScale * blink * talk, 1)
        c.chest.material.color.copy(c.eyeMat.color)

        // antenna bulb
        bulbTarget.setHex(m.bulb)
        c.bulbMat.color.lerp(bulbTarget, 0.15)
        c.bulb.scale.setScalar(1 + 0.35 * Math.sin(t * m.bulbRate))

        // arms: wave on hover, and now and then on its own
        const auto = modeRef.current === 'idle' && (t % 8) > 6.4
        wave += ((hover || auto ? 1 : 0) - wave) * 0.12
        c.armR.rotation.z = lerp(0.3, -2.4, wave) + Math.sin(t * 8) * 0.35 * wave
        c.armL.rotation.z = -0.3 + Math.sin(t * 1.3) * 0.05

        renderer.render(c.scene, camera)
      }

      if (reduce) {
        draw(1.3) // a single still frame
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
