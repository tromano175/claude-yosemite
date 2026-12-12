import { atom, read, update } from 'claude-code'
import type { EngineInterface, Register, ThemeSetArgs, ThemeSound, ThemeStyle } from 'claude-code'

import { makeColors } from './make-colors.js'
import { STEPS, groundVector, sceneSvg, stepOf, testSvg, testVector } from './scene.js'

// Granite, pine and sky: warm stone by day, moonlit stone by night.
const { theme, problems } = makeColors({
  label: 'Yosemite',
  roles: { accent: '#3f73ad', danger: '#b5452f', success: '#4b7a3a', warning: '#b5832a', pro: '#7a5c9c' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#e6e2da',
        'surface-1': '#efebe4',
        'surface-2': '#f6f3ee',
        'text-primary': '#1e2420',
        'text-secondary': '#3c453f',
        'text-muted': '#59615b',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#10141c',
        'surface-1': '#171c26',
        'surface-2': '#1d2330',
        'surface-3': '#232a37',
        'text-primary': '#ecebe6',
        'text-secondary': '#c7c8c3',
        'text-muted': '#a3a7a5',
      },
    },
  },
})

// ---------- sound: wind and river by day, crickets and an owl by night ----------

const RIVER = { wave: 'brown', drone: true, gain: 0.22, filter: { type: 'lowpass', hz: 420, to: 640 } } as const

const DAY: ThemeSound['ambience'] = {
  layers: [
    RIVER,
    { wave: 'pink', drone: true, gain: 0.14, filter: { type: 'bandpass', hz: 500, to: 1100 } },
    { wave: 'bell', notes: ['E6', 'G6', 'B6', 'D7'], scatter: 0.12, gain: 0.07, step: 0.09, glide: 2, attack: 0.01, release: 0.25, pan: 0.4 },
    { wave: 'sine', notes: ['A6', 'C7'], scatter: 0.06, gain: 0.05, step: 0.12, glide: -3, attack: 0.01, release: 0.2, pan: -0.5 },
  ],
}

const DUSK: ThemeSound['ambience'] = {
  layers: [
    RIVER,
    { wave: 'pink', drone: true, gain: 0.08, filter: { type: 'lowpass', hz: 700 } },
    { wave: 'triangle', notes: ['D6', 'A5', 'F5'], scatter: 0.05, gain: 0.06, step: 0.22, attack: 0.02, release: 0.6, pan: 0.3 },
    { wave: 'sine', notes: [4200], scatter: 0.4, gain: 0.03, attack: 0.01, release: 0.25, tremolo: { hz: 24, depth: 0.8 }, pan: -0.4 },
  ],
}

const NIGHT: ThemeSound['ambience'] = {
  layers: [
    { ...RIVER, gain: 0.18 },
    { wave: 'sine', notes: [4300], scatter: 1.2, gain: 0.04, attack: 0.01, release: 0.3, tremolo: { hz: 26, depth: 0.85 }, pan: -0.5 },
    { wave: 'sine', notes: [3900], scatter: 0.9, gain: 0.035, attack: 0.01, release: 0.25, tremolo: { hz: 22, depth: 0.85 }, pan: 0.5 },
    { wave: 'sine', notes: ['F4', 'F4', 0, 'D4'], scatter: 0.03, gain: 0.08, step: 0.45, attack: 0.05, release: 0.5, filter: { type: 'lowpass', hz: 900 } },
  ],
}

const CUES: ThemeSound['cues'] = {
  send: { layers: [{ wave: 'pink', gain: 0.12, attack: 0.02, release: 0.3, filter: { type: 'bandpass', hz: 900, to: 2400 } }] },
  tool: { layers: [{ wave: 'crackle', gain: 0.08, attack: 0.002, release: 0.06 }] },
  done: { layers: [{ wave: 'bell', notes: ['G5', 'D6'], step: 0.14, gain: 0.18, release: 1.2 }], reverb: 0.35 },
  ask: { layers: [{ wave: 'bell', notes: ['E5', 'B5'], step: 0.1, gain: 0.16, release: 0.9 }], reverb: 0.25 },
  error: { layers: [{ wave: 'triangle', notes: ['D4', 'A3'], step: 0.16, gain: 0.16, release: 0.5 }] },
  compact: { layers: [{ wave: 'bell', notes: ['C5', 'E5', 'G5', 'C6'], step: 0.16, gain: 0.18, release: 1.4 }], reverb: 0.4 },
}

function soundFor(step: number): ThemeSound {
  const ambience = step <= 13 ? DAY : step <= 19 ? DUSK : NIGHT
  return { ambience, cues: CUES }
}

// ---------- day to night ----------

const SCENE_PREFIX = 'yosemite-'
let shown: number | undefined
let soundRefused = false
// Sound stays off until /yosemite sound on: a look with sound has not painted on this app build.
let soundOn = false
// A time of day the person picked with /yosemite; undefined follows the context.
let pinned: number | undefined
// true: the moving scene (/yosemite animated); false: the still ground. This app build has drawn
// still grounds but no scene yet, so the still ground is the default.
let animated = false
// The granite-and-pine colors; /yosemite colors off falls back to the app's own.
let colorsOn = true
let tour: { cancel: () => void } | undefined

const NAMED: Record<string, number> = { day: 0, midday: 0, noon: 0, golden: 10, sunset: 15, alpenglow: 17, dusk: 20, night: 24 }

/** The step a /yosemite argument names, or undefined when it names none. */
function parseStep(arg: string): number | undefined {
  const named = NAMED[arg]
  if (named !== undefined) {
    return named
  }
  const n = Number(arg)
  return arg !== '' && Number.isInteger(n) && n >= 0 && n <= STEPS ? n : undefined
}

async function follow($: EngineInterface): Promise<void> {
  await show($, pinned ?? stepOf(await fullness($)))
}

/** How full the context is, from 0 (fresh) to 1 (at the auto-compact point). */
async function fullness($: EngineInterface): Promise<number> {
  const usage = await $.session.usage({ breakdown: 'summary' })
  const tokens = usage.context.tokens ?? 0
  const limit = usage.context.breakdown?.autoCompactThreshold ?? usage.context.window
  return limit > 0 ? tokens / limit : 0
}

// What happened last, for /yosemite status.
const diag = { set: 'not set yet', soundError: '', renders: 0, lastRender: '', lastSvgChars: 0 }

// ---------- text size: the Text size dropdown above the prompt, /textsize to show or hide it ----------

const SIZES = [
  { value: '13', label: 'Small' },
  { value: '15', label: 'Normal' },
  { value: '17', label: 'Large' },
  { value: '19', label: 'Larger' },
  { value: '22', label: 'Extra large' },
  { value: '26', label: 'Huge' },
] as const
const NORMAL = 15
const DEFAULT_SIZE = 17
let textSize: number = DEFAULT_SIZE

const textSizeAtom = atom({ plugin: 'yosemite', key: 'textSize' } as const, DEFAULT_SIZE)
const isTextSizeHidden = atom({ plugin: 'yosemite', key: 'isTextSizeHidden' } as const, false)

/** The conversation's type at the chosen size; undefined at Normal, the app's own sizes. */
function styleFor(px: number): ThemeStyle | undefined {
  if (px === NORMAL) {
    return undefined
  }
  const heading = Math.min(28, px + 3)
  const type = { fontSize: px, lineHeight: Math.min(48, Math.round(px * 1.55)) }
  return {
    Text: type,
    Heading: { fontSize: heading, lineHeight: Math.min(48, Math.round(heading * 1.4)) },
    // Claude's replies sit straight on the valley, where the app can't vouch for the contrast
    // and drops the rule, size and all. A solid dark card under them lets the size draw.
    AssistantMessage: { ...type, color: 'text-primary', backgroundColor: 'surface-1', radius: 12, paddingX: 14, paddingY: 10 },
  }
}
let styleRefused = false

async function show($: EngineInterface, step: number): Promise<void> {
  if (step === shown) {
    return
  }
  shown = step
  // The app stays in dark mode, sidebars included; the cards keep the chat readable by day.
  const base: ThemeSetArgs = {
    ...(colorsOn ? { colors: theme } : {}),
    overrideColorScheme: 'dark',
    backdrop: animated
      ? { scene: `${SCENE_PREFIX}${step}`, glass: { blur: 16, opacity: 0.55 } }
      : { vector: groundVector(step) },
  }
  const style = styleFor(textSize)
  const look: ThemeSetArgs = styleRefused || style === undefined ? base : { ...base, style }
  const what = `${animated ? 'animated' : 'still'}, step ${step}`

  try {
    if (soundOn && !soundRefused) {
      try {
        const set = await $.theme.set({ ...look, sound: soundFor(step) })
        diag.set = set.isDrawn ? `drawn (${what})` : `not drawn: ${set.reason}`
        return
      } catch (error) {
        soundRefused = true
        diag.soundError = String(error)
      }
    }
    try {
      const set = await $.theme.set(look)
      diag.set = set.isDrawn ? `drawn without sound (${what})` : `not drawn: ${set.reason}`
    } catch (error) {
      if (styleRefused) throw error
      // A build that refuses the message cards: draw the look without them.
      styleRefused = true
      $.ui.log(`yosemite: larger type refused: ${String(error)}`)
      const set = await $.theme.set(base)
      diag.set = set.isDrawn ? `drawn without larger type (${what})` : `not drawn: ${set.reason}`
    }
  } catch (error) {
    diag.set = `theme refused: ${String(error)}`
    shown = undefined
  }
}

function report(): string {
  return [
    `theme: ${diag.set}${colorsOn ? ', with Yosemite colors' : ''}`,
    !soundOn ? 'sound: off (/yosemite sound on)' : diag.soundError === '' ? 'sound: accepted' : `sound refused: ${diag.soundError}`,
    `backdrop drawn ${diag.renders} time(s)${diag.renders > 0 ? `, last on ${diag.lastRender}, ${diag.lastSvgChars} characters` : ''}`,
  ].join('\n')
}

const TEST_SVG = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 1600 1000" preserveAspectRatio="xMidYMid slice" width="100%" height="100%"><rect width="1600" height="1000" fill="#f08a3c"/><path d="M0 1000L500 380L900 760L1200 520L1600 1000Z" fill="#2a2440"/></svg>'

const TESTS = [
  'an orange sky with one dark mountain',
  'the same with a pale sun that slowly fades in and out (animation)',
  'a blue-to-orange sky with the dark mountain (gradient)',
  'the full night scene in flat colors, with no gradients or animation',
  'the full night scene with gradients but no animation',
]

const scenes = new Map<number, string>()

function svgFor(step: number): string {
  let svg = scenes.get(step)
  if (svg === undefined) {
    svg = sceneSvg(step)
    scenes.set(step, svg)
  }
  return svg
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) {
      $.ui.toast(unpainted)
    }
    shown = undefined
    const saved = Number((await $.store.get('textSize')) ?? DEFAULT_SIZE)
    textSize = SIZES.some(s => Number(s.value) === saved) ? saved : DEFAULT_SIZE
    await update($, textSizeAtom, () => textSize)
    const hidden = (await $.store.get('isTextSizeHidden')) === true
    await update($, isTextSizeHidden, () => hidden)
    await $.command.register({ name: 'textsize', description: 'Show or hide the Text size dropdown' })
    await $.command.register({
      name: 'yosemite',
      description: 'Set the Yosemite time of day: day, golden, sunset, alpenglow, dusk, night, 0-24, tour, or auto',
      argumentHint: 'night | day | tour | auto | still | animated | colors on/off | sound on/off | status',
    })
    await follow($)
    return next(e)
  })

  on('session.measure', { changed: 'context' }, async ($, e, next) => {
    await follow($)
    return next(e)
  })

  on('command.run', { command: 'yosemite' }, async ($, e) => {
    const words = e.args.trim().toLowerCase().split(/\s+/).map(w => w.replace(/[:.,]+$/, ''))
    const arg = words[0] ?? ''
    tour?.cancel()
    tour = undefined

    if (arg === 'test-ground' || arg === 'test-scene') {
      pinned = 0
      shown = undefined
      const look: ThemeSetArgs = arg === 'test-ground'
        ? { backdrop: { gradient: { stops: ['#ff6a00', '#0066ff'] } } }
        : { backdrop: { scene: 'yosemite-test' } }
      try {
        const set = await $.theme.set(look)
        diag.set = set.isDrawn ? `drawn (${arg})` : `not drawn: ${set.reason}`
      } catch (error) {
        diag.set = `theme refused: ${String(error)}`
      }
      return { text: `${arg}: ${arg === 'test-ground' ? 'an orange-to-blue background, no picture' : 'a simple orange sky with one dark mountain'} should show now. Type /yosemite night to go back.\n${report()}` }
    }

    if (arg === 'test' && words[1] === 'v') {
      pinned = 0
      shown = undefined
      try {
        const set = await $.theme.set({ backdrop: { vector: testVector() } })
        diag.set = set.isDrawn ? 'drawn (test v)' : `not drawn: ${set.reason}`
      } catch (error) {
        diag.set = `theme refused: ${String(error)}`
      }
      return { text: `Test v set: an orange sky with one dark mountain, as a still shape background.\n${report()}` }
    }

    if (arg === 'test') {
      const n = Number(words[1])
      if (!Number.isInteger(n) || n < 1 || n > 5) {
        return { text: 'Try /yosemite test 1, 2, 3, 4 or 5.' }
      }
      pinned = 0
      shown = undefined
      try {
        const set = await $.theme.set({ backdrop: { scene: `yosemite-t${n}` } })
        diag.set = set.isDrawn ? `drawn (test ${n})` : `not drawn: ${set.reason}`
      } catch (error) {
        diag.set = `theme refused: ${String(error)}`
      }
      return { text: `Test ${n} of 5 set: ${TESTS[n - 1]}. Then try /yosemite test ${n === 5 ? 1 : n + 1}.` }
    }

    if (arg === 'still' || arg === 'animated') {
      animated = arg === 'animated'
      shown = undefined
      await follow($)
      return { text: `Yosemite is now ${animated ? 'animated' : 'still'}. Type /yosemite ${animated ? 'still' : 'animated'} to switch back.\n${report()}` }
    }

    if (arg === 'colors') {
      colorsOn = words[1] !== 'off'
      shown = undefined
      await follow($)
      return { text: `Granite-and-pine colors ${colorsOn ? 'on' : "off: the app's own colors"}.\n${report()}` }
    }

    if (arg === 'sound') {
      soundOn = words[1] !== 'off'
      soundRefused = false
      shown = undefined
      await follow($)
      return { text: `Sound ${soundOn ? 'on: click the speaker in the title bar to hear it' : 'off'}.\n${report()}` }
    }

    if (arg === 'status') {
      return { text: report() }
    }

    if (arg === 'auto' || arg === '') {
      pinned = undefined
      await follow($)
      return { text: 'Yosemite now follows the context again: midday when fresh, night at auto-compact.' }
    }

    if (arg === 'tour') {
      // One step every 1.5 seconds from midday to night, then back to following the context.
      const walk = (step: number): void => {
        pinned = step
        void show($, step)
        if (step < STEPS) {
          tour = $.clock.after(1500, () => walk(step + 1))
        } else {
          tour = $.clock.after(4000, () => {
            pinned = undefined
            tour = undefined
            void follow($)
          })
        }
      }
      walk(0)
      return { text: 'Touring Yosemite from midday to night (about 40 seconds), then back to following the context.' }
    }

    const step = parseStep(arg)
    if (step === undefined) {
      return { text: 'Try /yosemite night, day, golden, sunset, alpenglow, dusk, a number 0-24, tour, or auto.' }
    }
    pinned = step
    await show($, step)
    return { text: `Yosemite set to step ${step} of ${STEPS}. Type /yosemite auto to follow the context again.\n${report()}` }
  })

  on('command.run', { command: 'textsize' }, async ($, e) => {
    const hidden = !(await read($, isTextSizeHidden))
    await update($, isTextSizeHidden, () => hidden)
    await $.store.set('isTextSizeHidden', hidden)
    return { text: hidden ? 'Text size dropdown hidden. Type /textsize to show it again.' : 'Text size dropdown shown.' }
  })

  on('ui.render', { component: 'AbovePrompt' }, async ($, e, next) => {
    if (e.props.hasSurvey || (await read($, isTextSizeHidden))) {
      return next(e)
    }
    const current = await read($, textSizeAtom)
    const { Box, Select, Button } = $.ui.resolve(e)
    return (
      <Box>
        <Select
          key="text-size"
          label="Text size: "
          options={SIZES}
          value={String(current)}
          onSelect={async value => {
            textSize = Number(value)
            await update($, textSizeAtom, () => textSize)
            await $.store.set('textSize', textSize)
            styleRefused = false
            shown = undefined
            await follow($)
            if (diag.set.startsWith('not drawn') || diag.set.startsWith('theme refused')) {
              $.ui.toast(`Text size: ${diag.set}`)
            }
          }}
        />
        <Button
          key="hide-text-size"
          label="Hide"
          onPress={async () => {
            await update($, isTextSizeHidden, () => true)
            await $.store.set('isTextSizeHidden', true)
            $.ui.toast('Type /textsize to bring the Text size dropdown back')
          }}
        />
      </Box>
    )
  })

  on('ui.render', { component: 'Backdrop' }, ($, e, next) => {
    if ((e.surface !== 'desktop' && e.surface !== 'mobile') || e.props.plugin !== 'yosemite' || !e.props.scene.startsWith(SCENE_PREFIX)) {
      return next(e)
    }
    const step = Number(e.props.scene.slice(SCENE_PREFIX.length))
    const test = /^yosemite-t([1-5])$/.exec(e.props.scene)
    const source = test ? testSvg(Number(test[1])) : e.props.scene === 'yosemite-test' ? TEST_SVG : svgFor(Number.isFinite(step) ? step : 0)
    diag.renders++
    diag.lastRender = `${e.surface} (${e.props.scene})`
    diag.lastSvgChars = source.length
    const { Svg } = $.ui.resolve(e)
    return (
      <Svg
        source={source}
        alt="Yosemite Valley with El Capitan, Half Dome and a waterfall, moving from day toward night"
        isInteractive
      />
    )
  })
}
