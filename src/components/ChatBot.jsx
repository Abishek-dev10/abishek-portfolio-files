import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'framer-motion'
import { answer, SUGGESTIONS } from '../bot'
import { CHAT } from '../data'
import { scrollToId } from '../hooks/useMotion'
import { START_DELAY } from './Loader'
import RobotShip from './RobotShip'
import HeroBot from './HeroBot'
import RobotFace from './RobotFace'
import useRoam from '../hooks/useRoam'

/* ---------- browser voice support (Web Speech API; no keys, no cost) ---------- */
const SR = typeof window !== 'undefined' ? window.SpeechRecognition || window.webkitSpeechRecognition : null
const TTS = typeof window !== 'undefined' && 'speechSynthesis' in window

const voiceLang = () => (/^en/i.test(navigator.language || '') ? navigator.language : 'en-IN')

const WELCOME_TEXT =
  'Hi! I’m Abishek’s portfolio assistant. Ask me about his skills, experience, projects or how to reach him.' +
  (SR ? ' You can also tap the mic and talk to me.' : '')

/** Makes a reply sound natural when read aloud (no bullets, readable e-mail address). */
function speakable(t) {
  return t
    .replace(/https?:\/\/\S+/g, '')
    .replace(/([\w.+-]+)@([\w-]+(?:\.[\w-]+)+)/g, (_, u, d) => `${u.replace(/\./g, ' dot ')} at ${d.replace(/\./g, ' dot ')}`)
    .replace(/•/g, '')
    .replace(/\n+/g, '. ')
    .replace(/\s+/g, ' ')
    .replace(/([.!?:])\s*\./g, '$1')
    .trim()
}

function pickVoice() {
  const vs = window.speechSynthesis.getVoices()
  const lang = voiceLang()
  const pre = lang.slice(0, 2).toLowerCase()
  return (
    vs.find((v) => v.lang === lang && /google|natural|online/i.test(v.name)) ||
    vs.find((v) => v.lang === lang) ||
    vs.find((v) => v.lang.toLowerCase().startsWith(pre) && /google|natural|online/i.test(v.name)) ||
    vs.find((v) => v.lang.toLowerCase().startsWith(pre)) ||
    null
  )
}

const MIC_ERRORS = {
  'not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings, then tap the mic again.',
  'service-not-allowed': 'Microphone access is blocked. Allow it in your browser’s site settings, then tap the mic again.',
  'no-speech': 'I didn’t catch anything. Tap the mic and try again.',
  'audio-capture': 'I couldn’t find a microphone on this device.',
  network: 'Voice recognition needs an internet connection (and the page must be on HTTPS or localhost).',
}

/** Calls your own AI proxy if CHAT.endpoint is set; otherwise (or on any failure) uses the built-in assistant. */
async function reply(history, question) {
  if (CHAT.endpoint) {
    try {
      const r = await fetch(CHAT.endpoint, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ messages: history.map((m) => ({ role: m.from === 'user' ? 'user' : 'assistant', content: m.text })) }),
      })
      if (r.ok) {
        const j = await r.json()
        if (j && typeof j.reply === 'string' && j.reply.trim()) return { text: j.reply.trim() }
      }
    } catch (e) { /* fall through to the built-in assistant */ }
  }
  await new Promise((res) => setTimeout(res, 550 + Math.min(question.length * 10, 500)))
  return answer(question)
}

const Avatar = CHAT.character === 'saucer' ? RobotShip : HeroBot

const Icon = ({ d, children, ...p }) => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" {...p}>
    {d ? <path d={d} /> : children}
  </svg>
)
const MicIcon = () => (
  <Icon><rect x="9" y="3" width="6" height="12" rx="3" /><path d="M5 11a7 7 0 0 0 14 0" /><path d="M12 18v3" /></Icon>
)
const SpeakerIcon = ({ on }) => (
  <Icon>
    <path d="M4 9.5h3.5L12 5.5v13l-4.5-4H4z" />
    {on ? <><path d="M15.5 9a4 4 0 0 1 0 6" /><path d="M18 6.5a8 8 0 0 1 0 11" /></> : <path d="M16 9l5 6M21 9l-5 6" />}
  </Icon>
)

export default function ChatBot({ open, setOpen }) {
  const [messages, setMessages] = useState([{ id: 0, from: 'bot', text: WELCOME_TEXT }])
  const [input, setInput] = useState('')
  const [typing, setTyping] = useState(false)
  const [hint, setHint] = useState(false)
  const [listening, setListening] = useState(false)
  const [interim, setInterim] = useState('')
  const [speaking, setSpeaking] = useState(false)
  const [voiceOn, setVoiceOn] = useState(false) // read replies aloud

  const nextId = useRef(1)
  const logRef = useRef(null)
  const inputRef = useRef(null)
  const launcherRef = useRef(null)
  const everOpened = useRef(false)
  const recRef = useRef(null)
  const uttRef = useRef(null)
  const voiceRef = useRef(false)
  const sendRef = useRef(null)
  const shipRef = useRef(null)
  // the ship flies around the page; parks in its corner while the chat is open; hovers while its speech bubble shows
  const motionRef = useRoam(shipRef, { docked: open, paused: hint, enabled: CHAT.roam !== false })

  useEffect(() => { voiceRef.current = voiceOn }, [voiceOn])

  // one-time nudge a few seconds after the page appears
  useEffect(() => {
    const a = setTimeout(() => { if (!everOpened.current) setHint(true) }, (START_DELAY + 3.5) * 1000)
    const b = setTimeout(() => setHint(false), (START_DELAY + 11) * 1000)
    return () => { clearTimeout(a); clearTimeout(b) }
  }, [])

  useEffect(() => {
    if (open) {
      everOpened.current = true
      setHint(false)
      const t = setTimeout(() => inputRef.current?.focus(), 120)
      return () => clearTimeout(t)
    }
  }, [open])

  // keep the newest message in view
  useEffect(() => {
    const el = logRef.current
    if (el) el.scrollTo({ top: el.scrollHeight, behavior: 'smooth' })
  }, [messages, typing, open, listening])

  // Escape closes the panel
  useEffect(() => {
    if (!open) return
    const onKey = (e) => { if (e.key === 'Escape') { setOpen(false); launcherRef.current?.focus() } }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, setOpen])

  /* ---------- voice out ---------- */
  const stopSpeaking = () => {
    uttRef.current = null
    if (TTS) window.speechSynthesis.cancel()
    setSpeaking(false)
  }

  const speak = (text) => {
    if (!TTS) return
    const clean = speakable(text)
    if (!clean) return
    window.speechSynthesis.cancel()
    const u = new SpeechSynthesisUtterance(clean)
    u.lang = voiceLang()
    u.rate = 1.02
    u.pitch = 1.05
    const v = pickVoice()
    if (v) u.voice = v
    u.onstart = () => { if (uttRef.current === u) setSpeaking(true) }
    const done = () => { if (uttRef.current === u) { uttRef.current = null; setSpeaking(false) } }
    u.onend = done
    u.onerror = done
    uttRef.current = u
    setSpeaking(true)
    window.speechSynthesis.speak(u)
  }

  /* ---------- voice in ---------- */
  const note = (text) => setMessages((m) => [...m, { id: nextId.current++, from: 'bot', note: true, text }])

  const startListening = () => {
    if (!SR || listening || typing) return
    stopSpeaking()
    let rec
    try { rec = new SR() } catch (e) { note('Voice input isn’t available in this browser.'); return }
    rec.lang = voiceLang()
    rec.interimResults = true
    rec.continuous = false
    rec.maxAlternatives = 1
    let finalText = ''
    rec.onresult = (e) => {
      let live = ''
      for (let i = e.resultIndex; i < e.results.length; i++) {
        const r = e.results[i]
        if (r.isFinal) finalText += r[0].transcript
        else live += r[0].transcript
      }
      setInterim((finalText + live).trim())
    }
    rec.onerror = (e) => {
      const msg = MIC_ERRORS[e.error]
      if (msg) note(msg)
    }
    rec.onend = () => {
      recRef.current = null
      setListening(false)
      setInterim('')
      const said = finalText.trim()
      if (said) sendRef.current?.(said, true)
    }
    try {
      rec.start()
      recRef.current = rec
      setListening(true)
    } catch (e) { /* start() throws if already running */ }
  }

  // closing the panel silences everything
  useEffect(() => {
    if (open) return
    recRef.current?.abort?.()
    stopSpeaking()
  }, [open]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => () => { recRef.current?.abort?.(); if (TTS) window.speechSynthesis.cancel() }, [])

  const toggleVoice = () => {
    if (voiceOn) { setVoiceOn(false); stopSpeaking() }
    else setVoiceOn(true)
  }

  /* ---------- sending ---------- */
  const send = async (raw, viaVoice = false) => {
    const text = raw.trim()
    if (!text || typing) return
    if (viaVoice && TTS && !voiceRef.current) { voiceRef.current = true; setVoiceOn(true) } // talk to it, it talks back
    const userMsg = { id: nextId.current++, from: 'user', text }
    const history = [...messages, userMsg]
    setMessages(history)
    setInput('')
    setTyping(true)
    const res = await reply(history, text)
    setMessages((m) => [...m, { id: nextId.current++, from: 'bot', text: res.text, actions: res.actions }])
    setTyping(false)
    if (voiceRef.current) speak(res.text)
  }
  sendRef.current = send

  const runAction = (a) => {
    if (a.go) {
      if (window.innerWidth < 640) setOpen(false) // on phones the panel would cover the section
      scrollToId(a.go)
    }
  }

  const mode = listening ? 'listening' : speaking ? 'speaking' : typing ? 'thinking' : 'idle'

  return (
    <>
      <AnimatePresence>
        {open && (
          <motion.section
            key="panel"
            className="chat"
            role="dialog"
            aria-label="Chat with Abishek's portfolio assistant"
            initial={{ opacity: 0, y: 24, scale: 0.94 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 24, scale: 0.94 }}
            transition={{ type: 'spring', stiffness: 300, damping: 26 }}
            style={{ transformOrigin: 'bottom right' }}
          >
            <header className="chat-head">
              <span className={`chat-avatar ${mode}`}><RobotFace mode={mode} /></span>
              <div>
                <strong>Portfolio assistant</strong>
                <span>
                  <i />
                  {listening ? 'Listening…' : speaking ? 'Speaking…' : typing ? 'Thinking…' : 'Answers from this page'}
                </span>
              </div>
              {TTS && (
                <button type="button" className={`chat-x${voiceOn ? ' on' : ''}`} aria-pressed={voiceOn} aria-label={voiceOn ? 'Turn off spoken replies' : 'Turn on spoken replies'} title={voiceOn ? 'Spoken replies: on' : 'Spoken replies: off'} onClick={toggleVoice}>
                  <SpeakerIcon on={voiceOn} />
                </button>
              )}
              <button type="button" className="chat-x" aria-label="Close chat" onClick={() => { setOpen(false); launcherRef.current?.focus() }}>
                <Icon d="M6 6l12 12M18 6L6 18" />
              </button>
            </header>

            <div className="chat-log" ref={logRef} role="log" aria-live="polite">
              {messages.map((m) => (
                <motion.div
                  key={m.id}
                  className={`msg ${m.from}${m.note ? ' note' : ''}`}
                  initial={{ opacity: 0, y: 10, scale: 0.97 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  transition={{ duration: 0.3 }}
                >
                  <p>{m.text}</p>
                  {m.actions && (
                    <div className="msg-actions">
                      {m.actions.map((a) => a.href
                        ? <a key={a.label} className="chip-btn" href={a.href} {...(a.ext ? { target: '_blank', rel: 'noopener noreferrer' } : {})} {...(a.download ? { download: true } : {})}>{a.label}</a>
                        : <button key={a.label} type="button" className="chip-btn" onClick={() => runAction(a)}>{a.label}</button>)}
                    </div>
                  )}
                </motion.div>
              ))}
              {typing && (
                <motion.div className="msg bot typing" initial={{ opacity: 0 }} animate={{ opacity: 1 }} aria-label="Assistant is typing">
                  <span /><span /><span />
                </motion.div>
              )}
            </div>

            <div className="chat-suggest" aria-label="Suggested questions">
              {SUGGESTIONS.map((s) => <button key={s} type="button" onClick={() => send(s)} disabled={typing || listening}>{s}</button>)}
            </div>

            {listening ? (
              <div className="chat-listen" role="status">
                <span className="bars" aria-hidden="true">
                  {[0, 1, 2, 3, 4].map((i) => <i key={i} style={{ animationDelay: `${i * 0.12}s` }} />)}
                </span>
                <span className="chat-listen-text">{interim || 'Listening… speak now'}</span>
                <button type="button" className="chat-stop" aria-label="Stop listening and send" title="Done" onClick={() => recRef.current?.stop()}>
                  <Icon><rect x="7" y="7" width="10" height="10" rx="2" fill="currentColor" /></Icon>
                </button>
              </div>
            ) : (
              <form className="chat-form" onSubmit={(e) => { e.preventDefault(); send(input) }}>
                <input
                  ref={inputRef}
                  value={input}
                  onChange={(e) => setInput(e.target.value)}
                  placeholder={SR ? 'Type or tap the mic…' : 'Ask about skills, projects…'}
                  aria-label="Your question"
                  maxLength={200}
                  autoComplete="off"
                />
                {SR && (
                  <button type="button" className="chat-mic" aria-label="Speak your question" title="Speak" onClick={startListening} disabled={typing}>
                    <MicIcon />
                  </button>
                )}
                <button type="submit" aria-label="Send" disabled={!input.trim() || typing}>
                  <Icon><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></Icon>
                </button>
              </form>
            )}
          </motion.section>
        )}
      </AnimatePresence>

      <div className="ship-wrap" ref={shipRef} data-side="left">
        <AnimatePresence>
          {hint && !open && (
            <motion.button
              key="hint"
              type="button"
              className="chat-hint"
              initial={{ opacity: 0, scale: 0.85 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.85 }}
              onClick={() => setOpen(true)}
            >
              {SR ? 'Ask or talk to me' : 'Ask me about Abishek'}
            </motion.button>
          )}
        </AnimatePresence>

        <motion.button
          ref={launcherRef}
          type="button"
          className={`chat-launch${open ? ' is-open' : ''}`}
          aria-label={open ? 'Close chat' : 'Open chat assistant'}
          aria-expanded={open}
          onClick={() => setOpen(!open)}
          initial={{ opacity: 0, scale: 0.6, y: 30 }}
          animate={{ opacity: 1, scale: 1, y: 0 }}
          transition={{ delay: START_DELAY + 0.6, type: 'spring', stiffness: 260, damping: 18 }}
          whileHover={{ scale: 1.08 }}
          whileTap={{ scale: 0.94 }}
        >
          <Avatar mode={mode} motionRef={motionRef} fallback={<RobotFace mode={mode} />} />
        </motion.button>
      </div>
    </>
  )
}
