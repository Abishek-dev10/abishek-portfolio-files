import { useEffect, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { prefersReducedMotion } from '../hooks/useMotion'

export const LOADER_MS = 1400
/** Seconds to wait before the page's entrance animations start (0 when the loader is skipped). */
export const START_DELAY = prefersReducedMotion() ? 0 : (LOADER_MS - 250) / 1000

export default function Loader() {
  const [show, setShow] = useState(!prefersReducedMotion())

  useEffect(() => {
    if (!show) return
    const t = setTimeout(() => setShow(false), LOADER_MS)
    return () => clearTimeout(t)
  }, [show])

  return (
    <AnimatePresence>
      {show && (
        <motion.div
          key="loader"
          className="loader"
          aria-hidden="true"
          exit={{ opacity: 0, scale: 1.06, filter: 'blur(6px)' }}
          transition={{ duration: 0.6, ease: 'easeInOut' }}
        >
          <motion.div
            className="loader-mark"
            initial={{ opacity: 0, y: 12 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.6 }}
          >
            abishek<span>@</span>cloud
          </motion.div>
          <div className="loader-bar">
            <motion.i
              initial={{ scaleX: 0 }}
              animate={{ scaleX: 1 }}
              transition={{ duration: (LOADER_MS - 300) / 1000, ease: 'easeInOut' }}
            />
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  )
}
