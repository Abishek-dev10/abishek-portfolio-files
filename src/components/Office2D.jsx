import { useEffect, useRef, useState } from 'react'
import { CHARACTER, PIPELINE } from '../data'
import { prefersReducedMotion } from '../hooks/useMotion'

/**
 * Hero visual: a tiny office with one desk per pipeline stage. A side-view engineer sits and types at desk 1,
 * stands up, walks to desk 2, sits and works there, and so on. The walk cycle, sit/stand transition and typing are
 * all computed from joint angles every frame (legs, arms, torso, head), not played from a canned animation.
 */
const CAPTION = [
  'Terraform defines the network, permissions and servers as code.',
  'Every commit is built and tested automatically.',
  'The app is packaged with Docker and released with Helm.',
  'Runs on EKS with auto scaling and Multi-AZ failover.',
  'CloudWatch, Prometheus and Grafana watch it around the clock.',
]
const N = PIPELINE.length
const FLOOR = 205, SP = 116, X0 = 28
const chairX = (i) => X0 + i * SP
const L1 = 26, L2 = 25, UA = 19, FA = 19, TORSO = 34, FOOT = 11
const WORK_S = 3.6, SIT_S = 0.85

const lerp = (a, b, t) => a + (b - a) * t
const ease = (t) => t * t * (3 - 2 * t)
const clamp = (v, a, b) => Math.min(b, Math.max(a, v))

function shade(hex, k) {
  const n = parseInt(hex.slice(1), 16)
  const c = (v) => Math.round(clamp(v * k, 0, 255)).toString(16).padStart(2, '0')
  return `#${c(n >> 16)}${c((n >> 8) & 255)}${c(n & 255)}`
}

/** two-bone IK in 2D (y down); the joint bends downward */
function ik(S, H, l1, l2) {
  const dx = H[0] - S[0], dy = H[1] - S[1]
  const full = Math.hypot(dx, dy) || 1e-4
  const d = clamp(full, Math.abs(l1 - l2) + 0.5, l1 + l2 - 0.3)
  const ux = dx / full, uy = dy / full
  const a = (d * d + l1 * l1 - l2 * l2) / (2 * d)
  const h = Math.sqrt(Math.max(0, l1 * l1 - a * a))
  const E = [S[0] + ux * a - uy * h, S[1] + uy * a + ux * h]
  const W = [S[0] + ux * d, S[1] + uy * d]
  return [E, W]
}

function armFK(S, p, a) {
  const psi = 0.05 * (1 - a) - 0.45 * a * Math.sin(p)
  const e = 0.14 * (1 - a) + a * (0.25 + 0.45 * Math.max(0, -Math.sin(p)))
  const E = [S[0] + UA * Math.sin(psi), S[1] + UA * Math.cos(psi)]
  const f = psi + e
  return [E, [E[0] + FA * Math.sin(f), E[1] + FA * Math.cos(f)]]
}

/** Everything the drawing needs for the current moment. */
function computePose(s) {
  const a = s.phase === 'walk' ? s.f : 0
  const qe = ease(s.q)
  const legs = [0, Math.PI].map((off) => {
    const p = s.ph + off
    const thW = 0.5 * a * Math.sin(p)
    const kW = a * (0.08 + 0.7 * Math.max(0, Math.cos(p)))
    const th = lerp(thW, Math.PI / 2, qe), k = lerp(kW, Math.PI / 2, qe)
    return { thW, kW, th, k }
  })
  const depth = (l) => L1 * Math.cos(l.thW) + L2 * Math.cos(l.thW - l.kW)
  const hipWalk = FLOOR - 5 - Math.max(depth(legs[0]), depth(legs[1]))
  const hip = [lerp(s.x, s.x - 7, qe), lerp(hipWalk, FLOOR - 30, qe)]
  const legPts = legs.map((l) => {
    const K = [hip[0] + L1 * Math.sin(l.th), hip[1] + L1 * Math.cos(l.th)]
    const a2 = l.th - l.k
    const A = [K[0] + L2 * Math.sin(a2), K[1] + L2 * Math.cos(a2)]
    const alpha = -0.35 * l.thW * (1 - qe)
    return { pts: [hip, K, A], toe: [A[0] + FOOT * Math.cos(alpha), A[1] + FOOT * Math.sin(alpha)] }
  })
  const psi = lerp(0.03 + 0.06 * a, 0.1, qe)
  const nrm = [Math.sin(psi), -Math.cos(psi)]
  const shoulder = [hip[0] + 33 * nrm[0], hip[1] + 33 * nrm[1]]
  const top = [hip[0] + TORSO * nrm[0], hip[1] + TORSO * nrm[1]]
  const kb = chairX(s.station) + 32, ty = s.typ * 14
  const hands = [
    [kb + 2 * Math.sin(ty), FLOOR - 56 + 1.3 * Math.max(0, Math.sin(ty))],
    [kb + 6 + 2 * Math.sin(ty + 2), FLOOR - 56 + 1.3 * Math.max(0, Math.sin(ty + 2.5))],
  ]
  const arms = [0, Math.PI].map((off, i) => {
    const fk = armFK(shoulder, s.ph + off, a)
    const kk = ik(shoulder, hands[i], UA, FA)
    return [shoulder, [lerp(fk[0][0], kk[0][0], qe), lerp(fk[0][1], kk[0][1], qe)], [lerp(fk[1][0], kk[1][0], qe), lerp(fk[1][1], kk[1][1], qe)]]
  })
  const head = [top[0] + 2 + 3 * qe, top[1] - 16 + 0.9 * Math.sin(2 * s.ph) * a]
  return { hip, legPts, shoulder, top, nrm, arms, head, psi }
}

const pts = (arr) => arr.map((p) => `${p[0].toFixed(1)},${p[1].toFixed(1)}`).join(' ')
const Limb = ({ p, w, c }) => <polyline points={pts(p)} fill="none" stroke={c} strokeWidth={w} strokeLinecap="round" strokeLinejoin="round" />

function Engineer({ pose, flip }) {
  const c = CHARACTER
  const { hip, legPts, shoulder, top, nrm, arms, head } = pose
  const [hx, hy] = head
  const fwd = [Math.cos(pose.psi), Math.sin(pose.psi)] // points to the character's front
  const pack = [[hip[0] - fwd[0] * 13 + nrm[0] * 6, hip[1] - fwd[1] * 13 + nrm[1] * 6], [hip[0] - fwd[0] * 13 + nrm[0] * 28, hip[1] - fwd[1] * 13 + nrm[1] * 28]]
  const dark = shade(c.hoodie, 0.62), pdark = shade(c.pants, 0.7)
  const shoe = (l, col) => <line x1={l.pts[2][0]} y1={l.pts[2][1] + 1} x2={l.toe[0] + 1} y2={l.toe[1] + 1} stroke={col} strokeWidth="7.5" strokeLinecap="round" />
  return (
    <g transform={`translate(${hip[0]} 0) scale(${flip.toFixed(3)} 1) translate(${-hip[0]} 0)`}>
      <ellipse cx={hip[0]} cy={FLOOR + 1} rx="20" ry="3" fill="rgba(255,45,61,.28)" />
      {/* far side */}
      <Limb p={legPts[1].pts} w="10.5" c={pdark} />{shoe(legPts[1], '#cfc8d2')}
      <Limb p={arms[1]} w="8" c={dark} />
      <circle cx={arms[1][2][0]} cy={arms[1][2][1]} r="4" fill={shade(c.skin, 0.8)} />
      {/* backpack + torso */}
      <Limb p={pack} w="10" c="#2b2431" />
      <Limb p={[hip, top]} w="22" c={c.hoodie} />
      <Limb p={[[hip[0] + fwd[0] * 3 + nrm[0] * 6, hip[1] + fwd[1] * 3 + nrm[1] * 6], [hip[0] + fwd[0] * 3 + nrm[0] * 14, hip[1] + fwd[1] * 3 + nrm[1] * 14]]} w="9" c={dark} />
      <circle cx={top[0] - fwd[0] * 7} cy={top[1] - fwd[1] * 7 + 2} r="6.5" fill={dark} />
      <Limb p={[[hip[0] - fwd[0] * 9, hip[1] - fwd[1] * 9], [hip[0] + fwd[0] * 9, hip[1] + fwd[1] * 9]]} w="4" c={shade(c.hoodie, 0.75)} />
      {/* near leg */}
      <Limb p={legPts[0].pts} w="11" c={c.pants} />{shoe(legPts[0], '#f4eef0')}
      {/* head */}
      <Limb p={[top, [hx - 1, hy + 8]]} w="6.5" c={shade(c.skin, 0.9)} />
      <circle cx={hx} cy={hy} r="11" fill={c.skin} />
      <circle cx={hx - 3} cy={hy + 1.5} r="2.6" fill={shade(c.skin, 0.82)} />
      <circle cx={hx + 10.2} cy={hy + 1.2} r="2.3" fill={c.skin} />
      <path d={`M${hx - 11.4} ${hy + 5} A12 12 0 0 1 ${hx + 9.6} ${hy - 5.5} Q${hx + 3} ${hy - 6.5} ${hx - 2} ${hy - 3.5} Q${hx - 7} ${hy - 1.5} ${hx - 8} ${hy + 5}Z`} fill={c.hair} />
      {c.glasses && <g fill="none" stroke="#17110f" strokeWidth="1.4"><rect x={hx + 1.6} y={hy - 4.2} width="8.2" height="6.4" rx="2.4" /><path d={`M${hx + 1.6} ${hy - 1.5}L${hx - 5} ${hy - 1}`} /></g>}
      <circle cx={hx + 5.6} cy={hy - 1.2} r="1.15" fill="#17110f" />
      <path d={`M${hx + 4.5} ${hy + 5.2}q2 1.3 4 0`} fill="none" stroke="#17110f" strokeWidth="1.3" strokeLinecap="round" />
      {/* near arm */}
      <Limb p={arms[0]} w="8.5" c={c.hoodie} />
      <circle cx={arms[0][2][0]} cy={arms[0][2][1]} r="4.2" fill={c.skin} />
    </g>
  )
}

function Screen({ i, x, y, on }) {
  const k = '#ff6b76', w = '#ffd9dd'
  return (
    <g className={`scr${on ? ' on' : ''}`}>
      <rect x={x} y={y} width="44" height="30" rx="3" fill="#0a0508" stroke={on ? '#ff2d3d' : '#4a1620'} strokeWidth="1.6" />
      {i === 0 && <g fill={k}><rect x={x + 5} y={y + 5} width="22" height="3" rx="1.5" /><rect x={x + 5} y={y + 11} width="32" height="3" rx="1.5" fill={w} /><rect x={x + 10} y={y + 17} width="18" height="3" rx="1.5" /><rect x={x + 5} y={y + 23} width="28" height="3" rx="1.5" fill={w} /></g>}
      {i === 1 && <g fill="none" stroke={k} strokeWidth="1.6"><rect x={x + 5} y={y + 10} width="9" height="9" rx="2" /><rect x={x + 17.5} y={y + 10} width="9" height="9" rx="2" /><rect x={x + 30} y={y + 10} width="9" height="9" rx="2" fill={on ? k : 'none'} /><path d={`M${x + 14} ${y + 14.5}h3.5M${x + 26.5} ${y + 14.5}H${x + 30}`} /></g>}
      {i === 2 && <g fill="none" stroke={w} strokeWidth="1.6" strokeLinejoin="round"><path d={`M${x + 12} ${y + 10}l10-5 10 5v10l-10 5-10-5z`} /><path d={`M${x + 12} ${y + 10}l10 5 10-5M${x + 22} ${y + 15}v10`} /></g>}
      {i === 3 && <g fill={k}>{[0, 1, 2].map((a) => [0, 1].map((b) => <rect key={a + '' + b} x={x + 6 + a * 12} y={y + 6 + b * 11} width="9" height="8" rx="1.5" fill={a === 1 && b === 1 ? w : k} />))}</g>}
      {i === 4 && <g fill="none" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"><path d={`M${x + 5} ${y + 24}L${x + 14} ${y + 14}L${x + 22} ${y + 19}L${x + 31} ${y + 8}L${x + 39} ${y + 12}`} stroke={k} /><path d={`M${x + 5} ${y + 26}H${x + 39}`} stroke="#4a1620" /></g>}
    </g>
  )
}

function Station({ i, active }) {
  const cx = chairX(i)
  return (
    <g>
      {active && <ellipse cx={cx + 40} cy={FLOOR + 2} rx="62" ry="8" fill="rgba(255,45,61,.16)" />}
      {/* chair */}
      <g fill="#241a22" stroke="#4a1620" strokeWidth="1">
        <rect x={cx - 21} y={FLOOR - 56} width="5" height="31" rx="2.5" />
        <rect x={cx - 19} y={FLOOR - 28} width="28" height="5" rx="2.5" />
        <rect x={cx - 6} y={FLOOR - 23} width="4" height="17" />
        <rect x={cx - 17} y={FLOOR - 7} width="28" height="4" rx="2" />
      </g>
      {/* desk */}
      <g fill="#1a1016" stroke="#5a1a26" strokeWidth="1.2">
        <rect x={cx + 14} y={FLOOR - 50} width="78" height="5" rx="2" />
        <rect x={cx + 20} y={FLOOR - 45} width="4" height="45" />
        <rect x={cx + 82} y={FLOOR - 45} width="4" height="45" />
      </g>
      {/* keyboard + monitor */}
      <rect x={cx + 24} y={FLOOR - 54} width="26" height="4" rx="2" fill="#3a2a34" />
      <rect x={cx + 61} y={FLOOR - 58} width="6" height="9" fill="#2b2029" />
      <Screen i={i} x={cx + 42} y={FLOOR - 88} on={active} />
      <text x={cx + 20} y="48" fontSize="10" letterSpacing="1.6" fill={active ? '#ff8a94' : '#8a7480'} fontFamily="ui-monospace, Menlo, monospace">{PIPELINE[i].label.toUpperCase()}</text>
      <text x={cx + 20} y="70" fontSize="21" fontWeight="700" fill={active ? '#F5EFF1' : '#8a7480'} fontFamily="Syne, system-ui, sans-serif" style={active ? { filter: 'drop-shadow(0 0 8px rgba(255,45,61,.7))' } : undefined}>{PIPELINE[i].title}</text>
    </g>
  )
}

export default function Office2D() {
  const reduce = prefersReducedMotion()
  const sim = useRef({ x: chairX(0), station: 0, dest: 0, next: null, phase: 'work', q: 1, work: WORK_S, ph: 0, f: 0, typ: 0, dir: 1, flip: 1, from: 0, target: 0 })
  const [pose, setPose] = useState(() => computePose(sim.current))
  const [flip, setFlip] = useState(1)
  const [active, setActive] = useState(0)
  const rootRef = useRef(null)

  useEffect(() => {
    if (reduce) return
    let raf = 0, last = 0, visible = true
    const io = 'IntersectionObserver' in window ? new IntersectionObserver((e) => { visible = e[0].isIntersecting }) : null
    if (rootRef.current) io?.observe(rootRef.current)
    const s = sim.current
    const tick = (now) => {
      const dt = clamp(last ? (now - last) / 1000 : 0.016, 0.001, 0.05)
      last = now
      if (visible) {
        s.typ += dt
        if (s.phase === 'work') {
          s.work -= dt
          if (s.work <= 0) s.phase = 'stand'
        } else if (s.phase === 'stand') {
          s.q = Math.max(0, s.q - dt / SIT_S)
          if (s.q === 0) {
            s.dest = s.next != null ? s.next : (s.station + 1) % N
            s.next = null
            s.from = s.x; s.target = chairX(s.dest)
            s.dir = Math.sign(s.target - s.x) || 1
            s.phase = 'walk'
            setActive(s.dest)
          }
        } else if (s.phase === 'walk') {
          const boost = Math.abs(s.target - s.from) > 250 ? 1.7 : 1
          const done = Math.abs(s.x - s.from), rem = Math.abs(s.target - s.x)
          s.f = clamp(Math.min(done / 30 + 0.2, rem / 30 + 0.1), 0, 1)
          s.x += s.dir * 104 * boost * s.f * dt
          s.ph += 6.6 * boost * s.f * dt
          if ((s.dir > 0 && s.x >= s.target) || (s.dir < 0 && s.x <= s.target) || rem < 0.6) {
            s.x = s.target; s.f = 0; s.dir = 1; s.station = s.dest; s.phase = 'sit'
          }
        } else if (s.phase === 'sit') {
          s.q = Math.min(1, s.q + dt / SIT_S)
          if (s.q === 1) { s.phase = 'work'; s.work = WORK_S }
        }
        s.flip += (s.dir - s.flip) * (1 - Math.exp(-dt * 12)) // turns around by squashing through zero
        setPose(computePose(s)); setFlip(s.flip)
      }
      raf = requestAnimationFrame(tick)
    }
    raf = requestAnimationFrame(tick)
    return () => { cancelAnimationFrame(raf); io?.disconnect() }
  }, [reduce])

  const go = (i) => {
    const s = sim.current
    if (reduce) { s.x = chairX(i); s.station = i; setActive(i); setPose(computePose(s)); return }
    if (i === s.station && s.phase === 'work') return
    s.next = i
    if (s.phase === 'work') s.work = 0
  }

  return (
    <div className="flow" ref={rootRef} role="group" aria-label="How I work: five stages from plan to observe">
      <div className="flow-head"><span>How a release moves</span><span>commit → production</span></div>
      <svg className="office" viewBox="0 0 600 230" role="img" aria-label="An engineer walking between five desks, one for each stage, and working at each">
        <line x1="0" y1={FLOOR + 1} x2="600" y2={FLOOR + 1} stroke="#4a1620" strokeWidth="2" />
        {PIPELINE.map((_, i) => <Station key={i} i={i} active={i === active} />)}
        <Engineer pose={pose} flip={flip} />
      </svg>
      <p className="flow-cap"><b>{PIPELINE[active].title}.</b> {CAPTION[active]} <span>{PIPELINE[active].items.join(' · ')}</span></p>
      <div className="flow-nav">
        {PIPELINE.map((s, i) => (
          <button key={s.title} type="button" onClick={() => go(i)} aria-current={i === active ? 'step' : undefined} className={i === active ? 'on' : ''}>
            <i>{i + 1}</i>{s.title}
          </button>
        ))}
      </div>
    </div>
  )
}
