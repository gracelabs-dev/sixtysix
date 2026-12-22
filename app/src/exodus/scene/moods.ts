import { Color, Vector3 } from 'three'
import type { Biome } from '../sim'

/**
 * The light of each place: its sky, sun, haze and shade. The scene glides
 * from one to the next as the runner crosses over (`blend`, no new objects),
 * and the second time round each place has another hour of the day (`LATE`).
 * Only colours, strengths and directions change: lights are never added or
 * switched off mid-run, which would make three compile its shaders again.
 */
export interface Mood {
  top: Color
  mid: Color
  horizon: Color
  /** The sun's (or moon's) disc and the glow round it, also in the haze. */
  sun: Color
  /** Where it stands in the sky, as seen by the camera (−z is ahead). */
  sunAt: Vector3
  /** The light that falls on things, its strength, and the shadow-side light from sky and ground. */
  light: Color
  power: number
  sky: Color
  ground: Color
  ambient: number
  fog: Color
  /** Haze starts and ends this far off. */
  near: number
  far: number
  /** The light along the runner's edge. */
  rim: Color
  /** Tint of what stands on the horizon. */
  distant: Color
  stars: number
  clouds: number
  cloud: Color
  /** Lightning (Sinai). */
  storm: number
  /** Drifting shadows of clouds on the ground. */
  shade: number
}

type Spec = [top: string, mid: string, horizon: string, sun: string, sunAt: [number, number, number], light: string, power: number, sky: string, ground: string, ambient: number, fog: string, near: number, far: number, rim: string, distant: string, stars: number, clouds: number, cloud: string, storm: number, shade: number]

const mood = (s: Spec): Mood => ({
  top: new Color(s[0]),
  mid: new Color(s[1]),
  horizon: new Color(s[2]),
  sun: new Color(s[3]),
  sunAt: new Vector3(...s[4]).normalize(),
  light: new Color(s[5]),
  power: s[6],
  sky: new Color(s[7]),
  ground: new Color(s[8]),
  ambient: s[9],
  fog: new Color(s[10]),
  near: s[11],
  far: s[12],
  rim: new Color(s[13]),
  distant: new Color(s[14]),
  stars: s[15],
  clouds: s[16],
  cloud: new Color(s[17]),
  storm: s[18],
  shade: s[19],
})

/** The first time through. */
const FIRST: Record<Biome, Mood> = {
  // Early morning over the brick yards: they left in haste.
  egypt: mood(['#2f74cf', '#8cc4ec', '#ffd9a0', '#fff0bf', [0.34, 0.17, -1], '#ffe6bd', 2.7, '#bcd8ff', '#c98a5a', 1.05, '#f7d3a0', 45, 215, '#ffe2a8', '#ffffff', 0, 0.45, '#fff4e4', 0, 0.12]),
  // Bright forenoon on the river.
  nile: mood(['#1f78c8', '#7fd0e8', '#e6f3cf', '#fffbe0', [-0.4, 0.3, -1], '#fff4d6', 2.7, '#c2e8ff', '#8aa65c', 1.15, '#cfeadb', 50, 220, '#eaffd8', '#e2f4e6', 0, 0.55, '#ffffff', 0, 0.2]),
  // Between the walls of water: cool, the light falling in from above.
  sea: mood(['#1c6fc0', '#6cc4e4', '#d9f6ee', '#ffffff', [0.05, 0.42, -1], '#f4ffff', 2.5, '#a4e8f4', '#5a9aa6', 1.25, '#8fd0d8', 40, 200, '#c8ffff', '#bfe9ee', 0, 0.3, '#ffffff', 0, 0]),
  // Noon, everything green and turquoise.
  elim: mood(['#0f7fd6', '#58c6ee', '#dff7e4', '#ffffe8', [0.5, 0.42, -1], '#fff6d8', 2.95, '#bfeaff', '#7ea85a', 1.2, '#cdeed8', 60, 230, '#f4ffd0', '#e6f7ea', 0, 0.35, '#ffffff', 0, 0.1]),
  // Thunder and thick cloud on the mountain.
  sinai: mood(['#231d3c', '#4a3a5e', '#b0604a', '#ff9a50', [0.02, 0.1, -1], '#ffc29a', 1.9, '#8a7cb8', '#7a4438', 1.15, '#6d4a58', 35, 190, '#ff9c5a', '#a58aa0', 0, 1, '#372c48', 1, 0.3]),
  // Moon and stars; the pillar of fire ahead.
  night: mood(['#060b26', '#13245a', '#3d4f8f', '#dfe8ff', [-0.46, 0.4, -1], '#a9c2ff', 1.55, '#5f7fd6', '#4a3a5a', 1.05, '#26346c', 40, 190, '#ffb765', '#6478b8', 1, 0.2, '#31427c', 0, 0]),
  // Dawn in the red desert.
  wilderness: mood(['#3f63b8', '#d39ab4', '#ffbf86', '#ffe6b0', [-0.3, 0.09, -1], '#ffd2a0', 2.65, '#c4c2f0', '#c06a48', 1.05, '#f4b48c', 45, 215, '#ffd0a0', '#ffd9c8', 0.08, 0.5, '#ffd8cc', 0, 0.12]),
  jordan: mood(['#2a7fcb', '#8fd0e6', '#f2f0c4', '#fffbe0', [0.45, 0.25, -1], '#fff3d0', 2.6, '#c0e6f6', '#7d8a55', 1.15, '#d3e4c4', 48, 215, '#f2ffd8', '#edf2d8', 0, 0.6, '#ffffff', 0, 0.2]),
  // Late gold on the walls.
  jericho: mood(['#4a5fae', '#e3a68c', '#ffc774', '#ffe9a8', [-0.42, 0.12, -1], '#ffcf8c', 2.85, '#c9bdec', '#b87444', 1, '#f5c083', 45, 215, '#ffdf9a', '#ffe0b8', 0, 0.55, '#ffd3b4', 0, 0.1]),
  // A clear, generous day.
  canaan: mood(['#1874d2', '#74c6f2', '#e4f6d8', '#ffffe6', [0.38, 0.32, -1], '#fff3cc', 2.9, '#c4eaff', '#86a84a', 1.2, '#d4eecb', 60, 235, '#fbffd0', '#eefae4', 0, 0.7, '#ffffff', 0, 0.22]),
}

/** The second, fourth … time round: another hour of the day (what is left out keeps its light). */
const LATE: Partial<Record<Biome, Mood>> = {
  // Sunset between the palms.
  elim: mood(['#3a3f92', '#d8789c', '#ffb070', '#ffe2a0', [0.3, 0.1, -1], '#ffbe88', 2.5, '#b8a4e8', '#8a6a58', 1.05, '#f0a488', 45, 215, '#ffd08c', '#ffc6b0', 0.15, 0.6, '#ff9f8c', 0, 0.05]),
  // The storm by night, the mountain burning.
  sinai: mood(['#0c0a1e', '#2a1c3c', '#8a3426', '#ff7a30', [0.02, 0.1, -1], '#ff9a68', 1.75, '#6a5a9c', '#6a3024', 1.1, '#3e2434', 32, 180, '#ff8844', '#8a5a62', 0.2, 1, '#1c1428', 1, 0.2]),
  // The last hour of the night.
  night: mood(['#0f1c4a', '#4a4a92', '#e08a7c', '#ffd9c0', [0.4, 0.07, -1], '#c0b4f0', 1.75, '#7a86d8', '#5a4460', 1.05, '#6a5a94', 40, 200, '#ffc08a', '#9a88b8', 0.7, 0.35, '#8a6a98', 0, 0]),
  // Hard white noon.
  wilderness: mood(['#1c6cc4', '#86c2ea', '#fbe6bc', '#fffdf0', [0.55, 0.45, -1], '#fff2d8', 3, '#cfe4ff', '#c88058', 1.1, '#f3d6a8', 55, 225, '#fff0c8', '#fff2e0', 0, 0.2, '#ffffff', 0, 0.16]),
  // Mist on the river at dawn.
  jordan: mood(['#5a7ab8', '#e0b8c0', '#ffe0b8', '#fff2d0', [-0.35, 0.1, -1], '#ffe0c0', 2.3, '#ccd2f2', '#8a8a6a', 1.2, '#eccfc0', 25, 180, '#ffe8cc', '#f6dcd2', 0, 0.5, '#ffe4dc', 0, 0]),
  // Jericho under the moon, torches on the wall.
  jericho: mood(['#0a1130', '#1f2c62', '#5a5490', '#e6ecff', [0.4, 0.34, -1], '#b0c0ff', 1.6, '#6a80d0', '#5a4048', 1.05, '#343a6c', 40, 195, '#ffbe70', '#7c84b8', 0.9, 0.25, '#3c4478', 0, 0]),
  // Harvest evening.
  canaan: mood(['#3c5cb0', '#f0a890', '#ffd488', '#fff0b0', [-0.36, 0.13, -1], '#ffd694', 2.85, '#ccc0ee', '#a08648', 1.05, '#f6cf98', 50, 225, '#ffe8a0', '#fce2bc', 0, 0.6, '#ffc8a8', 0, 0.08]),
}

export const moodOf = (b: Biome, lap: number): Mood => (lap % 2 === 1 && LATE[b]) || FIRST[b]

/** A mood of its own to blend into. */
export function newMood(b: Biome): Mood {
  const m = FIRST[b]
  return Object.fromEntries(Object.entries(m).map(([k, v]) => [k, typeof v === 'number' ? v : v.clone()])) as unknown as Mood
}

const COLORS = ['top', 'mid', 'horizon', 'sun', 'light', 'sky', 'ground', 'fog', 'rim', 'distant', 'cloud'] as const
const NUMBERS = ['power', 'ambient', 'near', 'far', 'stars', 'clouds', 'storm', 'shade'] as const

/** `now` moves towards `to` by `k` (0 … 1). */
export function blend(now: Mood, to: Mood, k: number) {
  for (let i = 0; i < COLORS.length; i++) now[COLORS[i]].lerp(to[COLORS[i]], k)
  for (let i = 0; i < NUMBERS.length; i++) now[NUMBERS[i]] += (to[NUMBERS[i]] - now[NUMBERS[i]]) * k
  now.sunAt.lerp(to.sunAt, k).normalize()
}
