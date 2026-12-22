import { type BufferGeometry, Matrix4, Quaternion, Vector3 } from 'three'
import { DECOR, type Decor, type DecorId } from '@sixtysix/shared'
import { Geo } from './geo'
import { blob, FOOTPRINT, PROP, type Spot } from './models'
import { C } from './palette'
import { pathGap, R, SPOT_3D, YARD_NODES, YARD_PALMS, YARD_PROPS } from './plotSpace'
import { drawPalm, leafy, loft } from './shapes'
import { rng } from './space'

/** What a family can buy for its yard (shared/src/homeFun.ts DECOR), the round's baskets and a visitor's thirsty plants. */

const DRAW: Record<DecorId, (g: Geo) => void> = {
  pots: PROP.pots,
  flowers: PROP.flowers,
  border: PROP.border,
  jars: PROP.jars,
  bench: PROP.bench,
  dovecote: PROP.dovecote,
  shade: PROP.shade,
  palm: (g) => drawPalm(g, rng(41), 5.6),
  olive: PROP.tree,
  /** An oil lamp on a stone stand. */
  lamp(g) {
    g.cyl(0, 0, 0, 0.42, 0.52, 0.22, C.limeDark, 8)
    loft(g, [[0, 0.2, 0, 0.2, 0.2], [0, 0.9, 0, 0.13, 0.13], [0, 1.5, 0, 0.16, 0.16], [0, 1.7, 0, 0.34, 0.34]], C.lime, { sides: 8 })
    loft(g, [[0, 1.7, 0, 0.16, 0.2], [0.04, 1.82, 0, 0.3, 0.24], [0.1, 1.94, 0, 0.16, 0.14]], '#b9693f', { sides: 8 })
    g.cone(0.3, 1.9, 0, 0.1, 0.32, '#ffb03a', 5, { jitter: 0 })
  },
  /** A vine trained over a wooden arch. */
  arch(g) {
    for (const x of [-1.3, 1.3]) for (const z of [-0.4, 0.4]) g.box(x, 0, z, 0.14, 2.5, 0.14, C.wood)
    for (const z of [-0.4, 0.4]) g.box(0, 2.5, z, 3, 0.14, 0.14, C.woodDark)
    for (let i = 0; i < 6; i++) g.box(-1.25 + i * 0.5, 2.62, 0, 0.08, 0.08, 1.1, C.wood)
    for (let i = 0; i < 6; i++) leafy(g, -1.3 + i * 0.52, 2.78, i % 2 ? 0.15 : -0.15, 0.46, 0.24, 0.52, i % 2 ? '#7fa644' : '#6b9138', 1, 0)
    for (const x of [-1.32, 1.32]) for (let i = 0; i < 3; i++) leafy(g, x, 0.5 + i * 0.75, 0, 0.26, 0.42, 0.48, i % 2 ? '#7fa644' : '#5f8a34', 1, 0)
    for (let i = 0; i < 5; i++) blob(g, -1 + i * 0.5, 2.32, i % 2 ? 0.3 : -0.2, 0.13, 0.22, 0.13, '#7a3a8c', i)
  },
  /** Twelve stones, one for each tribe (Joshua 4). */
  stones(g) {
    const r = rng(43)
    const rows: [number, number, number][] = [[6, 0.95, 0], [4, 0.6, 0.55], [2, 0.3, 1.1]]
    for (const [n, rad, y] of rows)
      for (let i = 0; i < n; i++) {
        const a = (i / n) * Math.PI * 2 + y
        blob(g, Math.cos(a) * rad, y + 0.34, Math.sin(a) * rad, 0.5 + r() * 0.08, 0.36, 0.44, [C.lime, C.limeDark, C.limeLight][i % 3], a)
      }
  },
  /** A stone sundial (King Hezekiah's shadow went back). */
  sundial(g) {
    for (let i = 0; i < 3; i++) g.cyl(0, i * 0.2, 0, 1.35 - i * 0.28, 1.4 - i * 0.28, 0.2, i % 2 ? C.lime : C.limeDark, 14)
    g.cyl(0, 0.6, 0, 0.62, 0.42, 0.7, C.limeLight, 12)
    g.cyl(0, 1.3, 0, 0.86, 0.86, 0.12, C.lime, 16)
    for (let i = 0; i < 7; i++) g.box(Math.cos(i * 0.52) * 0.66, 1.42, Math.sin(i * 0.52) * 0.66, 0.2, 0.03, 0.06, C.dark, { ry: -i * 0.52, jitter: 0 })
    g.prism(0, 1.42, -0.1, 0.9, 0.6, 0.07, C.bronze, { ry: Math.PI / 2 })
  },
  /** A round fountain: two bowls, water spilling over. */
  fountain(g) {
    g.cyl(0, 0, 0, 1.95, 2.05, 0.55, C.lime, 16)
    g.cyl(0, 0.5, 0, 2.08, 2.0, 0.12, C.limeLight, 16)
    g.cyl(0, 0.6, 0, 1.72, 1.72, 0.05, '#57b4bd', 16, { jitter: 0.02 })
    loft(g, [[0, 0.6, 0, 0.42, 0.42], [0, 1.1, 0, 0.2, 0.2], [0, 1.6, 0, 0.26, 0.26], [0, 1.72, 0, 0.95, 0.95], [0, 1.92, 0, 1.02, 1.02]], C.limeLight, { sides: 12 })
    g.cyl(0, 1.9, 0, 0.9, 0.9, 0.05, '#6cc4cb', 12, { jitter: 0.02 })
    loft(g, [[0, 1.92, 0, 0.14, 0.14], [0, 2.4, 0, 0.12, 0.12], [0, 2.55, 0, 0.3, 0.3]], C.lime, { sides: 8 })
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2
      g.box(Math.cos(a) * 1.04, 0.62, Math.sin(a) * 1.04, 0.05, 1.28, 0.12, '#c4eef0', { ry: -a, jitter: 0 })
    }
    blob(g, 0, 2.7, 0, 0.2, 0.22, 0.2, '#d8f6f6')
  },
}

const up = new Vector3(0, 1, 0)
const at = (x: number, z: number, turn: number) => new Matrix4().compose(new Vector3(x, 0, z), new Quaternion().setFromAxisAngle(up, (turn * Math.PI) / 4), new Vector3(1, 1, 1))

/** Everything the family has put in the yard, as one geometry. */
export function decorGeometry(list: Pick<Decor, 'kind' | 'x' | 'z' | 'turn'>[], bloom = false): BufferGeometry {
  const g = new Geo(rng(101))
  for (const d of list) {
    g.frame = at(d.x, d.z, d.turn)
    DRAW[d.kind](g)
  }
  // A garden watered today: flowers by the paths.
  if (bloom)
    plantPlaces(list).forEach(([x, z], i) => {
      g.frame = at(x, z, i)
      PROP.flowers(g)
    })
  return g.build(3, { ao: { ground: () => 0 } })
}

const ghosts = new Map<DecorId, BufferGeometry>()
export function ghostGeometry(kind: DecorId): BufferGeometry {
  let geo = ghosts.get(kind)
  if (!geo) ghosts.set(kind, (geo = decorGeometry([{ kind, x: 0, z: 0, turn: 0 }])))
  return geo
}

/** A round basket heaped with grapes, figs and grain. */
export function basketGeometry(): BufferGeometry {
  const g = new Geo(rng(47))
  loft(g, [[0, 0, 0, 0.62, 0.62], [0, 0.45, 0, 0.86, 0.86], [0, 0.8, 0, 0.92, 0.92]], ['#a8702f', '#c98d42', '#b57b36'], { sides: 12 })
  g.cyl(0, 0.76, 0, 0.98, 0.98, 0.14, '#dba75a', 12)
  for (const a of [0, Math.PI]) g.box(Math.cos(a) * 0.98, 0.7, 0, 0.1, 0.42, 0.34, '#8f5c26')
  const fruit = ['#7a3a8c', '#d8452f', '#e8b23a', '#8fae3f', '#5e2a70']
  for (let i = 0; i < 11; i++) blob(g, Math.cos(i * 2.4) * 0.52 * Math.sqrt(i / 11), 1.02 + (i < 4 ? 0.16 : 0), Math.sin(i * 2.4) * 0.52 * Math.sqrt(i / 11), 0.27, 0.25, 0.27, fruit[i % 5], i)
  leafy(g, 0.3, 1.3, -0.2, 0.3, 0.12, 0.2, '#6b9138', 1, 0)
  return g.build(3)
}

/** A plant in a pot: drooping and dry, or watered and in flower. */
export function plantGeometry(watered: boolean): BufferGeometry {
  const g = new Geo(rng(53))
  g.cyl(0, 0, 0, 0.62, 0.42, 0.8, '#b9693f', 10)
  g.cyl(0, 0.78, 0, 0.7, 0.7, 0.14, '#cf8152', 10)
  if (watered) {
    leafy(g, 0, 1.35, 0, 0.85, 0.65, 0.85, '#6f9a3c')
    for (let i = 0; i < 12; i++) blob(g, Math.cos(i * 2.4) * 0.72, 1.35 + (i % 4) * 0.18, Math.sin(i * 2.4) * 0.72, 0.16, 0.15, 0.16, ['#fff2cf', '#d65a8a', '#f3d34a', '#c9a3e0'][i % 4], i)
  } else
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2
      const [c, s] = [Math.cos(a), Math.sin(a)]
      loft(g, [[c * 0.1, 0.85, s * 0.1, 0.07, 0.07], [c * 0.4, 1.3, s * 0.4, 0.06, 0.06], [c * 0.8, 1.05, s * 0.8, 0.13, 0.05], [c * 0.92, 0.72, s * 0.92, 0.03, 0.03]], i % 2 ? '#a08a4a' : '#8c7a3c', { sides: 5 })
    }
  return g.build(3)
}

/** The room the yard's own things take (scripts/yard-layout-check.mts uses it too). */
export const PROP_R: Record<string, number> = { fire: 1.7, garden: 2.9, washing: 2.1, tree: 1.7, bench: 2, jars: 1.1, cart: 2, dovecote: 1.4, flowers: 1.2, shade: 2.1, pots: 0.9, hay: 1.4, border: 1.5 }

/** Is there room for something of radius `r` here: off the paths, the buildings, the yard's own things and the fence? */
export function roomAt(x: number, z: number, r: number, house: number): boolean {
  if (Math.abs(x) + Math.abs(z) > R - 1.5 - r) return false
  if (pathGap(x, z) < r + 0.7) return false
  for (const s of Object.keys(SPOT_3D) as Spot[]) {
    if (s === 'wall') continue
    const p = SPOT_3D[s]
    const [c, k] = [Math.cos(p.ry), Math.sin(p.ry)]
    const [dx, dz] = [x - p.x, z - p.z]
    const [w, d] = FOOTPRINT[s]
    if (Math.hypot(Math.max(0, Math.abs(dx * c - dz * k) - w / 2), Math.max(0, Math.abs(dx * k + dz * c) - d / 2)) < r) return false
  }
  if (YARD_PROPS.some((p) => p.house <= house && Math.hypot(p.x - x, p.z - z) < r + (PROP_R[p.prop] ?? 1.5) * 0.85)) return false
  return !YARD_PALMS.some(([px, pz]) => Math.hypot(px - x, pz - z) < r + 0.5)
}
/** … and clear of what the family has put there itself. */
export const freeFor = (kind: DecorId, x: number, z: number, house: number, list: Decor[], except?: number) =>
  roomAt(x, z, DECOR[kind].r, house) && !list.some((d) => d.id !== except && Math.hypot(d.x - x, d.z - z) < (DECOR[d.kind].r + DECOR[kind].r) * 0.9)

/** The free place nearest to (x, z), for a first try. */
export function nearestFree(kind: DecorId, x: number, z: number, house: number, list: Decor[]): [number, number] {
  for (let d = 0; d < 60; d += 1)
    for (let i = 0; i < Math.max(1, d * 5); i++) {
      const a = (i / Math.max(1, d * 5)) * Math.PI * 2
      const [px, pz] = [Math.round((x + Math.cos(a) * d) * 10) / 10, Math.round((z + Math.sin(a) * d) * 10) / 10]
      if (freeFor(kind, px, pz, house, list)) return [px, pz]
    }
  return [x, z]
}

/** Where a visitor finds the thirsty plants: beside the paths, clear at every house level. */
export const PLANT_PLACES: [number, number][] = (() => {
  const out: [number, number][] = []
  for (const [sx, sz] of [[0, -4], [-14, 12], [14, 10], [4, 18], [-8, 32], [22, 22]]) {
    let best: [number, number] | null = null
    for (let x = -36; x <= 36; x += 0.5)
      for (let z = -36; z <= 36; z += 0.5)
        if ((!best || Math.hypot(x - sx, z - sz) < Math.hypot(best[0] - sx, best[1] - sz)) && roomAt(x, z, 1.3, 12) && out.every(([a, b]) => Math.hypot(a - x, b - z) > 6)) best = [x, z]
    if (best && out.length < 5) out.push(best)
  }
  return out
})()

/** … off whatever this family has put up. */
export function plantPlaces(decor: Pick<Decor, 'kind' | 'x' | 'z' | 'turn'>[]): [number, number][] {
  const list: Decor[] = decor.map((d, i) => ({ ...d, id: i }))
  return PLANT_PLACES.map(([x, z], i) => {
    const at = nearestFree('flowers', x, z, 12, list)
    list.push({ id: 1000 + i, kind: 'flowers', x: at[0], z: at[1], turn: 0 })
    return at
  })
}

/** The round's baskets: `n` stops of the yard's paths, well apart, others every day. */
export function basketPlaces(seed: number, n: number): [number, number][] {
  const r = rng(seed)
  const all = Object.values(YARD_NODES).map((p) => [p, r()] as const).sort((a, b) => a[1] - b[1]).map(([p]) => p)
  const out: [number, number][] = []
  for (let apart = 9; out.length < n && apart > 0; apart -= 1.5) for (const p of all) if (out.length < n && !out.includes(p) && out.every(([x, z]) => Math.hypot(p[0] - x, p[1] - z) > apart)) out.push(p)
  return out
}
