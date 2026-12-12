/** Number of steps between day and night. */
export declare const STEPS: number
/** The scene's SVG at step `step` of STEPS (0 is midday, STEPS is deep night). */
export declare function sceneSvg(step: number, options?: { noStyle?: boolean; flat?: boolean }): string
/** How far along day-to-night a fill of `fraction` (0 to 1) is, as a whole step. */
export declare function stepOf(fraction: number): number
/** Test pictures 1-5, each adding one feature of the full scene. */
export declare function testSvg(n: number): string
/** One shape of a still ground. */
export type GroundPath = { d: string; color: `#${string}` | `rgb${string}`; strokeWidth?: number }
/** The still scene at step `step`, as a vector ground for `$.theme.set`'s backdrop. */
export declare function groundVector(step: number): { viewBox: [number, number]; paths: GroundPath[] }
/** A one-shape still ground, to check that a surface draws vector grounds at all. */
export declare function testVector(): { viewBox: [number, number]; paths: GroundPath[] }
