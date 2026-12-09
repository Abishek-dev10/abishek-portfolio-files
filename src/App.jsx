import { useState } from 'react'
import { motion, MotionConfig } from 'framer-motion'
import Section, { Item, EASE } from './components/Section'
import Loader from './components/Loader'
import Stars from './components/Stars'
import Progress from './components/Progress'
import Navbar from './components/Navbar'
import Hero from './components/Hero'
import SkillRow from './components/SkillRow'
import Tilt from './components/Tilt'
import ContactForm from './components/ContactForm'
import BackToTop from './components/BackToTop'
import ChatBot from './components/ChatBot'
import { usePointerTracker } from './hooks/useMotion'
import { CONTACT, JOBS, PIPELINE, PROJECTS, SKILLS } from './data'

// date + details glide in from the right toward their spot, so nothing ever leaves the left edge
const slideIn = (d) => ({
  hidden: { opacity: 0, x: 24 },
  show: { opacity: 1, x: 0, transition: { duration: 0.8, delay: d, ease: EASE } },
})

const Btn = (props) => <motion.a whileHover={{ y: -2 }} whileTap={{ scale: 0.96 }} {...props} />

export default function App() {
  usePointerTracker()
  const [chatOpen, setChatOpen] = useState(false)

  return (
    <MotionConfig reducedMotion="user">
      <Loader />
      <a className="skip" href="#main">Skip to content</a>
      <Progress />
      <Stars />
      <div className="wrap">
        <Navbar />

        <main id="main" tabIndex={-1}>
          <Hero />

          <Section id="pipeline" label="How I work" title="From commit to monitored in production">
            <div className="pipeline">
              {PIPELINE.map((s, i) => (
                <Item className="stage" style={{ '--i': i }} delay={i * 0.1} key={s.title}>
                  <div className="label">{s.label}</div>
                  <h3>{s.title}</h3>
                  <ul>{s.items.map((it) => <li key={it}>{it}</li>)}</ul>
                </Item>
              ))}
            </div>
          </Section>

          <Section id="skills" label="Technical skills" title="The full toolbox">
            <dl className="skills" style={{ margin: 0 }}>
              {SKILLS.map(([t, chips], i) => <SkillRow key={t} title={t} chips={chips} index={i} />)}
            </dl>
          </Section>

          <Section id="experience" label="Work experience" title="Where I've worked">
            <div className="jobs">
              {JOBS.map((j) => (
                <Item as="article" className="job" key={j.title + j.when}>
                  <motion.div className="when" variants={slideIn(0)}>{j.when}</motion.div>
                  <motion.div variants={slideIn(0.12)}>
                    <h3>{j.title}</h3>
                    <p className="org">{j.org}</p>
                    <ul>{j.points.map((p) => <li key={p}>{p}</li>)}</ul>
                  </motion.div>
                </Item>
              ))}
            </div>
          </Section>

          <Section
            id="projects"
            label="Key projects"
            title="Platforms I've built and run"
            intro="Two client engagements across healthcare and banking."
          >
            <div className="projects">
              {PROJECTS.map((p, i) => (
                <Item className="project-wrap" delay={i * 0.15} key={p.title}>
                  <Tilt as="article" className="project">
                    <div className="meta">
                      <span>Client <b>{p.client}</b></span>
                      <span>Domain <b>{p.domain}</b></span>
                    </div>
                    <h3>{p.title}</h3>
                    <ul>{p.points.map((pt) => <li key={pt}>{pt}</li>)}</ul>
                    <div className="tags">{p.tags.map((t) => <span className="chip" key={t}>{t}</span>)}</div>
                  </Tilt>
                </Item>
              ))}
            </div>
          </Section>

          <Section id="education" label="Education" srTitle="Education">
            <Item className="edu">
              <div>
                <h3>Bachelor of Technology, Information Technology</h3>
                <p>E.G.S. Pillay Engineering College</p>
              </div>
              <div className="when">2021 – 2024</div>
            </Item>
          </Section>

          <Section
            id="contact"
            label="Contact"
            title="Let's talk about your infrastructure"
            intro="Email, call, send a message below, or find me on LinkedIn and GitHub."
          >
            <div className="contact-list">
              <Item className="cta" style={{ marginTop: 0 }}>
                <Btn className="btn primary" href={`mailto:${CONTACT.email}?subject=Hello%20Abishek`} style={{ overflowWrap: 'anywhere' }}>{CONTACT.email}</Btn>
                <Btn className="btn" href={CONTACT.tel}>{CONTACT.phone}</Btn>
                <Btn className="btn" href={CONTACT.linkedin} target="_blank" rel="noopener noreferrer">LinkedIn<span className="sr"> (opens in a new tab)</span></Btn>
                <Btn className="btn" href={CONTACT.github} target="_blank" rel="noopener noreferrer">GitHub<span className="sr"> (opens in a new tab)</span></Btn>
              </Item>
            </div>
            <ContactForm />
          </Section>
        </main>

        <motion.footer
          initial={{ opacity: 0 }}
          whileInView={{ opacity: 1 }}
          viewport={{ once: true }}
          transition={{ duration: 1 }}
        >
          <span>Abishek M · DevOps Engineer</span>
        </motion.footer>
      </div>

      <BackToTop hidden={chatOpen} />
      <ChatBot open={chatOpen} setOpen={setChatOpen} />
    </MotionConfig>
  )
}
