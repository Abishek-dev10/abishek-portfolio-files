// Star colours by spectral class, weighted like a real sky (rgb strings, weight).
// blue-white O/B, white-blue A, white F, yellow-white G, yellow-orange K, red-orange M
const CLASSES = [
  ['155,176,255', 12],
  ['202,215,255', 18],
  ['248,247,255', 24],
  ['255,244,234', 20],
  ['255,236,200', 12],
  ['255,210,161', 9],
  ['255,175,130', 5],
]
const TOTAL = CLASSES.reduce((a, c) => a + c[1], 0)

export function pickStarColor() {
  let r = Math.random() * TOTAL
  for (const [rgb, w] of CLASSES) { r -= w; if (r <= 0) return rgb }
  return CLASSES[2][0]
}
