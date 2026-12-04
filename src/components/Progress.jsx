import { motion, useScroll, useSpring } from 'framer-motion'

/** Scroll progress bar, smoothed with a spring. */
export default function Progress() {
  const { scrollYProgress } = useScroll()
  const scaleX = useSpring(scrollYProgress, { stiffness: 120, damping: 30, restDelta: 0.001 })
  return <motion.div id="progress" style={{ scaleX }} aria-hidden="true" />
}
