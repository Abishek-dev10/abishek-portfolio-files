import { useRef, useState } from 'react'
import { CONTACT } from '../data'
import { Item } from './Section'

export default function ContactForm() {
  const formRef = useRef(null)
  const [note, setNote] = useState({ text: '', kind: '' })
  const [busy, setBusy] = useState(false)
  const [invalid, setInvalid] = useState(null)

  const say = (text, kind = '') => setNote({ text, kind })

  const onSubmit = (e) => {
    e.preventDefault()
    if (busy) return
    const f = formRef.current
    const d = new FormData(f)
    if (d.get('company')) return // honeypot
    const name = (d.get('name') || '').trim()
    const email = (d.get('email') || '').trim()
    const msg = (d.get('message') || '').trim()

    let bad = null
    if (!name) bad = 'name'
    else if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad = 'email'
    else if (msg.length < 10) bad = 'message'
    setInvalid(bad)
    if (bad) {
      f.elements[bad].focus()
      say(bad === 'message' ? 'Please write a short message (10+ characters).' : `Please enter a valid ${bad}.`, 'err')
      return
    }

    const mail = `mailto:${CONTACT.email}?subject=${encodeURIComponent('Portfolio message from ' + name)}&body=${encodeURIComponent(`${msg}\n\n${name} (${email})`)}`
    const fallback = () => {
      say(`Couldn’t send from this page. Opening your email app, or write to ${CONTACT.email}.`, 'err')
      window.location.href = mail
    }
    if (!CONTACT.endpoint) { say('Opening your email app…', 'ok'); window.location.href = mail; return }

    setBusy(true)
    say('Sending…')
    fetch(CONTACT.endpoint, {
      method: 'POST',
      headers: { Accept: 'application/json', 'Content-Type': 'application/json' },
      body: JSON.stringify({ name, email, message: msg, _subject: 'Portfolio message from ' + name, _replyto: email }),
    })
      .then((r) => { if (!r.ok) throw new Error('bad'); return r.json() })
      .then((j) => {
        if (j && (j.success === false || j.success === 'false')) throw new Error('rejected')
        f.reset()
        say('Thanks! Your message was sent.', 'ok')
      })
      .catch(fallback)
      .finally(() => setBusy(false))
  }

  const inv = (k) => (invalid === k ? 'true' : undefined)

  return (
    <Item as="form" ref={formRef} className="form" delay={0.1} noValidate aria-label="Send a message" onSubmit={onSubmit}>
      <label>Name<input name="name" type="text" autoComplete="name" required aria-describedby="form-note" aria-invalid={inv('name')} /></label>
      <label>Email<input name="email" type="email" autoComplete="email" required aria-describedby="form-note" aria-invalid={inv('email')} /></label>
      <label>Message<textarea name="message" rows="5" required aria-describedby="form-note" aria-invalid={inv('message')} /></label>
      <input className="hp" name="company" type="text" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <div><button className="btn primary" type="submit" aria-disabled={busy || undefined}>Send message</button></div>
      <p id="form-note" className={`form-note ${note.kind}`} role="status" aria-live="polite">{note.text}</p>
    </Item>
  )
}
