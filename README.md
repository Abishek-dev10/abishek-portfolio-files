# Abishek M – Portfolio (React + Vite)

React port of the original `index.html`, same design, with every animation kept as a component:
starfield, 3D DevOps infinity loop (three.js, with 2D fallback), typing terminal, tilt cards,
glowing skill outlines, sliding nav pill, scroll progress bar, CV button ripple, contact form.

**Framer Motion** (`framer-motion`) drives: intro loader, hero entrance stagger, hero parallax, scroll-reveal for every block
(`Item` in `components/Section.jsx`), skill chips popping in with a spring, spring-smoothed progress bar, hover/tap on buttons.
`MotionConfig reducedMotion="user"` in `App.jsx` respects the OS reduced-motion setting.

## Run
```bash
npm install
npm run dev        # http://localhost:5173
npm run build      # outputs dist/
npm run preview
```

## Edit content
All text lives in `src/data.js` (skills, jobs, projects, contact, form endpoint, CV file name).
Colours and layout are in `src/styles.css`.

## Resume
Copy your `.docx` into `public/` as `Abishek_M_DevOps_Resume_W.docx`.

## Deploy (GitHub Pages)
`vite.config.js` uses `base: './'`, so `dist/` works on any sub-path. Upload `dist/` contents
or use the `gh-pages` package / a GitHub Action.

## Structure
```
src/
  App.jsx  main.jsx  data.js  styles.css
  hooks/useMotion.js        reduced-motion, shared pointer, smooth scroll
  components/
    Stars Orb Progress Navbar Hero Terminal Tilt Section SkillRow CvButton ContactForm
```

## Back-to-top & assistant
- `components/BackToTop.jsx`: floating button (appears after 600px) with a scroll-progress ring; fades back to the top.
- `components/ChatBot.jsx` + `src/bot.js`: a portfolio assistant. It answers **only from `src/data.js`**
  (skills, jobs, projects, education, contact), including "does he know X?" lookups, so update your data and the bot stays correct.
- Want a real AI model? Set `CHAT.endpoint` in `src/data.js` to your own serverless proxy that accepts
  `POST { messages: [{role, content}] }` and returns `{ reply: "..." }`. Keep API keys on the server, never in this front-end code.
  If the endpoint fails, the built-in assistant answers instead.

## Voice + 3D robot
- **Voice** (in `ChatBot.jsx`): the mic button uses the browser's speech recognition (Chrome, Edge, Safari; hidden where unsupported, e.g. Firefox).
  It needs HTTPS or `localhost` and microphone permission. After you speak once, replies are read aloud (speaker icon in the header toggles it).
  No API keys or services are involved.
- **3D launcher** (`components/RobotShip.jsx`): a robot flying a saucer, built with three.js. It follows your cursor, waves on hover,
  and changes eye colour / thruster power when the assistant is listening, thinking or speaking. Falls back to a 2D robot face if WebGL is unavailable.

## Roaming ship
`hooks/useRoam.js` flies the robot ship around the whole viewport on a smooth looping path. It hovers in place when you point at it
(so it is easy to click), leans into turns, flies back to the bottom-right corner while the chat is open, and stays parked for visitors who
prefer reduced motion. Set `CHAT.roam = false` in `src/data.js` to keep it parked.

## Night sky & colours
- `components/Sky.jsx` paints a realistic night sky once (Milky Way band, dust lanes, thousands of stars in real spectral colours from `src/starColors.js`).
  The fly-through stars from `Stars.jsx` use the same colours. A soft red glow is the only coloured light.
- Theme colours are the variables at the top of `src/styles.css` (`--accent` is the glowing red).

## Choosing the 3D character
`CHAT.character` in `src/data.js`: `'hero'` (default) is an original armored space-hero robot with jet boots, a glowing chest core and an orbiting
energy ring (`components/HeroBot.jsx`); `'saucer'` is the little robot in a flying saucer (`components/RobotShip.jsx`).
