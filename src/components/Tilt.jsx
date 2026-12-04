import { useEffect, useRef } from 'react'
import { prefersReducedMotion } from '../hooks/useMotion'

/** 3D tilt-on-hover wrapper. Runs its rAF loop only while moving. */
export default function Tilt({ as: Tag = 'div', className = '', children, ...rest }) {
  const ref = useRef(null)
  const s = useRef({ rx: 0, ry: 0, tx: 0, ty: 0, raf: 0 })

  useEffect(() => {
    if (prefersReducedMotion()) return
    const el = ref.current, st = s.current
    const tick = () => {
      st.rx += (st.tx - st.rx) * 0.12
      st.ry += (st.ty - st.ry) * 0.12
      const idle = Math.abs(st.rx) < 0.02 && Math.abs(st.ry) < 0.02 && st.tx === 0 && st.ty === 0
      if (idle) { el.style.transform = ''; st.raf = 0; return }
      el.style.transform = `perspective(900px) rotateX(${st.rx.toFixed(2)}deg) rotateY(${st.ry.toFixed(2)}deg)`
      st.raf = requestAnimationFrame(tick)
    }
    const wake = () => { if (!st.raf) st.raf = requestAnimationFrame(tick) }
    const move = (e) => {
      const r = el.getBoundingClientRect()
      st.ty = ((e.clientX - r.left) / r.width - 0.5) * 12
      st.tx = -((e.clientY - r.top) / r.height - 0.5) * 12
      wake()
    }
    const leave = () => { st.tx = 0; st.ty = 0; wake() }
    const up = (e) => { if (e.pointerType !== 'mouse') leave() }
    el.addEventListener('pointerdown', move)
    el.addEventListener('pointermove', move)
    el.addEventListener('pointerleave', leave)
    el.addEventListener('pointercancel', leave)
    el.addEventListener('pointerup', up)
    return () => {
      cancelAnimationFrame(st.raf); st.raf = 0
      el.removeEventListener('pointerdown', move)
      el.removeEventListener('pointermove', move)
      el.removeEventListener('pointerleave', leave)
      el.removeEventListener('pointercancel', leave)
      el.removeEventListener('pointerup', up)
    }
  }, [])

  return <Tag ref={ref} className={`${className} tilt`.trim()} {...rest}>{children}</Tag>
}
