import { expect, mock, test } from 'claude-code/testing'

import { groundVector } from '../hooks/scene.js'

// The first sky band of the still ground tells midday from night.
const DAY_SKY = groundVector(0).paths[0]?.color
const NIGHT_SKY = groundVector(24).paths[0]?.color

// What a theme.set showed: the scene's name, or the still ground's first sky band.
function modeOf(e: unknown): string | undefined {
  return (e as { overrideColorScheme?: string }).overrideColorScheme
}

function skyOf(e: unknown): string {
  const b = (e as { backdrop?: { scene?: string; vector?: { paths: { color: string }[] } } }).backdrop
  return b?.scene ?? b?.vector?.paths[0]?.color ?? 'none'
}

function usageAt(tokens: number) {
  return {
    value: {
      startedAt: 0,
      rateLimits: [],
      context: {
        tokens,
        window: 1_000_000,
        percent: Math.round(tokens / 10_000),
        breakdown: { autoCompactThreshold: 400_000, isAutoCompactEnabled: true },
      },
    },
  }
}

test('a fresh session is midday, and a full one is night', async ($, on) => {
  mock.store(on)
  const scenes: string[] = []
  let tokens = 0
  on('session.usage', () => usageAt(tokens) as never)
  on('theme.set', (_, e) => {
    scenes.push(skyOf(e))
    return { value: { isDrawn: true, requestId: 'backdrop' } } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('session.measure', (_, e) => ({ changed: e.changed }))
  on('command.register', () => ({ value: { command: 'yosemite' } }) as never)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(scenes.at(-1)).toBe(DAY_SKY)
  await $.command.run({ command: 'yosemite', args: 'animated' } as never)
  expect(scenes.at(-1)).toBe('yosemite-0')

  tokens = 400_000
  await $.session.measure({ context: { tokens, window: 1_000_000, percent: 40 }, rateLimits: [], changed: ['context'] })
  expect(scenes.at(-1)).toBe('yosemite-24')

  for (const scene of ['yosemite-0', 'yosemite-12', 'yosemite-24']) {
    const ui = await $.ui.mount({
      plugin: 'yosemite',
      surface: 'desktop',
      component: 'Backdrop',
      requestId: 'backdrop',
      props: { scene, plugin: 'yosemite', glass: { blur: 16, opacity: 0.6 } },
    } as never)
    const svg = await ui.find({ type: 'Svg' })
    expect(svg).toBeDefined()
    await ui.unmount()
  }
})

test('the app stays dark, with larger type, from day to night', async ($, on) => {
  mock.store(on)
  const modes: (string | undefined)[] = []
  const texts: (string | undefined)[] = []
  on('session.usage', () => usageAt(0) as never)
  on('theme.set', (_, e) => {
    modes.push(modeOf(e))
    texts.push(String((e as { style?: { Text?: { fontSize?: number } } }).style?.Text?.fontSize))
    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'yosemite' } }) as never)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(modes.at(-1)).toBe('dark')
  await $.command.run({ command: 'yosemite', args: 'sunset' } as never)
  expect(modes.at(-1)).toBe('dark')
  await $.command.run({ command: 'yosemite', args: 'alpenglow' } as never)
  expect(modes.at(-1)).toBe('dark')
  await $.command.run({ command: 'yosemite', args: 'night' } as never)
  expect(modes.at(-1)).toBe('dark')
  expect(texts).toEqual(['17', '17', '17', '17'])
})

test('/yosemite night pins the night scene until /yosemite auto', async ($, on) => {
  mock.store(on)
  const scenes: string[] = []
  on('session.usage', () => usageAt(0) as never)
  on('theme.set', (_, e) => {
    scenes.push(skyOf(e))
    return { value: { isDrawn: true, requestId: 'backdrop' } } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'yosemite' } }) as never)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  await $.command.run({ command: 'yosemite', args: 'animated' } as never)
  await $.command.run({ command: 'yosemite', args: 'night' } as never)
  expect(scenes.at(-1)).toBe('yosemite-24')
  await $.command.run({ command: 'yosemite', args: 'auto' } as never)
  expect(scenes.at(-1)).toBe('yosemite-0')
  await $.command.run({ command: 'yosemite', args: 'still' } as never)
  expect(scenes.at(-1)).toBe(DAY_SKY)
  await $.command.run({ command: 'yosemite', args: 'night' } as never)
  expect(scenes.at(-1)).toBe(NIGHT_SKY)
})

test('the Text size dropdown redraws the valley at the picked size, and Normal drops the style', async ($, on) => {
  mock.store(on)
  const sizes: (number | undefined)[] = []
  let backdrops = 0
  on('session.usage', () => usageAt(0) as never)
  on('theme.set', (_, e) => {
    const set = e as { style?: { Text?: { fontSize?: number } }; backdrop?: unknown }
    sizes.push(set.style?.Text?.fontSize)
    if (set.backdrop !== undefined) backdrops++
    return { value: { isDrawn: true, requestId: 'theme' } } as never
  })
  on('session.start', (_, e) => ({ cwd: e.cwd }))
  on('command.register', () => ({ value: { command: 'x' } }) as never)

  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(sizes.at(-1)).toBe(17)

  const ui = await $.ui.mount({ plugin: 'yosemite', surface: 'desktop', component: 'AbovePrompt', props: { hasSurvey: false, isCollapsed: false, isWorking: false, maxRows: 10 } } as never)
  await ui.select({ key: 'text-size', value: '26' })
  expect(sizes.at(-1)).toBe(26)
  await ui.select({ key: 'text-size', value: '15' })
  expect(sizes.at(-1)).toBe(undefined)
  expect(backdrops).toBe(sizes.length)
  await ui.select({ key: 'text-size', value: '22' })
  await ui.unmount()

  // The pick is kept: a new session starts at Extra large.
  await $.session.start({ cwd: '/', surface: 'desktop', isInteractive: true })
  expect(sizes.at(-1)).toBe(22)
})
