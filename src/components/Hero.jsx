import { motion, useScroll, useTransform } from 'framer-motion'
import CvButton from './CvButton'
import Orb from './Orb'
import Terminal from './Terminal'
import { fadeUp, EASE } from './Section'
import { START_DELAY } from './Loader'
import { scrollToId } from '../hooks/useMotion'

const root = { hidden: {}, show: { transition: { delayChildren: START_DELAY, staggerChildren: 0.15 } } }
const left = { hidden: {}, show: { transition: { staggerChildren: 0.1 } } }
const right = { hidden: { opacity: 0, x: 48 }, show: { opacity: 1, x: 0, transition: { duration: 1, ease: EASE } } }

export default function Hero() {
  // the 3D loop + terminal drift upward slightly as you scroll
  const { scrollY } = useScroll()
  const y = useTransform(scrollY, [0, 600], [0, -48])

  return (
    <motion.div className="hero" variants={root} initial="hidden" animate="show">
      <motion.div variants={left}>
        <motion.span className="status" variants={fadeUp}><i />Open to DevOps and Cloud roles</motion.span>
        <motion.h1 variants={fadeUp}>Abishek M</motion.h1>
        <motion.p className="role" variants={fadeUp}>DevOps Engineer</motion.p>
        <motion.p className="loc" variants={fadeUp}>Chennai | Open to relocate to Bengaluru</motion.p>
        <motion.p className="lede" variants={fadeUp}>
          I design, automate and run cloud infrastructure on AWS. Two years of work (internship included) across{' '}
          <strong>Terraform, CI/CD, Kubernetes on EKS</strong> and monitoring, with a focus on reliability,
          cost efficiency and faster release cycles.
        </motion.p>
        <motion.div className="cta" variants={fadeUp}>
          <CvButton />
          <motion.a
            className="btn"
            href="#contact"
            whileHover={{ y: -2 }}
            whileTap={{ scale: 0.96 }}
            onClick={(e) => { e.preventDefault(); scrollToId('contact') }}
          >
            Get in touch
          </motion.a>
        </motion.div>
      </motion.div>

      <motion.div className="hero-visual" variants={right}>
        <motion.div className="hero-visual-in" style={{ y }}>
          <Orb />
          <Terminal />
        </motion.div>
      </motion.div>
    </motion.div>
  )
}
