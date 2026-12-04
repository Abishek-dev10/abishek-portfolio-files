import { CONTACT, CV_FILE, JOBS, PIPELINE, PROJECTS, SKILLS } from './data'

/* A small, data-driven assistant: every answer is built from src/data.js, so it never goes
   out of date and never invents facts. Anything it can't answer is sent to your contact details. */

const esc = (s) => s.replace(/[.*+?^${}()|[\]\\/]/g, '\\$&')
const list = (a) => (a.length <= 1 ? a.join('') : a.slice(0, -1).join(', ') + ' and ' + a[a.length - 1])

const go = (label, id) => ({ label, go: id })
const CONTACT_ACTIONS = [
  { label: 'Email', href: `mailto:${CONTACT.email}?subject=Hello%20Abishek` },
  { label: 'LinkedIn', href: CONTACT.linkedin, ext: true },
  { label: 'GitHub', href: CONTACT.github, ext: true },
]

// ---- technology lookup built from the skills list
const TERMS = (() => {
  const m = new Map()
  SKILLS.forEach(([, chips]) => chips.forEach((chip) => {
    const base = chip.replace(/\s*\(.*?\)/, '').trim()
    m.set(base.toLowerCase(), base)
    const acr = chip.match(/\(([A-Z]{2,})\)/)
    if (acr) m.set(acr[1].toLowerCase(), acr[1])
  }))
  ;[['k8s', 'Kubernetes'], ['elk', 'ELK Stack'], ['tf', 'Terraform'], ['cloudwatch', 'CloudWatch']].forEach(([k, v]) => m.set(k, v))
  return [...m.entries()].sort((a, b) => b[0].length - a[0].length) // longest first
})()

function findTech(q) {
  let rest = ' ' + q.toLowerCase() + ' '
  const found = []
  for (const [term, display] of TERMS) {
    const re = new RegExp(`(^|[^a-z0-9])${esc(term)}(?![a-z0-9])`, 'g')
    if (re.test(rest)) {
      if (!found.includes(display)) found.push(display)
      rest = rest.replace(re, '$1 ') // mask it so shorter terms (git) don't re-match inside longer ones (github)
    }
  }
  return found
}

function techAnswer(names) {
  const lines = names.slice(0, 3).map((d) => {
    const re = new RegExp(`(^|[^a-z0-9])${esc(d.toLowerCase())}(?![a-z0-9])`, 'i')
    const cats = SKILLS.filter(([, chips]) => chips.some((c) => re.test(c))).map(([t]) => t.toLowerCase())
    const orgs = JOBS.filter((j) => re.test(j.points.join(' '))).map((j) => j.org)
    const clients = PROJECTS.filter((p) => re.test([p.title, ...p.points, ...p.tags].join(' '))).map((p) => p.client)
    let t = `${d}: yes, it's in Abishek's toolbox${cats.length ? ` (${list(cats)})` : ''}.`
    if (orgs.length) t += ` He has used it in his work at ${list(orgs)}.`
    if (clients.length) t += ` It also features in the ${list(clients)} project${clients.length > 1 ? 's' : ''}.`
    return t
  })
  return { text: lines.join('\n\n'), actions: [go('See all skills', 'skills'), go('See experience', 'experience')] }
}

const experience = () => ({
  text: JOBS.map((j) => `• ${j.title}, ${j.org} (${j.when})`).join('\n') + '\n\nAbout two years in total, internship included.',
  actions: [go('Open experience', 'experience')],
})

const projectsAll = () => ({
  text: PROJECTS.map((p) => `• ${p.client} (${p.domain}): ${p.title}`).join('\n'),
  actions: [go('Open projects', 'projects')],
})

const projectOne = (p) => ({
  text: `${p.client} (${p.domain}): ${p.title}.\n\n${p.points.slice(0, 3).map((x) => '• ' + x).join('\n')}\n\nTools: ${list(p.tags)}.`,
  actions: [go('Open projects', 'projects')],
})

const RULES = [
  [/\b(thanks|thank you|thx|cheers)\b/, () => ({ text: 'You’re welcome! Anything else you’d like to know about Abishek?' })],
  [/^\s*(bye|goodbye|see you|cya)\b/, () => ({ text: 'Thanks for stopping by. If you’d like to talk, his contact details are at the bottom of the page.', actions: [go('Go to contact', 'contact')] })],
  [/^\s*(hi+|hello+|hey+|yo|hola|good (morning|afternoon|evening))\b[\s!.?]*$/, () => ({ text: 'Hi there! Ask me about Abishek’s skills, experience, projects, education, or how to reach him.' })],
  [/\b(who are you|are you (a |an )?(bot|ai|human|real)|what are you|your name)\b/, () => ({ text: 'I’m a small assistant built into this portfolio. I answer from what’s on this page, so I can tell you about Abishek’s skills, work, projects and contact details.' })],
  [/\b(resume|cv|curriculum)\b/, () => ({ text: 'Here’s his CV as a Word document.', actions: [{ label: 'Download CV', href: import.meta.env.BASE_URL + CV_FILE, download: true }] })],
  [/\b(linkedin|github (profile|link|account|url|page)|contact|e-?mail|mail|phone|call|number|reach|get in touch|connect|message)\b/, () => ({ text: `You can reach Abishek at ${CONTACT.email} or ${CONTACT.phone}. He’s also on LinkedIn and GitHub, and the contact form at the bottom of the page works too.`, actions: [...CONTACT_ACTIONS, go('Contact form', 'contact')] })],
  [/\b(available|availability|open to|looking for|opportunit|hire|hiring|recruit|join|notice)\b/, () => ({ text: 'Abishek is open to DevOps and Cloud roles, based in Chennai and open to relocating to Bengaluru. For things like notice period or start date, please ask him directly.', actions: [...CONTACT_ACTIONS.slice(0, 1), go('Contact form', 'contact')] })],
  [/\b(where|location|located|based|chennai|bengaluru|bangalore|relocat|city|live)\b/, () => ({ text: 'Abishek is based in Chennai and open to relocating to Bengaluru.' })],
  [/\b(education|degree|college|university|school|study|studied|graduat|b\.?\s?tech|qualification)\b/, () => ({ text: 'Bachelor of Technology in Information Technology from E.G.S. Pillay Engineering College (2021 – 2024).', actions: [go('Open education', 'education')] })],
  [/\b(cigna|healthcare|patient|health)\b/, () => projectOne(PROJECTS[0])],
  [/\b(barclays|banking|bank)\b/, () => projectOne(PROJECTS[1])],
  [/\b(project|projects|client|clients|portfolio work)\b/, projectsAll],
  [/\b(experience|worked|work history|work experience|job|jobs|career|role|roles|intern|internship|employ|employer|company|companies|zigma|impact infotech|shivin|how long|years)\b/, experience],
  [/\b(workflow|how (do|does) (you|he) work|pipeline|ci\s?\/?\s?cd|process|deliver)\b/, () => ({ text: 'He thinks of delivery as a pipeline:\n' + PIPELINE.map((s) => `• ${s.title} (${s.label.toLowerCase()}): ${s.items.join(', ')}`).join('\n'), actions: [go('Open pipeline', 'pipeline')] })],
  [/\b(skill|skills|stack|tools|tooling|technolog|toolbox|expertise|good at|strengths|tech)\b/, () => ({ text: 'The core of his work is AWS, Terraform, CI/CD (Jenkins, GitHub Actions, CodePipeline), Docker and Kubernetes on EKS with Helm, and monitoring with CloudWatch, Prometheus, Grafana, ELK and Splunk. He automates with Python, Bash and Ansible. Ask about any specific tool and I’ll tell you where he’s used it.', actions: [go('Open skills', 'skills')] })],
  [/\b(who|about|introduce|yourself|summary|tell me|overview|abishek)\b/, () => ({ text: 'Abishek M is a DevOps Engineer from Chennai. He designs, automates and runs cloud infrastructure on AWS, with about two years of work (internship included) across Terraform, CI/CD, Kubernetes on EKS and monitoring, focused on reliability, cost efficiency and faster release cycles.', actions: [go('See experience', 'experience'), go('See projects', 'projects')] })],
  [/\b(certif|salary|ctc|expected|package|age|married|visa|notice period)\b/, () => ({ text: 'That isn’t covered on this page, so I don’t want to guess. Please ask Abishek directly.', actions: [CONTACT_ACTIONS[0], go('Contact form', 'contact')] })],
]

export const SUGGESTIONS = ['Skills', 'Experience', 'Projects', 'Does he know Terraform?', 'Resume', 'Contact']

export function answer(question) {
  const q = question.toLowerCase().trim()
  // greetings / thanks / bot-identity first, then specific tools, then topics
  for (const [re, fn] of RULES.slice(0, 4)) if (re.test(q)) return fn()
  const tech = findTech(q)
  if (tech.length) return techAnswer(tech)
  for (const [re, fn] of RULES.slice(4)) if (re.test(q)) return fn()
  return {
    text: 'I’m not sure about that one. I can talk about Abishek’s skills, experience, projects, education, location or contact details. For anything else, it’s best to ask him directly.',
    actions: [CONTACT_ACTIONS[0], go('Contact form', 'contact')],
  }
}
