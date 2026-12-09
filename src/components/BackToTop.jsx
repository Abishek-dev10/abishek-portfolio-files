import { useState } from 'react'
import { AnimatePresence, motion, useMotionValueEvent, useScroll, useSpring } from 'framer-motion'
import { scrollToTop } from '../hooks/useMotion'

/** Floating "back to top" button with a ring that fills as you scroll. */
export default function BackToTop({ hidden }) {
  const { scrollY, scrollYProgress } = useScroll()
  const [past, setPast] = useState(false)
  const pathLength = useSpring(scrollYProgress, { stiffness: 120, damping: 30 })
  useMotionValueEvent(scrollY, 'change', (v) => setPast(v > 600))

  return (
    <AnimatePresence>
      {past && !hidden && (
        <motion.button
          key="totop"
          type="button"
          className="totop"
          aria-label="Back to top"
          title="Back to top"
          initial={{ opacity: 0, y: 24, scale: 0.8 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 24, scale: 0.8 }}
          whileHover={{ y: -4 }}
          whileTap={{ scale: 0.9 }}
          transition={{ type: 'spring', stiffness: 320, damping: 24 }}
          onClick={scrollToTop}
        >
          <svg className="totop-ring" viewBox="0 0 48 48" aria-hidden="true">
            <circle className="track" cx="24" cy="24" r="21" />
            <motion.circle className="bar" cx="24" cy="24" r="21" style={{ pathLength }} />
          </svg>
          <svg className="totop-arrow" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M12 19V5" /><path d="M5 12l7-7 7 7" />
          </svg>
        </motion.button>
      )}
    </AnimatePresence>
  )
}
