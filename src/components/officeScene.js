import * as THREE from 'three'

THREE.ColorManagement.enabled = false

/**
 * 3D office: one desk per pipeline stage and a fully rigged engineer (legs, torso, arms, hands with individual
 * fingers, head with glasses). He walks between the desks, turns, sits, and types: the typing comes in bursts with
 * pauses, every finger taps on its own, and now and then the right hand reaches for the mouse. The camera follows him.
 * All poses are computed from joint angles each frame (FK for walking, two-bone IK for the arms on the keyboard).
 */
export const TASKS = [
  { doing: 'Writing Terraform for the VPC and EKS cluster', lines: ['$ terraform plan', '+ aws_vpc.main', '+ aws_eks_cluster.prod', '+ aws_db_instance.rds', 'Plan: 14 to add, 0 to change'] },
  { doing: 'Wiring up the CI/CD pipeline', lines: ['$ git push origin main', 'Jenkins: build #482 started', '✓ unit tests passed', '✓ docker image built', '✓ pushed to ECR'] },
  { doing: 'Packaging and releasing the app', lines: ['$ docker build -t app:1.4.2 .', '$ helm upgrade --install app', 'Release "app" upgraded', '✓ rolled out to EKS'] },
  { doing: 'Keeping the cluster healthy', lines: ['$ kubectl get pods -n prod', 'app-7d9f   Running   3/3', 'HPA: scaled 3 → 5 pods', '✓ multi-AZ failover ready'] },
  { doing: 'Watching dashboards and alarms', lines: ['CloudWatch: all alarms OK', 'Grafana: p95 latency 120 ms', 'Prometheus: 0 alerts firing', '✓ error budget healthy'] },
]

const TAU = Math.PI * 2
const NEON = 0x39ff14 // neon green (sneaker soles)
// soft neon palette, one colour per desk: pink, green, purple, red, pink
const PALETTE = [0xff4fd8, 0x39ff14, 0xa56bff, 0xff3b4a, 0xff4fd8]
const hexCss = (h) => '#' + h.toString(16).padStart(6, '0')
const SPACING = 3.0
const L1 = 0.45, L2 = 0.43, UA = 0.3, FA = 0.27, TORSO = 0.52, ANK = 0.08, SEAT_HIP = 0.54
const WORK_S = 6.5, SIT_S = 0.95, VMAX = 1.25
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const rand = (a, b) => a + Math.random() * (b - a)
const angDiff = (a, b) => { let d = (a - b) % TAU; if (d > Math.PI) d -= TAU; if (d < -Math.PI) d += TAU; return d }
const DOWN = V3(0, -1, 0), FWD = V3(0, 0, 1)

const cxOf = (i, n) => (i - (n - 1) / 2) * SPACING
const standPos = (i, n) => ({ x: cxOf(i, n) + 0.12, z: -0.08 })

const std = (color, rough = 0.65, metal = 0.05, emissive = 0x000000) => new THREE.MeshStandardMaterial({ color, roughness: rough, metalness: metal, emissive })
const shadeHex = (hex, k) => {
  const c = new THREE.Color(hex)
  return new THREE.Color(clamp(c.r * k, 0, 1), clamp(c.g * k, 0, 1), clamp(c.b * k, 0, 1))
}
const shadow = (m) => { m.castShadow = true; m.receiveShadow = true; return m }

/** capsule hanging down from its origin, ready to be aimed from joint A to joint B */
function limb(len, r, material) {
  const g = new THREE.CapsuleGeometry(r, Math.max(0.001, len - 2 * r), 6, 14)
  g.translate(0, -len / 2, 0)
  return shadow(new THREE.Mesh(g, material))
}
const aim = (mesh, A, B) => {
  mesh.position.copy(A)
  const d = B.clone().sub(A).normalize()
  mesh.quaternion.setFromUnitVectors(DOWN, d)
}

/** two-bone IK in 3D: elbow bends toward `pole` */
function ik3(S, H, l1, l2, pole) {
  const dir = H.clone().sub(S)
  const full = dir.length() || 1e-4
  dir.multiplyScalar(1 / full)
  const d = clamp(full, Math.abs(l1 - l2) + 0.02, l1 + l2 - 0.004)
  const a = (d * d + l1 * l1 - l2 * l2) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const perp = pole.clone().addScaledVector(dir, -pole.dot(dir))
  if (perp.lengthSq() < 1e-6) perp.set(0, -1, 0)
  perp.normalize()
  const E = S.clone().addScaledVector(dir, a).addScaledVector(perp, h)
  const W = S.clone().addScaledVector(dir, d)
  return [E, W]
}

/* ---------------------------------------------------------------- character */

function buildCharacter(c) {
  const body = new THREE.Group()
  // neon-sign look: near-black fills, glowing tube outlines in a different colour per part
  const N = { skin: 0xff5cc8, shirt: 0x38e8ff, vest: 0xb26bff, pants: 0x4d8dff, shoe: 0x39ff14, hair: 0xffe14a, trim: 0xffe14a }
  const nf = (base, neon) => { const m = new THREE.MeshStandardMaterial({ color: shadeHex(base, 0.12).getHex(), roughness: 0.9, emissive: shadeHex(neon, 0.07).getHex() }); m.userData.neon = neon; return m }
  const skin = nf(c.skin, N.skin), skinD = nf(c.skin, N.skin)
  const hood = nf(c.hoodie, N.shirt), hoodD = nf(c.hoodie, N.shirt), vest = nf(c.vest || 0x7d7f86, N.vest), vestD = nf(c.vest || 0x7d7f86, N.vest)
  const pants = nf(c.pants, N.pants), shoeM = nf(0x333333, N.shoe), sole = nf(0x333333, N.shoe), hairM = nf(c.hair, N.hair)
  const dark = new THREE.MeshBasicMaterial({ color: 0xffa8e8 })
  const add = (m, parent = body) => { parent.add(m); return m }

  /* legs */
  const legs = [0, 1].map(() => ({
    thigh: add(limb(L1, 0.07, pants)), shin: add(limb(L2, 0.054, pants)),
    knee: add(shadow(new THREE.Mesh(new THREE.SphereGeometry(0.062, 14, 10), pants))),
    foot: new THREE.Group(),
  }))
  legs.forEach((l) => {
    const sh = shadow(new THREE.Mesh(new THREE.SphereGeometry(1, 16, 12), shoeM)); sh.scale.set(0.075, 0.046, 0.15); sh.position.set(0, 0, 0.05)
    const so = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.014, 0.3), sole)); so.position.set(0, -0.04, 0.05)
    l.foot.add(sh, so); body.add(l.foot)
  })

  /* torso: black shirt + grey waistcoat */
  const torso = new THREE.Group(); body.add(torso)
  const chest = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.15, 0.3, 8, 16), hood)); chest.scale.set(1.22, 1, 0.72); chest.position.y = 0.27; torso.add(chest)
  const waist = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.13, 0.08, 6, 14), hoodD)); waist.scale.set(1.2, 1, 0.75); waist.position.y = 0.06; torso.add(waist)
  // grey waistcoat over a black shirt, open collar, buttons, welt pockets, belt
  const vestMesh = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.153, 0.27, 8, 18), vest)); vestMesh.scale.set(1.24, 1, 0.755); vestMesh.position.y = 0.265; torso.add(vestMesh)
  const vNeck = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.14, 3), skinD)); vNeck.rotation.z = Math.PI; vNeck.scale.set(1, 1, 0.3); vNeck.position.set(0, 0.45, 0.108); torso.add(vNeck)
  ;[-1, 1].forEach((sd) => {
    const lapel = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.15, 0.012), vestD)); lapel.position.set(sd * 0.065, 0.43, 0.113); lapel.rotation.z = sd * 0.35; torso.add(lapel)
    const collar = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, 0.014), hood)); collar.position.set(sd * 0.055, 0.5, 0.098); collar.rotation.z = sd * -0.5; torso.add(collar)
    const welt = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.012, 0.012), vestD)); welt.position.set(sd * 0.075, 0.17, 0.117); torso.add(welt)
  })
  for (let k = 0; k < 5; k++) { const bt = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.0095, 8, 6), new THREE.MeshBasicMaterial({ color: 0xb26bff }))); bt.position.set(0, 0.4 - k * 0.055, 0.1175); torso.add(bt) }
  const belt = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.137, 0.137, 0.035, 20), nf(0x333333, N.trim))); belt.scale.set(1.18, 1, 0.78); belt.position.y = 0.045; torso.add(belt)
  const buckle = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.026, 0.01), nf(0x333333, N.trim))); buckle.position.set(0, 0.045, 0.108); torso.add(buckle)
  const shoulderBalls = [1, -1].map((s) => { const b = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.064, 14, 10), hood)); body.add(b); return b })

  /* head */
  const head = new THREE.Group(); body.add(head)
  const neck = shadow(new THREE.Mesh(new THREE.CylinderGeometry(0.042, 0.05, 0.1, 12), skinD)); neck.position.y = -0.1; head.add(neck)
  const skull = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.115, 28, 20), skin)); skull.scale.set(0.93, 1.08, 1); head.add(skull)
  const hair = shadow(new THREE.Mesh(new THREE.SphereGeometry(0.123, 28, 18, 0, TAU, 0, Math.PI * 0.6), hairM)); hair.scale.set(0.95, 1.1, 1.03); hair.rotation.x = -0.42; hair.position.y = 0.004; head.add(hair)
  // short spiky, swept-back hair
  ;[[0, 0.115, 0.05, -0.5], [0.05, 0.112, 0.02, -0.3], [-0.05, 0.112, 0.02, 0.3], [0.09, 0.09, 0, -0.9], [-0.09, 0.09, 0, 0.9], [0.03, 0.12, -0.04, -0.1], [-0.03, 0.12, -0.04, 0.1], [0, 0.1, -0.09, 0]].forEach(([x, y, z, tz], k) => {
    const sp = shadow(new THREE.Mesh(new THREE.ConeGeometry(0.03, 0.085, 8), hairM)); sp.position.set(x, y, z); sp.rotation.set(-0.5 - (k % 3) * 0.08, 0, tz); head.add(sp)
  })
  const earGeo = new THREE.SphereGeometry(0.026, 10, 8)
  ;[-1, 1].forEach((s) => { const e = new THREE.Mesh(earGeo, skinD); e.scale.set(0.5, 1, 0.8); e.position.set(s * 0.106, -0.005, -0.005); head.add(e) })
  const nose = new THREE.Mesh(new THREE.SphereGeometry(0.02, 10, 8), skin); nose.scale.set(0.85, 1, 1.1); nose.position.set(0, -0.012, 0.112); head.add(nose)
  const eyes = [-1, 1].map((s) => { const e = new THREE.Mesh(new THREE.SphereGeometry(0.0135, 10, 8), dark); e.position.set(s * 0.04, 0.018, 0.1); head.add(e); return e })
  ;[-1, 1].forEach((s) => { const b = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.009, 0.01), new THREE.MeshBasicMaterial({ color: 0xffe14a })); b.position.set(s * 0.042, 0.048, 0.103); b.rotation.z = s * -0.08; head.add(b) })
  const mouth = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.004, 6, 12, Math.PI), dark); mouth.rotation.z = Math.PI; mouth.position.set(0, -0.052, 0.101); head.add(mouth)
  if (c.glasses) {
    const fm = std(0x120b0f, 0.3, 0.3)
    ;[-1, 1].forEach((s) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.034, 0.0045, 8, 24), fm); r.position.set(s * 0.045, 0.019, 0.108); head.add(r) })
    const br = new THREE.Mesh(new THREE.BoxGeometry(0.022, 0.005, 0.005), fm); br.position.set(0, 0.026, 0.11); head.add(br)
    ;[-1, 1].forEach((s) => { const t = new THREE.Mesh(new THREE.BoxGeometry(0.004, 0.004, 0.11), fm); t.position.set(s * 0.093, 0.02, 0.055); head.add(t) })
  }

  /* arms + hands (fingers can tap) */
  const arms = [0, 1].map(() => ({
    up: add(limb(UA, 0.048, hood)), fo: add(limb(FA, 0.04, hood)),
    elbow: add(shadow(new THREE.Mesh(new THREE.SphereGeometry(0.048, 12, 10), hood))),
    cuff: add(shadow(new THREE.Mesh(new THREE.SphereGeometry(0.044, 12, 10), hoodD))),
    hand: new THREE.Group(), fingers: [],
  }))
  arms.forEach((a, idx) => {
    const palm = shadow(new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.028, 0.085), skin)); palm.position.z = 0.045; a.hand.add(palm)
    const thumb = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.012, 0.04, 4, 8), skin)); thumb.rotation.set(Math.PI / 2, 0, idx === 0 ? -0.6 : 0.6); thumb.position.set(idx === 0 ? -0.05 : 0.05, 0, 0.03); a.hand.add(thumb)
    ;[-0.03, -0.01, 0.01, 0.03].forEach((x, f) => {
      const piv = new THREE.Group(); piv.position.set(x, 0, 0.088)
      const len = f === 0 || f === 3 ? 0.05 : 0.06
      const fg = shadow(new THREE.Mesh(new THREE.CapsuleGeometry(0.0105, len, 4, 8), skin)); fg.rotation.x = Math.PI / 2; fg.position.z = len / 2 + 0.01
      piv.add(fg); a.hand.add(piv); a.fingers.push(piv)
    })
    body.add(a.hand)
  })

  // neon tubes: a bright core outline plus a wide, soft additive halo around every sizeable part
  const tubes = new Map()
  const tubeColors = (neon) => {
    if (!tubes.has(neon)) tubes.set(neon, { core: new THREE.Color(neon).lerp(new THREE.Color(0xffffff), 0.4), halo: new THREE.Color(neon) })
    return tubes.get(neon)
  }
  const VERT = 'uniform float t; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * t, 1.0); }'
  const targets = []
  body.traverse((m) => { if (m.isMesh) targets.push(m) })
  targets.forEach((m) => {
    const neon = m.material.userData && m.material.userData.neon
    if (!neon) return
    m.geometry.computeBoundingSphere()
    if (m.geometry.boundingSphere.radius < 0.03) return
    const gs = Math.cbrt(Math.abs(m.scale.x * m.scale.y * m.scale.z)) || 1
    const col = tubeColors(neon)
    const core = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({
      uniforms: { t: { value: 0.012 / gs }, c: { value: col.core } }, vertexShader: VERT,
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 1.0); }', side: THREE.BackSide,
    }))
    const halo = new THREE.Mesh(m.geometry, new THREE.ShaderMaterial({
      uniforms: { t: { value: 0.034 / gs }, c: { value: col.halo } }, vertexShader: VERT,
      fragmentShader: 'uniform vec3 c; void main(){ gl_FragColor = vec4(c, 0.2); }', side: THREE.BackSide,
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    }))
    m.add(core, halo)
  })
  return { body, legs, torso, head, eyes, arms, shoulderBalls }
}

/* ---------------------------------------------------------------- environment */

function screenTexture(i) {
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 512; c.height = 320
  g.fillStyle = '#07030a'; g.fillRect(0, 0, 512, 320)
  g.fillStyle = '#1b0a10'; g.fillRect(0, 0, 512, 36)
  ;['#ff5f56', '#ffbd2e', '#27c93f'].forEach((col, k) => { g.fillStyle = col; g.beginPath(); g.arc(22 + k * 22, 18, 6, 0, TAU); g.fill() })
  g.font = '600 24px ui-monospace, Menlo, Consolas, monospace'; g.textBaseline = 'middle'
  TASKS[i].lines.forEach((ln, k) => {
    g.fillStyle = ln.startsWith('$') ? '#ffd9dd' : ln.startsWith('✓') ? '#7be08f' : ln.startsWith('+') ? '#ff6b76' : '#c9a9b0'
    g.fillText(ln.slice(0, 26), 22, 70 + k * 40)
  })
  const t = new THREE.CanvasTexture(c); t.anisotropy = 4
  return t
}

/** neon sign for the wall: glowing tube-style text with a soft coloured halo */
function labelSprite(top, title, color) {
  const css = hexCss(color)
  const c = document.createElement('canvas'), g = c.getContext('2d')
  c.width = 768; c.height = 260
  g.save(); g.translate(384, 130); g.scale(1, 130 / 380)
  const halo = g.createRadialGradient(0, 0, 10, 0, 0, 380)
  halo.addColorStop(0, css + '50'); halo.addColorStop(0.6, css + '18'); halo.addColorStop(1, css + '00')
  g.fillStyle = halo; g.fillRect(-384, -380, 768, 760); g.restore()
  g.textAlign = 'center'; g.textBaseline = 'middle'
  g.font = '600 34px ui-monospace, Menlo, Consolas, monospace'
  g.shadowColor = css; g.shadowBlur = 18; g.fillStyle = css
  g.fillText(top.toUpperCase().split('').join(' '), 384, 62)
  g.font = '800 118px Syne, "Segoe UI", system-ui, sans-serif'
  for (const blur of [46, 26, 12]) { g.shadowBlur = blur; g.fillStyle = css; g.fillText(title, 384, 152) }
  g.shadowBlur = 6; g.lineWidth = 3; g.strokeStyle = css; g.strokeText(title, 384, 152)
  g.shadowBlur = 0; g.fillStyle = '#fff5fb'; g.globalAlpha = 0.9; g.fillText(title, 384, 152)
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.7 * 260 / 768), new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }))
  return sp
}

function buildStation(i, n, pipeline) {
  const col = PALETTE[i % PALETTE.length]
  const g = new THREE.Group(); g.position.x = cxOf(i, n)
  const wood = std(0x2a1d24, 0.6, 0.05), metal = std(0x3a3038, 0.4, 0.6), accent = std(0xff2d3d, 0.4, 0.2, 0x551018)
  const add = (m, x, y, z, parent = g) => { m.position.set(x, y, z); shadow(m); parent.add(m); return m }

  // rug + glow
  const rug = new THREE.Mesh(new THREE.PlaneGeometry(2.7, 2.1), new THREE.MeshBasicMaterial({ color: 0xff2d3d, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false }))
  rug.rotation.x = -Math.PI / 2; rug.position.set(0.75, 0.006, -0.35); g.add(rug)
  const rugG = new THREE.Mesh(new THREE.RingGeometry(1.08, 1.16, 64), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.25, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
  rugG.rotation.x = -Math.PI / 2; rugG.scale.set(1.2, 0.95, 1); rugG.position.set(0.75, 0.01, -0.35); g.add(rugG)

  // chair (back on the left, he sits facing +x)
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.24, 0.07, 28), std(0x1d1519, 0.8)), 0, 0.405, -0.5)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.52, 0.46), std(0x1d1519, 0.8)), -0.25, 0.72, -0.5).rotation.z = 0.08
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.26, 10), metal), 0, 0.23, -0.5)
  for (let k = 0; k < 5; k++) {
    const a = (k / 5) * TAU
    const leg = add(new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.025, 0.04), metal), Math.cos(a) * 0.14, 0.07, -0.5 + Math.sin(a) * 0.14)
    leg.rotation.y = -a
    add(new THREE.Mesh(new THREE.SphereGeometry(0.028, 8, 6), accent), Math.cos(a) * 0.27, 0.03, -0.5 + Math.sin(a) * 0.27)
  }

  // desk
  add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.045, 0.86), wood), 1.02, 0.735, -0.5)
  add(new THREE.Mesh(new THREE.BoxGeometry(1.75, 0.014, 0.02), new THREE.MeshBasicMaterial({ color: col })), 1.02, 0.712, -0.07)
  const under = new THREE.Mesh(new THREE.BoxGeometry(1.6, 0.012, 0.02), new THREE.MeshBasicMaterial({ color: col })); under.position.set(1.02, 0.03, -0.1); g.add(under)
  const underGlow = new THREE.Mesh(new THREE.PlaneGeometry(1.7, 0.45), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.12, blending: THREE.AdditiveBlending, depthWrite: false })); underGlow.rotation.x = -Math.PI / 2; underGlow.position.set(1.02, 0.008, -0.2); g.add(underGlow)
  ;[[0.25, -0.88], [1.8, -0.88], [0.25, -0.12], [1.8, -0.12]].forEach(([x, z]) => add(new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.71, 0.05), metal), x, 0.355, z))

  // keyboard (long side along z), mouse, mug
  const kb = add(new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.014, 0.44), std(0x120b0f, 0.5)), 0.66, 0.765, -0.5)
  const keys = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.14), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: 0.55 }))
  keys.rotation.set(-Math.PI / 2, 0, Math.PI / 2); keys.position.set(0.66, 0.7725, -0.5); g.add(keys)
  add(new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.04, 4, 10), std(0x120b0f, 0.4)), 0.74, 0.775, -0.2).rotation.x = Math.PI / 2
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.036, 0.09, 16), std(0xf2eef2, 0.4)), 1.62, 0.8, -0.2)

  // monitor, angled toward the camera
  const mon = new THREE.Group(); mon.position.set(1.32, 0.758, -0.62); mon.rotation.y = -1.0; g.add(mon)
  add(new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.12, 0.018, 20), metal), 0, 0.009, 0, mon)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.2, 0.03), metal), 0, 0.1, -0.02, mon)
  add(new THREE.Mesh(new THREE.BoxGeometry(0.72, 0.44, 0.035), std(0x120b0f, 0.35, 0.4)), 0, 0.4, 0, mon)
  const screenMat = new THREE.MeshBasicMaterial({ map: screenTexture(i), color: 0x777777 })
  const screen = new THREE.Mesh(new THREE.PlaneGeometry(0.66, 0.38), screenMat); screen.position.set(0, 0.4, 0.019); mon.add(screen)

  const label = labelSprite(pipeline[i].label, pipeline[i].title, col); label.position.set(1.0, 1.95, -1.72); g.add(label)
  const glow = new THREE.PointLight(col, 0, 3.6); glow.position.set(1.0, 1.05, -0.1); g.add(glow)
  const glowG = new THREE.PointLight(col, 0, 3.0); glowG.position.set(1.5, 0.6, 0.1); g.add(glowG)
  return { group: g, rug, rugG, screenMat, label, glow, glowG }
}

/* ---------------------------------------------------------------- scene */

/**
 * @param canvas   target canvas
 * @param opts     { pipeline, character, reduce, popEl, onActive(i), onType(station, chars) }
 */
export function createOffice(canvas, opts) {
  const { pipeline, character, reduce, popEl, onActive, onType } = opts
  const n = pipeline.length
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true })
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace
  renderer.shadowMap.enabled = true
  renderer.shadowMap.type = THREE.PCFSoftShadowMap
  const scene = new THREE.Scene()
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 80)

  scene.add(new THREE.HemisphereLight(0xfff0f8, 0x1a1030, 0.85))
  const key = new THREE.DirectionalLight(0xfff2ee, 1.1)
  key.castShadow = true
  key.shadow.mapSize.set(1024, 1024)
  Object.assign(key.shadow.camera, { left: -6, right: 6, top: 5, bottom: -5, near: 0.5, far: 20 })
  key.shadow.bias = -0.0008
  scene.add(key, key.target)
  const rim = new THREE.PointLight(0xa56bff, 1.2, 9); scene.add(rim)
  const rimG = new THREE.PointLight(0xff4fd8, 1.2, 10); scene.add(rimG)

  const floor = new THREE.Mesh(new THREE.PlaneGeometry(60, 12), std(0x0c0709, 0.9, 0.02))
  floor.rotation.x = -Math.PI / 2; floor.position.z = -0.6; floor.receiveShadow = true; scene.add(floor)
  const grid = new THREE.GridHelper(60, 120, 0x3a1a6a, 0x1a0c33); grid.position.y = 0.002; grid.scale.z = 0.2; grid.position.z = -0.6; scene.add(grid)
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(60, 3.4), std(0x0a060a, 0.95)); wall.position.set(0, 1.7, -1.75); wall.receiveShadow = true; scene.add(wall)

  const stations = pipeline.map((_, i) => { const s = buildStation(i, n, pipeline); scene.add(s.group); return s })
  const ch = buildCharacter(character)
  scene.add(ch.body)

  /* ---- simulation state ---- */
  const s = {
    phase: 'work', station: 0, dest: 0, next: null, q: 1, qSit: 1,
    px: 0, pz: -0.5, yaw: Math.PI / 2, v: 0, f: 0, ph: 0,
    wps: [], wi: 0, workT: 0, work: WORK_S,
    burstOn: true, burstUntil: 1.6, tap: [[0, 0, 0, 0], [0, 0, 0, 0]], nextTap: [[0, 0, 0, 0], [0, 0, 0, 0]],
    mouseUntil: 0, nextMouse: 4, blink: 3, blinkT: 0,
    hT: [V3(), V3()], camX: 0, typedSent: -1,
  }
  const placeAt = (i) => { const p = standPos(i, n); s.px = p.x; s.pz = lerp(p.z, -0.5, ease(s.q)); s.station = i; s.dest = i }
  placeAt(0)
  const initHands = () => {
    const cx = cxOf(s.station, n)
    s.hT[0].set(cx + 0.62, 0.8, -0.6); s.hT[1].set(cx + 0.62, 0.8, -0.4)
  }
  initHands()
  s.camX = s.px + 0.9

  const SH_Y = 0.46
  function solve(t, dt) {
    const a = s.f
    const qe = ease(s.q)
    const legs = [0, 1].map((idx) => {
      const p = s.ph + (idx ? Math.PI : 0)
      const alW = 0.42 * a * Math.sin(p)
      const kW = a * (0.06 + 0.78 * Math.max(0, Math.cos(p)))
      return { alW, kW, al: lerp(alW, Math.PI / 2, qe), k: lerp(kW, Math.PI / 2, qe) }
    })
    const depth = (l) => L1 * Math.cos(l.alW) + L2 * Math.cos(l.alW - l.kW)
    const hipYW = ANK + Math.max(depth(legs[0]), depth(legs[1]))
    const hip = V3(0, lerp(hipYW, SEAT_HIP, qe), -0.12 * qe)
    const legPts = legs.map((l, idx) => {
      const H = V3(idx ? -0.095 : 0.095, hip.y, hip.z)
      const K = H.clone().add(V3(0, -L1 * Math.cos(l.al), L1 * Math.sin(l.al)))
      const A = K.clone().add(V3(0, -L2 * Math.cos(l.al - l.k), L2 * Math.sin(l.al - l.k)))
      return { H, K, A, pitch: clamp(-0.7 * l.alW * (1 - qe), -0.6, 0.7) }
    })
    const breathe = Math.sin(t * 1.7) * 0.006
    const psi = lerp(0.03 + 0.05 * a, 0.2, qe) + breathe
    const up = V3(0, Math.cos(psi), Math.sin(psi))
    const top = hip.clone().addScaledVector(up, TORSO)
    const shBase = hip.clone().addScaledVector(up, SH_Y)
    const shoulders = [shBase.clone().add(V3(0.2, 0, 0)), shBase.clone().add(V3(-0.2, 0, 0))]

    // hand targets in the world, smoothed, then into body space
    const cx = cxOf(s.station, n)
    const working = s.phase === 'work'
    let burst = false
    if (working) {
      if (t > s.burstUntil) { s.burstOn = !s.burstOn; s.burstUntil = t + (s.burstOn ? rand(1.4, 2.6) : rand(0.7, 1.3)) }
      burst = s.burstOn
      if (t > s.nextMouse) { s.mouseUntil = t + rand(1.0, 1.6); s.nextMouse = t + rand(4.5, 7.5) }
    }
    const mouse = working && t < s.mouseUntil
    const tgt = [
      V3(cx + 0.6, 0.795, -0.6), V3(cx + 0.6, 0.795, -0.4),
    ]
    tgt[0].z += Math.sin(t * 0.9) * 0.012
    if (mouse) tgt[1].set(cx + 0.7 + Math.sin(t * 2.6) * 0.03, 0.792, -0.2 + Math.cos(t * 2.1) * 0.02)
    // finger taps: every finger on its own, only inside a typing burst
    for (let h = 0; h < 2; h++) {
      for (let f = 0; f < 4; f++) {
        if (burst && !(h === 1 && mouse) && t > s.nextTap[h][f]) { s.tap[h][f] = 1; s.nextTap[h][f] = t + rand(0.07, 0.3) }
        s.tap[h][f] *= Math.exp(-dt * 16)
      }
      const dip = (s.tap[h][0] + s.tap[h][1] + s.tap[h][2] + s.tap[h][3]) * 0.003
      tgt[h].y -= dip
      s.hT[h].lerp(tgt[h], 1 - Math.exp(-dt * 9))
    }
    ch.body.updateMatrixWorld(true)

    const armOut = [0, 1].map((idx) => {
      const S = shoulders[idx]
      const pa = s.ph + (idx === 0 ? Math.PI : 0)
      const al = 0.4 * a * Math.sin(pa)
      const e = 0.12 * (1 - a) + a * (0.2 + 0.4 * Math.max(0, Math.sin(pa)))
      const Ef = S.clone().add(V3(0, -UA * Math.cos(al), UA * Math.sin(al)))
      const Wf = Ef.clone().add(V3(0, -FA * Math.cos(al + e), FA * Math.sin(al + e)))
      const wristWorld = s.hT[idx].clone()
      const loc = ch.body.worldToLocal(wristWorld)
      loc.z -= 0.06 // wrist sits behind the fingertips
      const [Ei, Wi] = ik3(S, loc, UA, FA, V3(idx === 0 ? 0.55 : -0.55, -1, -0.35))
      return { S, E: Ef.lerp(Ei, qe), W: Wf.lerp(Wi, qe), qe }
    })

    // head: looks ahead while walking, down at the screen while typing, glances up in pauses
    const nod = working ? (burst ? Math.sin(t * 5) * 0.015 : -0.05) : 0
    const headPitch = lerp(0, 0.16, qe) + nod
    const headPos = top.clone().add(V3(0, 0.17, 0.02 + 0.05 * qe))
    return { hip, legPts, top, shoulders, armOut, headPos, headPitch, psi, burst }
  }

  function apply(P, t, dt) {
    ch.legs.forEach((l, idx) => {
      const p = P.legPts[idx]
      aim(l.thigh, p.H, p.K); aim(l.shin, p.K, p.A)
      l.knee.position.copy(p.K)
      l.foot.position.set(p.A.x, p.A.y - 0.03, p.A.z)
      l.foot.rotation.set(p.pitch, 0, 0)
    })
    ch.torso.position.copy(P.hip); ch.torso.rotation.set(P.psi, 0, 0)
    ch.shoulderBalls.forEach((b, idx) => b.position.copy(P.shoulders[idx]))
    ch.head.position.copy(P.headPos); ch.head.rotation.set(P.headPitch, 0, 0)
    // blink
    s.blink -= dt
    if (s.blink < 0) { s.blinkT = 0.12; s.blink = rand(2.2, 5) }
    s.blinkT = Math.max(0, s.blinkT - dt)
    ch.eyes.forEach((e) => { e.scale.y = s.blinkT > 0 ? 0.12 : 1 })
    ch.arms.forEach((arm, idx) => {
      const o = P.armOut[idx]
      aim(arm.up, o.S, o.E); aim(arm.fo, o.E, o.W)
      arm.elbow.position.copy(o.E); arm.cuff.position.copy(o.W)
      arm.hand.position.copy(o.W)
      const dir = o.W.clone().sub(o.E).normalize()
      dir.y = lerp(dir.y, dir.y * 0.15, o.qe) // hands lie flat on the keys
      dir.normalize()
      arm.hand.quaternion.setFromUnitVectors(FWD, dir)
      arm.fingers.forEach((fg, f) => { fg.rotation.x = lerp(0.7, 0.22 + 0.55 * s.tap[idx][f], o.qe) })
    })
  }

  /* ---- state machine ---- */
  function startWalk() {
    const from = s.station
    s.dest = s.next != null && s.next !== from ? s.next : (from + 1) % n
    s.next = null
    const a = standPos(from, n), b = standPos(s.dest, n)
    s.wps = [{ x: a.x, z: 0.55 }, { x: b.x, z: 0.55 }, { x: b.x, z: b.z }]
    s.wi = 0; s.phase = 'walk'
    onActive?.(s.dest)
  }
  function step(t, dt) {
    if (s.phase === 'work') {
      s.workT += dt
      if (s.workT > s.work) s.phase = 'rise'
      s.f *= Math.exp(-dt * 8)
    } else if (s.phase === 'rise') {
      s.q = Math.max(0, s.q - dt / SIT_S)
      s.pz = lerp(standPos(s.station, n).z, -0.5, ease(s.q))
      s.f *= Math.exp(-dt * 8)
      if (s.q === 0) startWalk()
    } else if (s.phase === 'walk') {
      const wp = s.wps[s.wi]
      const dx = wp.x - s.px, dz = wp.z - s.pz, dist = Math.hypot(dx, dz)
      const last = s.wi === s.wps.length - 1
      if (dist < 0.05) {
        s.wi++
        if (s.wi >= s.wps.length) { s.phase = 'turn'; return }
      } else {
        const want = Math.atan2(dx, dz)
        const err = angDiff(want, s.yaw)
        s.yaw += err * (1 - Math.exp(-dt * 8))
        const align = clamp(1 - Math.abs(err) / 0.9, 0, 1)
        const slow = last ? clamp(dist / 0.5, 0.3, 1) : 1
        const vmax = Math.abs(s.wps[1].x - s.wps[0].x) > 5 ? VMAX * 1.5 : VMAX
        s.v += (vmax * align * slow - s.v) * (1 - Math.exp(-dt * 5))
        const stepLen = Math.min(s.v * dt, dist)
        s.px += (dx / dist) * stepLen; s.pz += (dz / dist) * stepLen
        s.ph += 4.3 * s.v * dt
        s.f = clamp(s.v / 1.0, 0, 1)
      }
    } else if (s.phase === 'turn') {
      s.v *= Math.exp(-dt * 8); s.f *= Math.exp(-dt * 6); s.ph += 4.3 * s.v * dt
      const err = angDiff(Math.PI / 2, s.yaw)
      s.yaw += err * (1 - Math.exp(-dt * 7))
      if (Math.abs(err) < 0.04 && s.f < 0.05) { s.yaw = Math.PI / 2; s.f = 0; s.station = s.dest; s.phase = 'sit' }
    } else if (s.phase === 'sit') {
      s.q = Math.min(1, s.q + dt / SIT_S)
      s.pz = lerp(standPos(s.station, n).z, -0.5, ease(s.q))
      if (s.q === 1) { s.phase = 'work'; s.workT = 0; s.work = WORK_S; s.burstOn = true; s.burstUntil = t + 1.5; s.nextMouse = t + 3.5 }
    }
  }

  /* ---- view ---- */
  let cw = 300, chh = 380, dist = 9
  const size = () => {
    cw = canvas.clientWidth || 300; chh = canvas.clientHeight || 380
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 1.75))
    renderer.setSize(cw, chh, false)
    camera.aspect = cw / chh
    const vt = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))
    dist = clamp(6.4 / (2 * vt * camera.aspect), 7.5, 17)
    camera.updateProjectionMatrix()
  }
  const tmpV = V3()
  function frameCamera(dt, snap) {
    const targetX = clamp(s.px + 0.9, cxOf(0, n) + 0.9, cxOf(n - 1, n) + 0.9)
    s.camX = snap ? targetX : s.camX + (targetX - s.camX) * (1 - Math.exp(-dt * 2.2))
    camera.position.set(s.camX + 1.5, 2.35, dist)
    camera.lookAt(s.camX, 1.0, -0.3)
    key.position.set(s.camX + 3, 5.5, 4); key.target.position.set(s.camX, 0, -0.3)
    rim.position.set(s.camX - 2.2, 2.2, -1.2)
    rimG.position.set(s.camX + 2.6, 1.6, 0.8)
  }
  function updatePopup(t) {
    const showing = s.phase === 'work' && s.workT > 0.4
    const cx = cxOf(s.station, n)
    const text = TASKS[s.station].lines.join('\n')
    const chars = showing ? clamp(Math.floor((s.workT - 0.5) * 30), 0, text.length) : -1
    if (chars !== s.typedSent) { s.typedSent = chars; onType?.(s.station, chars) }
    if (!popEl) return
    tmpV.set(cx + 1.3, 1.52, -0.62).project(camera)
    const px = (tmpV.x * 0.5 + 0.5) * cw, py = (-tmpV.y * 0.5 + 0.5) * chh
    const pw = popEl.offsetWidth, ph = popEl.offsetHeight
    const left = clamp(px - pw / 2, 6, Math.max(6, cw - pw - 6))
    const topY = Math.max(4, py - ph - 16)
    popEl.style.transform = `translate(${left.toFixed(1)}px,${topY.toFixed(1)}px)`
    popEl.style.setProperty('--tail', `${clamp(px - left, 18, Math.max(18, pw - 18)).toFixed(1)}px`)
    popEl.style.setProperty('--neon', hexCss(PALETTE[s.station % PALETTE.length]))
    popEl.style.opacity = showing ? '1' : '0'
  }
  function paintStations(t) {
    stations.forEach((st, i) => {
      const on = i === s.dest || (i === s.station && s.phase !== 'walk')
      const seated = i === s.station && (s.phase === 'work' || s.phase === 'sit')
      st.screenMat.color.setScalar(lerp(st.screenMat.color.r, seated ? 1 : 0.5, 0.1))
      st.rug.material.opacity = lerp(st.rug.material.opacity, on ? 0.2 : 0.05, 0.08)
      st.glow.intensity = lerp(st.glow.intensity, seated ? 1.1 : 0, 0.1)
      st.glowG.intensity = lerp(st.glowG.intensity, seated ? 1.3 : 0.25, 0.1)
      st.rugG.material.opacity = lerp(st.rugG.material.opacity, on ? 0.7 : 0.18, 0.08)
      st.label.material.opacity = lerp(st.label.material.opacity, on ? 1 : 0.55, 0.08)
    })
  }

  let raf = 0, last = 0, visible = true, disposed = false
  const io = 'IntersectionObserver' in window ? new IntersectionObserver((e) => { visible = e[0].isIntersecting }) : null
  io?.observe(canvas)

  function render(t, dt, snap = false) {
    ch.body.position.set(s.px, 0, s.pz)
    ch.body.rotation.y = s.yaw
    ch.body.updateMatrixWorld(true)
    const P = solve(t, dt)
    apply(P, t, dt)
    frameCamera(dt, snap)
    camera.updateMatrixWorld(true)
    updatePopup(t)
    paintStations(t)
    renderer.render(scene, camera)
  }

  size()
  window.addEventListener('resize', size)
  const t0 = performance.now()
  if (reduce) {
    s.workT = 5
    render(5, 0.016, true)
  } else {
    const tick = (now) => {
      if (disposed) return
      const dt = clamp(last ? (now - last) / 1000 : 0.016, 0.001, 0.05)
      last = now
      if (visible) { const t = (now - t0) / 1000; step(t, dt); render(t, dt) }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
  }

  return {
    go(i) {
      if (i < 0 || i >= n) return
      if (reduce) { s.station = s.dest = i; s.px = standPos(i, n).x; s.pz = -0.5; onActive?.(i); initHands(); s.workT = 5; render(5, 0.016, true); return }
      if (i === s.station && s.phase === 'work') return
      s.next = i
      if (s.phase === 'work') s.workT = s.work
    },
    size,
    dispose() {
      disposed = true
      cancelAnimationFrame(raf)
      window.removeEventListener('resize', size)
      io?.disconnect()
      scene.traverse((o) => {
        o.geometry?.dispose?.()
        if (o.material) { (Array.isArray(o.material) ? o.material : [o.material]).forEach((m) => { m.map?.dispose?.(); m.dispose?.() }) }
      })
      renderer.dispose()
    },
  }
}
