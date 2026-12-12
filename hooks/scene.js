// A Yosemite valley at one moment between midday (t = 0) and deep night (t = 1).
// The geometry is built once; each moment only swaps colors and opacities.

/** Number of steps between day and night; the scene for step n is at t = n / STEPS. */
export const STEPS = 24

// ---------- small helpers ----------

function rng(seed) {
  let a = seed >>> 0
  return () => {
    a = (a + 0x6d2b79f5) >>> 0
    let x = a
    x = Math.imul(x ^ (x >>> 15), x | 1)
    x ^= x + Math.imul(x ^ (x >>> 7), x | 61)
    return ((x ^ (x >>> 14)) >>> 0) / 4294967296
  }
}

const r1 = v => Math.round(v * 10) / 10

function rgbOf(hex) {
  return [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16))
}

function hexOf(rgb) {
  return '#' + rgb.map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('')
}

// Keyframe times: midday, golden hour, sunset, alpenglow / blue hour, dusk, night.
const KEYS = [0, 0.4, 0.6, 0.72, 0.85, 1]

function segment(t) {
  const x = Math.max(0, Math.min(1, t))
  let i = 0
  while (i < KEYS.length - 2 && x > KEYS[i + 1]) i++
  const span = KEYS[i + 1] - KEYS[i]
  const f = span === 0 ? 0 : (x - KEYS[i]) / span
  return [i, f * f * (3 - 2 * f)]
}

function color(track, t) {
  const [i, f] = segment(t)
  const a = rgbOf(track[i])
  const b = rgbOf(track[i + 1])
  return hexOf(a.map((v, k) => v + (b[k] - v) * f))
}

function num(track, t) {
  const [i, f] = segment(t)
  return track[i] + (track[i + 1] - track[i]) * f
}

function mix(c1, c2, f) {
  const a = rgbOf(c1)
  const b = rgbOf(c2)
  return hexOf(a.map((v, k) => v + (b[k] - v) * f))
}

// ---------- color tracks, one value per key ----------

const SKY_TOP = ['#2f6db5', '#3d6fae', '#4a5e9c', '#2e3466', '#151a3a', '#050814']
const SKY_MID = ['#6fa6dc', '#8fb4d8', '#d79a86', '#8a5a7e', '#2c2d55', '#0b1128']
const SKY_LOW = ['#c6e0f2', '#f2d9a8', '#f9a95e', '#e07a5c', '#5a3f62', '#141b36']
const SUN = ['#fffdf2', '#fff0c4', '#ffc070', '#ff8a4a', '#ff8a4a', '#ff8a4a']
const SUN_X = [820, 880, 930, 960, 980, 980]
const SUN_Y = [140, 300, 440, 520, 600, 700]
const SUN_OP = [1, 1, 1, 0.9, 0, 0]
const GLOW_OP = [0.35, 0.5, 0.7, 0.45, 0, 0]
const MOON_X = [300, 300, 300, 310, 340, 360]
const MOON_Y = [760, 760, 700, 520, 330, 200]
const MOON_OP = [0, 0, 0, 0.3, 0.85, 1]
const STAR_OP = [0, 0, 0, 0.15, 0.6, 1]
const LIT = ['#d6d0c3', '#e6cfa6', '#eeb08f', '#9a7f8f', '#4a4a62', '#22253a']
const SHADE = ['#9c978d', '#a88d70', '#a3706f', '#5e5068', '#2a2a40', '#12141f']
const FAR = ['#9fb3c6', '#b9a99a', '#c78a7c', '#6a5878', '#2e2e4c', '#141a2e']
const MID = ['#6f8378', '#7c745e', '#7f5c5a', '#40394f', '#1a1e30', '#0a0e1c']
const FOREST_FAR = ['#3e5a44', '#4a5a3c', '#4a4636', '#2a2c34', '#141a22', '#080c12']
const FOREST_NEAR = ['#1f3325', '#252f20', '#28261f', '#16181e', '#0a0e13', '#040609']
const MEADOW = ['#7e9a4a', '#9a9448', '#9a7446', '#45443c', '#1c2220', '#0b100f']
const CLOUD = ['#ffffff', '#fff1d8', '#ffc9a6', '#a88aa0', '#3a3a5a', '#1a1f36']
const CLOUD_OP = [0.9, 0.85, 0.85, 0.6, 0.35, 0.25]
const FALL = ['#f4f8fb', '#fbf1e0', '#ffdcc8', '#b8b0c8', '#6c7290', '#4a5270']
const HAZE_OP = [0.45, 0.4, 0.45, 0.35, 0.25, 0.2]
const BIRD_OP = [0.75, 0.7, 0.35, 0, 0, 0]
const LAMP_OP = [0, 0, 0, 0, 0.6, 1]

// ---------- geometry, built once ----------

/** Rough up a polyline: split each segment and nudge the new points. */
function rough(points, seed, jitter, splits) {
  const r = rng(seed)
  const out = [points[0]]
  for (let i = 1; i < points.length; i++) {
    const [x0, y0] = points[i - 1]
    const [x1, y1] = points[i]
    for (let s = 1; s <= splits; s++) {
      const f = s / (splits + 1)
      out.push([x0 + (x1 - x0) * f + (r() - 0.5) * jitter * 0.6, y0 + (y1 - y0) * f + (r() - 0.5) * jitter])
    }
    out.push(points[i])
  }
  return out
}

function poly(points) {
  return 'M' + points.map(([x, y]) => `${r1(x)} ${r1(y)}`).join('L') + 'Z'
}

/** A conifer silhouette: a trunk and stacked, ragged tiers of boughs. */
function pine(x, base, h, w, r) {
  const tiers = Math.max(5, Math.round(h / 22))
  const top = base - h
  const crownBase = base - h * 0.08
  const right = []
  for (let i = 1; i <= tiers; i++) {
    const f = i / tiers
    const y = top + (crownBase - top) * f
    const wide = (w / 2) * (0.25 + 0.75 * f) * (0.75 + 0.5 * r())
    right.push([x + wide, y])
    if (i < tiers) right.push([x + wide * 0.35, y - h * 0.02])
  }
  const trunk = Math.max(1.5, w * 0.05)
  const pts = [[x, top], ...right, [x + trunk, crownBase], [x + trunk, base], [x - trunk, base], [x - trunk, crownBase]]
  for (let i = right.length - 1; i >= 0; i--) {
    const [px, py] = right[i]
    pts.push([x - (px - x) * (0.85 + 0.3 * r()), py + (r() - 0.5) * 4])
  }
  return poly(pts)
}

// El Capitan: the great granite prow on the left.
const EL_CAP_PTS = rough(
  [[-20, 250], [80, 236], [190, 226], [300, 238], [380, 260], [430, 290], [456, 340], [468, 420], [478, 520], [490, 620], [504, 700], [522, 800], [530, 845], [-20, 845]],
  11, 10, 3,
)
const EL_CAP = poly(EL_CAP_PTS)

// Half Dome, far up the valley: sheer face to the left, the rounded crown falling away.
const HALF_DOME = poly(rough(
  [[955, 600], [978, 500], [996, 430], [1010, 378], [1018, 360], [1055, 344], [1100, 348], [1150, 372], [1196, 418], [1238, 480], [1280, 560], [1300, 600]],
  23, 4, 2,
))
const HALF_DOME_FACE = poly(rough([[955, 600], [978, 500], [996, 430], [1010, 378], [1018, 360], [1034, 362], [1026, 440], [1018, 520], [1012, 600]], 29, 3, 1))

// The high country behind everything.
const FAR_RIDGE = poly(rough(
  [[-20, 470], [160, 430], [330, 452], [520, 470], [640, 448], [760, 470], [880, 456], [1000, 488], [1180, 470], [1330, 432], [1480, 452], [1620, 430], [1620, 700], [-20, 700]],
  37, 18, 4,
))

// Forested lower slopes across the valley.
const MID_RIDGE = poly(rough(
  [[380, 640], [520, 600], [660, 618], [800, 590], [940, 612], [1080, 596], [1200, 620], [1320, 600], [1420, 640], [1420, 820], [380, 820]],
  41, 12, 4,
))

// Cathedral Rocks and the fall's lip, on the right.
const RIGHT_CLIFF = poly(rough(
  [[1620, 280], [1560, 268], [1500, 286], [1452, 322], [1418, 372], [1398, 420], [1390, 444], [1372, 486], [1352, 540], [1326, 602], [1306, 680], [1294, 800], [1620, 800]],
  53, 8, 3,
))
const SPIRE = poly(rough([[1250, 800], [1262, 640], [1276, 560], [1288, 520], [1300, 560], [1312, 640], [1320, 800]], 59, 5, 2))

// Vertical striations down El Capitan's face, clipped to its outline.
const STREAKS = (() => {
  const r = rng(71)
  let d = ''
  for (let i = 0; i < 46; i++) {
    const x = 150 + r() * 290
    const y = 290 + r() * 80
    const len = 120 + r() * (760 - y - 120)
    const bend = (r() - 0.5) * 16
    d += `M${r1(x)} ${r1(y)}q${r1(bend)} ${r1(len / 2)} ${r1(bend * 0.4)} ${r1(len)}`
  }
  return d
})()

const FOREST_FAR_PATH = (() => {
  const r = rng(83)
  let d = ''
  for (let x = 300; x < 1560; x += 11 + r() * 9) {
    d += pine(x, 812 + r() * 10, 40 + r() * 55, 16 + r() * 12, r)
  }
  return d
})()

const FOREST_NEAR_PATH = (() => {
  const r = rng(97)
  const trees = [[-10, 1010, 560, 120], [60, 1015, 470, 100], [140, 1020, 380, 84], [205, 1020, 250, 60], [1400, 1020, 260, 62], [1462, 1015, 400, 92], [1540, 1010, 520, 116], [1610, 1015, 440, 100]]
  return trees.map(([x, b, h, w]) => pine(x, b, h, w, r)).join('')
})()

const STARS = (() => {
  const r = rng(101)
  const groups = ['', '', '']
  for (let i = 0; i < 150; i++) {
    const x = r() * 1600
    const y = r() * r() * 560
    const size = r() < 0.08 ? 1.9 : 0.6 + r() * 0.9
    groups[i % 3] += `<circle cx="${r1(x)}" cy="${r1(y)}" r="${r1(size)}"/>`
  }
  return groups
})()

const LAMPS = '<circle cx="428" cy="452" r="1.6"/><circle cx="452" cy="530" r="1.6"/><circle cx="397" cy="610" r="1.6"/>'

const STYLE = `<style>
.cl{animation:drift 170s ease-in-out infinite alternate}
.cl2{animation:drift 230s ease-in-out infinite alternate-reverse}
@keyframes drift{from{transform:translateX(-140px)}to{transform:translateX(160px)}}
.tw1{animation:tw 7s ease-in-out infinite alternate}
.tw2{animation:tw 9s ease-in-out infinite alternate-reverse}
.tw3{animation:tw 12s ease-in-out infinite alternate}
@keyframes tw{from{opacity:1}to{opacity:.4}}
.fl{animation:fl 2.6s linear infinite}
.fl2{animation:fl 3.4s linear infinite}
@keyframes fl{to{stroke-dashoffset:-88}}
.sp{animation:sp 9s ease-in-out infinite alternate}
@keyframes sp{from{opacity:.55}to{opacity:.9}}
.rv{animation:rv 16s linear infinite}
@keyframes rv{to{stroke-dashoffset:-120}}
.bd{animation:bd 120s linear infinite}
@keyframes bd{from{transform:translate(-260px,40px)}to{transform:translate(1900px,-60px)}}
.lp{animation:lp 6s ease-in-out infinite alternate}
@keyframes lp{from{opacity:.5}to{opacity:1}}
</style>`

const RIVER = 'M770 836C810 858 712 880 768 906C846 940 770 968 700 1010L930 1010C990 962 1012 930 924 900C862 878 884 854 808 836Z'
const RIVER_LINE = 'M790 840C806 862 744 884 800 906C860 932 800 965 800 1010'

// ---------- one moment ----------

/** The scene's SVG at step `step` of STEPS (0 is midday, STEPS is deep night). */
export function sceneSvg(step, options = {}) {
  const t = Math.max(0, Math.min(STEPS, step)) / STEPS
  const top = color(SKY_TOP, t)
  const mid = color(SKY_MID, t)
  const low = color(SKY_LOW, t)
  const lit = color(LIT, t)
  const shade = color(SHADE, t)
  const far = color(FAR, t)
  const cloud = color(CLOUD, t)
  const fall = color(FALL, t)
  const sunOp = num(SUN_OP, t)
  const glowOp = num(GLOW_OP, t)
  const moonOp = num(MOON_OP, t)
  const starOp = num(STAR_OP, t)
  const birdOp = num(BIRD_OP, t)
  const lampOp = num(LAMP_OP, t)
  const sx = r1(num(SUN_X, t))
  const sy = r1(num(SUN_Y, t))
  const mx = r1(num(MOON_X, t))
  const my = r1(num(MOON_Y, t))
  const domeLit = mix(lit, far, 0.35)
  const domeShade = mix(shade, far, 0.45)
  const water = mix(mid, low, 0.5)

  let s = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">`
  if (!options.noStyle) s += STYLE
  s += `<defs>`
  s += `<linearGradient id="sky" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${top}"/><stop offset="0.5" stop-color="${mid}"/><stop offset="0.82" stop-color="${low}"/></linearGradient>`
  s += `<radialGradient id="glow"><stop offset="0" stop-color="${color(SUN, t)}" stop-opacity="0.9"/><stop offset="0.25" stop-color="${low}" stop-opacity="0.5"/><stop offset="1" stop-color="${low}" stop-opacity="0"/></radialGradient>`
  s += `<radialGradient id="moonglow"><stop offset="0" stop-color="#dfe6ff" stop-opacity="0.35"/><stop offset="1" stop-color="#dfe6ff" stop-opacity="0"/></radialGradient>`
  s += `<linearGradient id="cap" x1="0" y1="0" x2="1" y2="0.15"><stop offset="0" stop-color="${shade}"/><stop offset="0.62" stop-color="${lit}"/><stop offset="0.9" stop-color="${mix(lit, shade, 0.3)}"/><stop offset="1" stop-color="${shade}"/></linearGradient>`
  s += `<linearGradient id="dome" x1="0" y1="0" x2="1" y2="0"><stop offset="0" stop-color="${domeLit}"/><stop offset="1" stop-color="${domeShade}"/></linearGradient>`
  s += `<linearGradient id="cliff" x1="1" y1="0" x2="0" y2="0.3"><stop offset="0" stop-color="${shade}"/><stop offset="0.7" stop-color="${mix(lit, shade, 0.25)}"/><stop offset="1" stop-color="${mix(lit, shade, 0.5)}"/></linearGradient>`
  s += `<linearGradient id="haze" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${low}" stop-opacity="0"/><stop offset="0.6" stop-color="${low}" stop-opacity="${num(HAZE_OP, t)}"/><stop offset="1" stop-color="${low}" stop-opacity="0"/></linearGradient>`
  s += `<linearGradient id="river" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="${water}"/><stop offset="1" stop-color="${mix(top, mid, 0.5)}"/></linearGradient>`
  s += `</defs>`

  s += `<rect width="1600" height="1000" fill="url(#sky)"/>`

  if (starOp > 0.01) {
    s += `<g fill="#f4f1ff" opacity="${r1(starOp)}">`
    s += `<g class="tw1">${STARS[0]}</g><g class="tw2">${STARS[1]}</g><g class="tw3">${STARS[2]}</g></g>`
  }
  if (moonOp > 0.01) {
    s += `<g opacity="${r1(moonOp)}"><circle cx="${mx}" cy="${my}" r="90" fill="url(#moonglow)"/>`
    s += `<circle cx="${mx}" cy="${my}" r="22" fill="#eef0f6"/>`
    s += `<circle cx="${mx - 7}" cy="${my - 5}" r="5" fill="#d3d7e2"/><circle cx="${mx + 6}" cy="${my + 7}" r="4" fill="#d3d7e2"/><circle cx="${mx + 8}" cy="${my - 8}" r="2.5" fill="#dadde6"/></g>`
  }
  if (glowOp > 0.01) {
    s += `<circle cx="${sx}" cy="${sy}" r="260" fill="url(#glow)" opacity="${r1(glowOp)}"/>`
  }
  if (sunOp > 0.01) {
    s += `<circle cx="${sx}" cy="${sy}" r="30" fill="${color(SUN, t)}" opacity="${r1(sunOp)}"/>`
  }

  s += `<g fill="${cloud}" opacity="${r1(num(CLOUD_OP, t) * 0.8)}">`
  s += `<g class="cl"><ellipse cx="520" cy="150" rx="150" ry="26"/><ellipse cx="600" cy="136" rx="90" ry="30"/><ellipse cx="460" cy="160" rx="80" ry="18"/></g>`
  s += `<g class="cl2"><ellipse cx="1180" cy="210" rx="170" ry="22"/><ellipse cx="1240" cy="196" rx="80" ry="24"/><ellipse cx="1420" cy="120" rx="110" ry="16"/></g>`
  s += `</g>`

  if (birdOp > 0.01) {
    s += `<g class="bd" fill="none" stroke="#2b2f33" stroke-width="2" stroke-linecap="round" opacity="${r1(birdOp)}">`
    s += `<path d="M0 300q7-7 14 0q7-7 14 0"/><path d="M40 318q6-6 12 0q6-6 12 0"/><path d="M-30 326q5-5 10 0q5-5 10 0"/></g>`
  }

  s += `<path d="${FAR_RIDGE}" fill="${far}"/>`
  s += `<path d="${HALF_DOME}" fill="url(#dome)"/>`
  s += `<path d="${HALF_DOME_FACE}" fill="${mix(domeLit, lit, 0.3)}" opacity="0.7"/>`
  s += `<rect y="430" width="1600" height="400" fill="url(#haze)"/>`
  s += `<path d="${MID_RIDGE}" fill="${color(MID, t)}"/>`

  s += `<path d="${SPIRE}" fill="${mix(shade, far, 0.25)}"/>`
  s += `<path d="${RIGHT_CLIFF}" fill="url(#cliff)"/>`
  s += `<g fill="none" stroke="${fall}" stroke-linecap="round">`
  s += `<path d="M1390 446C1386 560 1380 664 1376 780" stroke-width="9" opacity="0.55"/>`
  s += `<path class="fl" d="M1389 446C1385 560 1379 664 1375 780" stroke-width="3" stroke-dasharray="18 26" opacity="0.9"/>`
  s += `<path class="fl2" d="M1392 452C1389 560 1384 664 1380 780" stroke-width="2" stroke-dasharray="10 34" opacity="0.8"/>`
  s += `</g>`
  s += `<ellipse class="sp" cx="1376" cy="782" rx="46" ry="16" fill="${fall}" opacity="0.6"/>`

  s += `<path d="${EL_CAP}" fill="url(#cap)"/>`
  s += `<path d="${STREAKS}" fill="none" stroke="${shade}" stroke-width="2.2" opacity="0.32"/>`
  if (lampOp > 0.01) {
    s += `<g class="lp" fill="#ffd27a" opacity="${r1(lampOp)}">${LAMPS}</g>`
  }

  s += `<rect y="600" width="1600" height="240" fill="url(#haze)" opacity="0.6"/>`
  s += `<path d="${FOREST_FAR_PATH}" fill="${color(FOREST_FAR, t)}"/>`
  s += `<rect x="-20" y="808" width="1640" height="40" fill="${color(FOREST_FAR, t)}"/>`
  s += `<path d="M-20 842C200 830 420 848 640 838C860 828 1100 846 1320 836C1460 830 1560 838 1620 834L1620 1010L-20 1010Z" fill="${color(MEADOW, t)}"/>`
  s += `<path d="${RIVER}" fill="url(#river)"/>`
  s += `<path class="rv" d="${RIVER_LINE}" fill="none" stroke="${mix(low, '#ffffff', 0.4)}" stroke-width="2" stroke-dasharray="6 54" opacity="0.6"/>`
  s += `<path d="${FOREST_NEAR_PATH}" fill="${color(FOREST_NEAR, t)}"/>`
  s += `</svg>`
  if (options.flat) {
    // Gradients swapped for flat colors, for finding what a surface refuses.
    const flat = { sky: mid, glow: low, moonglow: '#dfe6ff', cap: lit, dome: domeLit, cliff: shade, haze: low, river: water }
    s = s.replace(/<defs>[\s\S]*?<\/defs>/, '').replace(/url\(#(\w+)\)/g, (_, id) => flat[id] ?? '#888888')
  }
  return s
}

/** How far along day-to-night a fill of `fraction` (0 to 1) is, as a whole step. */
export function stepOf(fraction) {
  return Math.max(0, Math.min(STEPS, Math.round(fraction * STEPS)))
}

const BASE = '<rect width="1600" height="1000" fill="#f08a3c"/><path d="M0 1000L500 380L900 760L1200 520L1600 1000Z" fill="#2a2440"/>'
const OPEN = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" width="100%" height="100%">'

/** Test pictures 1-5, each adding one feature of the full scene. */
export function testSvg(n) {
  if (n === 1) return OPEN + BASE + '</svg>'
  if (n === 2) return OPEN + '<style>.m{animation:m 6s ease-in-out infinite alternate}@keyframes m{from{opacity:1}to{opacity:.5}}</style>' + BASE + '<circle class="m" cx="1200" cy="200" r="60" fill="#fff6d8"/></svg>'
  if (n === 3) return OPEN + '<defs><linearGradient id="g" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2f6db5"/><stop offset="1" stop-color="#f9a95e"/></linearGradient></defs><rect width="1600" height="1000" fill="url(#g)"/><path d="M0 1000L500 380L900 760L1200 520L1600 1000Z" fill="#2a2440"/></svg>'
  if (n === 4) return sceneSvg(24, { noStyle: true, flat: true })
  return sceneSvg(24, { noStyle: true })
}

// ---------- a still version, for surfaces that draw grounds but not scenes ----------

const K = 0.16 // 1600 x 1000 down to the ground's 256 x 160 grid
const r2 = v => Math.round(v * 100) / 100
const sc = d => d.replace(/-?\d+(?:\.\d+)?/g, n => String(r2(Number(n) * K)))

/** `hex` at opacity `a` over `under`, as one solid color. */
function over(hex, a, under) {
  return mix(under, hex, Math.max(0, Math.min(1, a)))
}

/** An ellipse as a 16-sided polygon, in grid units: no arcs. */
function blob(cx, cy, rx, ry = rx) {
  let d = ''
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    d += `${i === 0 ? 'M' : 'L'}${r2(cx + Math.cos(a) * rx)} ${r2(cy + Math.sin(a) * ry)}`
  }
  return d + 'Z'
}
const dot = blob

/** A thin filled quad from (x0, y0) to (x1, y1), widening from w0 to w1: a line with no stroke. */
function quad(x0, y0, x1, y1, w0, w1 = w0) {
  return `M${r2(x0 - w0 / 2)} ${r2(y0)}L${r2(x0 + w0 / 2)} ${r2(y0)}L${r2(x1 + w1 / 2)} ${r2(y1)}L${r2(x1 - w1 / 2)} ${r2(y1)}Z`
}

/** Split path data at its subpaths into pieces of at most `max` characters. */
function chunks(d, max = 15000) {
  const parts = d.split(/(?=M)/)
  const out = []
  let cur = ''
  for (const p of parts) {
    if (cur.length + p.length > max && cur !== '') {
      out.push(cur)
      cur = ''
    }
    cur += p
  }
  if (cur !== '') out.push(cur)
  return out
}

const G_EL_CAP = sc(EL_CAP)
const G_EL_CAP_SHADE = sc(poly([[-20, 262], [200, 252], [262, 845], [-20, 845]]))
const G_HALF_DOME = sc(HALF_DOME)
const G_HALF_DOME_FACE = sc(HALF_DOME_FACE)
const G_FAR = sc(FAR_RIDGE)
const G_MID = sc(MID_RIDGE)
const G_CLIFF = sc(RIGHT_CLIFF)
const G_SPIRE = sc(SPIRE)
const G_STREAKS = (() => {
  const r = rng(71)
  let d = ''
  for (let i = 0; i < 46; i++) {
    const x = 150 + r() * 290
    const y = 290 + r() * 80
    const len = 120 + r() * (760 - y - 120)
    const bend = (r() - 0.5) * 16
    d += quad(x * K, y * K, (x + bend * 0.4) * K, (y + len) * K, 0.32, 0.22)
  }
  return d
})()
const G_FOREST_FAR = chunks(sc(FOREST_FAR_PATH))
const G_FOREST_NEAR = chunks(sc(FOREST_NEAR_PATH))
const G_RIVER = sc(RIVER)
const G_RIVER_LINE = sc(RIVER_LINE)
const G_FALL = sc('M1390 446C1386 560 1380 664 1376 780')
const G_MEADOW = sc('M-20 842C200 830 420 848 640 838C860 828 1100 846 1320 836C1460 830 1560 838 1620 834L1620 1010L-20 1010Z')
const G_BAND = sc('M-20 808H1620V848H-20Z')
const G_BIRDS = sc('M300 300q7-7 14 0q7-7 14 0M340 318q6-6 12 0q6-6 12 0M270 326q5-5 10 0q5-5 10 0')
const G_CLOUD_A = blob(520 * K, 150 * K, 150 * K, 26 * K) + blob(600 * K, 136 * K, 90 * K, 30 * K)
const G_CLOUD_B = blob(1180 * K, 210 * K, 170 * K, 22 * K) + blob(1420 * K, 120 * K, 110 * K, 16 * K)
const G_STARS = (() => {
  const r = rng(101)
  let d = ''
  for (let i = 0; i < 150; i++) {
    const x = r() * 1600
    const y = r() * r() * 560
    const size = r() < 0.08 ? 1.9 : 0.6 + r() * 0.9
    const q = r2(Math.max(0.14, size * K * 1.5))
    d += `M${r2(x * K)} ${r2(y * K - q)}L${r2(x * K + q)} ${r2(y * K)}L${r2(x * K)} ${r2(y * K + q)}L${r2(x * K - q)} ${r2(y * K)}Z`
  }
  return d
})()
const G_LAMPS = [[428, 452], [452, 530], [397, 610]].map(([x, y]) => dot(x * K, y * K, 0.35)).join('')

const DIM_DAY = 0.5
const DIM_NIGHT = 0.1

/** The still scene at step `step`, as a vector ground for `$.theme.set`'s backdrop. */
export function groundVector(step) {
  const t = Math.max(0, Math.min(STEPS, step)) / STEPS
  const top = color(SKY_TOP, t)
  const mid = color(SKY_MID, t)
  const low = color(SKY_LOW, t)
  const lit = color(LIT, t)
  const shade = color(SHADE, t)
  const far = color(FAR, t)
  const fall = color(FALL, t)
  const domeLit = mix(lit, far, 0.35)
  const domeShade = mix(shade, far, 0.45)
  const paths = []
  // Dim the whole valley toward night blue, most at midday, so the app's light text reads over it.
  const dim = DIM_DAY * (1 - t) + DIM_NIGHT * t
  const add = (d, c) => paths.push({ d, color: mix(c, '#0b1020', dim) })

  // Sky in thin bands, top to the horizon.
  const BANDS = 20
  for (let i = 0; i < BANDS; i++) {
    const f = (i + 0.5) / BANDS
    const c = f < 0.5 ? mix(top, mid, f / 0.5) : mix(mid, low, Math.min(1, (f - 0.5) / 0.32))
    const y0 = r2((i / BANDS) * 140)
    const h = r2(140 / BANDS + 0.4)
    add(`M0 ${y0}H256V${r2(y0 + h)}H0Z`, c)
  }

  const starOp = num(STAR_OP, t)
  if (starOp > 0.01) add(G_STARS, over('#f4f1ff', starOp, top))
  const moonOp = num(MOON_OP, t)
  if (moonOp > 0.01) {
    const mx = num(MOON_X, t) * K
    const my = num(MOON_Y, t) * K
    add(dot(mx, my, 12), over('#dfe6ff', 0.06 * moonOp, top))
    add(dot(mx, my, 7), over('#dfe6ff', 0.15 * moonOp, top))
    add(dot(mx, my, 3.5), over('#eef0f6', moonOp, top))
    add(dot(mx - 1.1, my - 0.8, 0.8) + dot(mx + 1, my + 1.1, 0.65), over('#d3d7e2', moonOp, top))
  }
  const glowOp = num(GLOW_OP, t)
  const sx = num(SUN_X, t) * K
  const sy = num(SUN_Y, t) * K
  if (glowOp > 0.01) {
    add(dot(sx, sy, 40), over(low, 0.18 * glowOp, mid))
    add(dot(sx, sy, 22), over(low, 0.42 * glowOp, mid))
    add(dot(sx, sy, 10), over(color(SUN, t), 0.35 * glowOp, low))
  }
  const sunOp = num(SUN_OP, t)
  if (sunOp > 0.01) add(dot(sx, sy, 4.8), over(color(SUN, t), sunOp, low))

  const cloudOp = num(CLOUD_OP, t) * 0.75
  add(G_CLOUD_A, over(color(CLOUD, t), cloudOp, mix(top, mid, 0.4)))
  add(G_CLOUD_B, over(color(CLOUD, t), cloudOp, mix(top, mid, 0.5)))
  const birdOp = num(BIRD_OP, t)

  add(G_FAR, far)
  add(G_HALF_DOME, domeShade)
  add(G_HALF_DOME_FACE, mix(domeLit, lit, 0.3))
  add(G_MID, color(MID, t))
  add(G_SPIRE, mix(shade, far, 0.25))
  add(G_CLIFF, mix(lit, shade, 0.45))
  add(quad(1390 * K, 446 * K, 1376 * K, 780 * K, 1.1, 1.9), over(fall, 0.55, mix(lit, shade, 0.45)))
  add(quad(1390 * K, 446 * K, 1376 * K, 780 * K, 0.45, 0.7), fall)
  add(dot(1376 * K, 782 * K, 6, 2.4), over(fall, 0.45, color(FOREST_FAR, t)))
  add(G_EL_CAP, mix(lit, shade, 0.15))
  add(G_EL_CAP_SHADE, over(shade, 0.55, mix(lit, shade, 0.15)))
  add(G_STREAKS, over(shade, 0.5, mix(lit, shade, 0.15)))
  const lampOp = num(LAMP_OP, t)
  if (lampOp > 0.01) add(G_LAMPS, over('#ffd27a', lampOp, mix(lit, shade, 0.15)))
  for (const d of G_FOREST_FAR) add(d, color(FOREST_FAR, t))
  add(G_BAND, color(FOREST_FAR, t))
  add(G_MEADOW, color(MEADOW, t))
  add(G_RIVER, mix(mid, low, 0.5))
  for (const d of G_FOREST_NEAR) add(d, color(FOREST_NEAR, t))

  return { viewBox: [256, 160], paths }
}

/** A one-shape still ground, to check that a surface draws vector grounds at all. */
export function testVector() {
  return { viewBox: [256, 160], paths: [{ d: 'M0 0H256V160H0Z', color: '#f08a3c' }, { d: 'M0 160L80 60L144 120L192 80L256 160Z', color: '#2a2440' }] }
}
