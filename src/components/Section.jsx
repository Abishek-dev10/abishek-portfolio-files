import { forwardRef } from 'react'
import { motion } from 'framer-motion'

export const EASE = [0.22, 0.61, 0.36, 1]

/** Shared fade-up variants. `custom` = { d: delay (s), x: horizontal offset (px) } */
export const fadeUp = {
  hidden: (c = {}) => ({ opacity: 0, y: c.x ? 0 : 36, x: c.x || 0 }),
  show: (c = {}) => ({ opacity: 1, y: 0, x: 0, transition: { duration: 0.8, delay: c.d || 0, ease: EASE } }),
}

/** Any element that animates in when it scrolls into view. Nested motion children inherit "show". */
export const Item = forwardRef(function Item({ as = 'div', delay = 0, x = 0, children, ...rest }, ref) {
  const Tag = motion[as]
  return (
    <Tag
      ref={ref}
      variants={fadeUp}
      custom={{ d: delay, x }}
      initial="hidden"
      whileInView="show"
      viewport={{ once: true, amount: 0.15 }}
      {...rest}
    >
      {children}
    </Tag>
  )
})

export default function Section({ id, label, title, intro, srTitle, children }) {
  return (
    <section id={id}>
      <Item className="sec-head">
        <div className="label">{label}</div>
        <div>
          {title && <h2>{title}</h2>}
          {srTitle && <h2 className="sr">{srTitle}</h2>}
          {intro && <p style={{ marginTop: 12 }}>{intro}</p>}
        </div>
      </Item>
      {children}
    </section>
  )
}
