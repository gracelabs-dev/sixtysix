import { type BufferGeometry, IcosahedronGeometry, Matrix4, SphereGeometry, type ColorRepresentation } from 'three'
import { Geo, place } from '../../world/city3d/geo'
import { rng } from '../../world/city3d/space'
import { bright } from './curve'
import { E, J, jar, lump, W } from './props'

/**
 * The models of the places added later (the Nile, Elim, Sinai, the camp by
 * night, Canaan), the people and animals on the way, the small growth along
 * the path's edge, and the newer things to run into, over and with. Same
 * rules as props.ts: `Geo`, baked vertex colours, y = 0 the ground, centred
 * on x, what faces the runner faces +z. Colours from `bright` shine at night.
 */

const FLAME = bright('#ff7a1e', 1.7)
const FLAME_CORE = bright('#ffd873', 1.7)
const LAMP = bright('#ffb04a', 1.5)
const SKINS = ['#c98d5a', '#a86c42', '#e0ab7c', '#8a5636']

function ball(g: Geo, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: ColorRepresentation, detail = 1, jitter = 0.04) {
  const ico = new IcosahedronGeometry(1, detail)
  g.add(ico, place(x, y, z).multiply(new Matrix4().makeScale(sx, sy, sz)), color, jitter)
  ico.dispose()
}

function flame(g: Geo, x: number, y: number, z: number, s: number) {
  g.cone(x, y, z, 0.3 * s, 0.9 * s, FLAME, 6, { jitter: 0 })
  g.cone(x + 0.12 * s, y, z + 0.1 * s, 0.17 * s, 0.6 * s, FLAME, 5, { jitter: 0, rz: -0.2 })
  g.cone(x - 0.02, y, z + 0.06, 0.17 * s, 0.66 * s, FLAME_CORE, 5, { jitter: 0 })
}

// ── People and animals ───────────────────────────────────────────────────

/** One of the people on the way (facing −z, as they walk): robe, sash, headcloth, and something to carry. */
export function folk(kind: number): BufferGeometry {
  const r = rng(1200 + kind)
  const g = new Geo(r)
  const [robe, over, cloth] = [
    ['#efe2c4', '#a8462f', '#d9a441'],
    ['#4f7a8c', '#e3d2a8', '#f1e8d2'],
    ['#b5653a', '#5b3f6e', '#8a3f5a'],
    ['#7f9650', '#efe0bb', '#c4522f'],
  ][kind]
  const skin = SKINS[kind]
  g.cyl(0, 0.12, 0, 0.24, 0.4, 1.05, robe, 9)
  g.cyl(0, 1.12, 0, 0.21, 0.27, 0.5, over, 9)
  g.cyl(0, 1.08, 0, 0.275, 0.275, 0.1, cloth, 9)
  // An open mantle down the back.
  g.box(0, 0.35, 0.25, 0.5, 1.2, 0.07, over, { rx: -0.1 })
  for (const x of [-0.12, 0.12]) g.box(x, 0, x > 0 ? -0.12 : 0.1, 0.15, 0.16, 0.3, W.goat)
  ball(g, 0, 1.83, -0.02, 0.2, 0.23, 0.21, skin)
  ball(g, 0, 1.89, 0.03, 0.235, 0.22, 0.235, cloth)
  g.box(0, 1.5, 0.2, 0.36, 0.42, 0.07, cloth, { rx: -0.15 })
  g.cyl(0, 1.9, 0.01, 0.245, 0.245, 0.05, over, 9)
  // Arms.
  for (const x of [-0.29, 0.29]) g.cyl(x, 1.0, -0.06, 0.08, 0.1, 0.62, over, 6, { rx: 0.35 })
  if (kind === 0) {
    g.cyl(0.42, 0, -0.3, 0.035, 0.045, 2.1, E.wood, 5)
    ball(g, 0.36, 1.02, -0.26, 0.08, 0.08, 0.08, skin, 0)
  } else if (kind === 1) {
    // A jar on the head.
    jar(g, 0, 2.08, 0, 0.42, '#b5733f')
    g.cyl(0.24, 1.62, 0, 0.06, 0.08, 0.62, over, 6, { rz: 0.15 })
  } else if (kind === 2) {
    // A bundle on the back: the kneading troughs in their cloaks (Exodus 12:34).
    ball(g, 0, 1.32, 0.42, 0.42, 0.36, 0.3, '#d8c08a')
    g.box(0, 1.32, 0.42, 0.88, 0.07, 0.62, '#8a5a33')
  }
  return g.build(2)
}

/** A priest walking round the city with his ram's horn (Joshua 6:4). */
export function trumpeter(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.cyl(0, 0.1, 0, 0.24, 0.42, 1.1, J.priest, 9)
  g.cyl(0, 1.15, 0, 0.21, 0.27, 0.5, '#f8f0dc', 9)
  g.cyl(0, 1.12, 0, 0.28, 0.28, 0.12, '#2f5fae', 9)
  ball(g, 0, 1.84, 0, 0.2, 0.23, 0.21, SKINS[1])
  g.cyl(0, 1.92, 0, 0.17, 0.23, 0.22, '#f8f0dc', 8)
  g.cyl(0.14, 1.45, -0.3, 0.07, 0.09, 0.55, '#f8f0dc', 6, { rx: 1.2 })
  for (let i = 0; i < 5; i++) g.cyl(0.02, 1.68 + i * i * 0.028, -0.3 - i * 0.16, 0.05 + i * 0.022, 0.035 + i * 0.02, 0.2, i % 2 ? '#e9d3a0' : '#d8b878', 6, { rx: 1.25 - i * 0.12 })
  return g.build(2)
}

function legs(g: Geo, x: number, zs: readonly number[], h: number, w: number, color: string, dx: number, stride = 0.22) {
  zs.forEach((z, i) => {
    for (const side of [-1, 1]) g.box(x + side * dx, 0, z, w, h, w * 1.1, color, { rx: (i % 2 ? 1 : -1) * side * stride })
  })
}

function woolly(g: Geo, x: number, y: number, z: number, s: number, ry: number, black = false) {
  const keep = g.frame.clone()
  g.frame = keep.clone().multiply(place(x, y, z, { ry })).multiply(new Matrix4().makeScale(s, s, s))
  const wool = black ? '#5a4638' : '#f6efdf'
  const face = black ? '#2e221a' : '#5b4636'
  legs(g, 0, [-0.3, 0.32], 0.36, 0.1, face, 0.17)
  ball(g, 0, 0.62, 0, 0.36, 0.34, 0.54, wool)
  ball(g, 0.05, 0.78, 0.22, 0.29, 0.25, 0.29, wool, 0)
  ball(g, -0.04, 0.8, -0.2, 0.28, 0.25, 0.29, wool, 0)
  ball(g, 0, 0.84, -0.6, 0.16, 0.18, 0.23, face, 0)
  ball(g, 0, 0.97, -0.54, 0.16, 0.1, 0.14, wool, 0)
  for (const e of [-1, 1]) g.box(e * 0.19, 0.84, -0.54, 0.16, 0.06, 0.09, face, { rz: e * -0.4 })
  g.frame = keep
}

/** A single sheep (facing −z). */
export function sheepOne(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  woolly(g, 0, 0, 0, 1, 0)
  return g.build(2)
}

/** Jump: three sheep trotting across the track, side by side (facing −z before they are turned). */
export function sheepFlock(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  // (Turned a quarter by the sim: z runs across the lane.)
  woolly(g, 0.22, 0, -0.62, 0.92, 0.1)
  woolly(g, -0.25, 0, 0.1, 0.86, -0.1, true)
  woolly(g, 0.2, 0, 0.8, 0.95, 0.05)
  return g.build(2)
}

/** A donkey with saddle bags. */
export function donkey(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  const coat = '#8f8072'
  legs(g, 0, [-0.5, 0.5], 0.72, 0.13, '#75675a', 0.17, 0.28)
  g.box(0, 0.68, 0, 0.5, 0.52, 1.35, coat)
  g.box(0, 1.05, -0.78, 0.26, 0.62, 0.32, coat, { rx: -0.6 })
  g.box(0, 1.42, -1.1, 0.26, 0.28, 0.56, coat, { rx: 0.4 })
  g.box(0, 1.36, -1.34, 0.22, 0.2, 0.16, '#e4d8c6', { rx: 0.4 })
  for (const x of [-0.1, 0.1]) g.cone(x, 1.64, -0.92, 0.07, 0.36, coat, 4, { rz: x * -2 })
  g.box(0, 1.2, 0, 0.62, 0.08, 0.7, '#b8432f')
  for (const x of [-0.38, 0.38]) g.box(x, 0.72, 0, 0.26, 0.48, 0.62, '#c9a05c')
  ball(g, 0, 1.4, 0, 0.36, 0.24, 0.34, '#dcc698')
  g.box(0, 0.62, 0.72, 0.06, 0.5, 0.06, '#4a3a30', { rx: 0.2 })
  return g.build(2)
}

/** A camel kneeling across the lane, loaded (go round), or resting by the way. Faces −x. */
export function camel(seed: number, loaded: boolean): BufferGeometry {
  const g = new Geo(rng(seed))
  const coat = '#cf9d62'
  const dark = '#a8784a'
  // Body low on folded legs.
  g.box(0, 0.12, 0.35, 1.5, 0.24, 0.34, dark)
  g.box(0, 0.12, -0.35, 1.5, 0.24, 0.34, dark)
  ball(g, 0.1, 0.85, 0, 0.98, 0.58, 0.58, coat)
  ball(g, 0.15, 1.42, 0, 0.42, 0.46, 0.36, coat)
  // Neck out and up, the head high.
  g.cyl(-0.98, 0.72, 0, 0.17, 0.25, 0.85, coat, 7, { rz: 0.75 })
  g.cyl(-1.2, 1.2, 0, 0.14, 0.18, 0.95, coat, 7, { rz: -0.08 })
  ball(g, -1.32, 2.14, 0, 0.32, 0.19, 0.18, coat)
  ball(g, -1.58, 2.06, 0, 0.14, 0.13, 0.14, '#e4c08c', 0)
  for (const z of [-0.13, 0.13]) g.cone(-1.1, 2.24, z, 0.06, 0.18, dark, 4)
  for (const z of [-0.17, 0.17]) ball(g, -1.4, 2.2, z, 0.045, 0.05, 0.03, '#20140c', 0)
  if (loaded) {
    // Saddle cloth with a fringe, and bales either side.
    g.box(0.12, 1.42, 0, 1.0, 0.1, 1.24, '#a8322a')
    g.box(0.12, 0.92, 0.62, 1.0, 0.56, 0.08, '#a8322a')
    g.box(0.12, 0.88, 0.65, 1.0, 0.1, 0.08, E.gold)
    g.box(0.12, 1.12, 0.67, 1.0, 0.09, 0.06, '#2f6fb8')
    ball(g, 0.4, 1.95, 0, 0.55, 0.42, 0.5, '#e2cf9e')
    ball(g, -0.25, 1.86, 0, 0.36, 0.34, 0.46, '#7f9650')
    for (const x of [-0.25, 0.4]) g.box(x, 1.5, 0, 0.09, 0.98, 1.08, '#7a4a28')
  } else {
    g.box(0.15, 1.2, 0, 0.8, 0.09, 1.15, '#2f6f8a')
    g.box(0.15, 1.28, 0, 0.5, 0.09, 1.2, '#d9a441')
  }
  return g.build(2)
}

// ── Along the path's edge ────────────────────────────────────────────────

/** A tuft of grass: blades leaning out; with flowers in `heads`. */
export function tuft(seed: number, blades: readonly string[], heads?: readonly string[], h = 0.6): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 13; i++) {
    const a = r() * Math.PI * 2
    const d = r() * 0.3
    const len = h * (0.6 + r() * 0.7)
    const lean = 0.18 + r() * 0.35
    const [x, z] = [Math.cos(a) * d, Math.sin(a) * d]
    const [tx, tz] = [x + Math.cos(a) * lean, z + Math.sin(a) * lean]
    const [px, pz] = [-Math.sin(a) * 0.055, Math.cos(a) * 0.055]
    const c = blades[i % blades.length]
    g.tris([x - px, 0, z - pz, x + px, 0, z + pz, tx, len, tz], c)
    g.tris([x + px, 0, z + pz, x - px, 0, z - pz, tx, len, tz], c)
    if (heads && i % 2 === 0) {
      const col = heads[Math.floor(r() * heads.length)]
      // A flat open flower, tipped towards the runner, a yellow dot in it.
      const petal = (r0: number, up: number, c2: string) => {
        for (let k = 0; k < 4; k++) {
          const [a0, a1] = [(k / 4) * Math.PI * 2 + a, ((k + 1) / 4) * Math.PI * 2 + a]
          const p = (t: number) => [tx + Math.cos(t) * r0, len + up - Math.sin(t) * r0 * 0.75, tz + Math.sin(t) * r0 * 0.75] as const
          g.tris([tx, len + up + 0.02, tz + 0.03, ...p(a1), ...p(a0)], c2)
        }
      }
      petal(0.15, 0, col)
      petal(0.055, 0.03, '#f7d455')
    }
  }
  return g.build(1)
}

/** A few stones. */
export function pebbles(seed: number, colors: readonly [string, string]): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 5; i++) {
    const s = 0.1 + r() * 0.2
    lump(g, (r() - 0.5) * 1.2, s * 0.5, (r() - 0.5) * 1.2, s * 1.2, s * 0.8, s, colors[i % 2], seed + i)
  }
  return g.build(1)
}

// ── The Nile (Exodus 1–2) ────────────────────────────────────────────────

/** Water lilies: pads and a pink lotus or two. */
export function lotus(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 6; i++) {
    const [x, z, s] = [(r() - 0.5) * 3, (r() - 0.5) * 3, 0.35 + r() * 0.25]
    g.cyl(x, 0.08, z, s, s, 0.03, i % 2 ? '#4f9a4e' : '#6fb457', 9)
    if (i < 3)
      for (let k = 0; k < 6; k++) {
        const a = (k / 6) * Math.PI * 2
        g.cone(x + Math.cos(a) * 0.12, 0.1, z + Math.sin(a) * 0.12, 0.08, 0.32, k % 2 ? '#f7a9c4' : '#fbd3e0', 4, { rz: -Math.cos(a) * 0.5, rx: Math.sin(a) * 0.5 })
      }
  }
  return g.build(1)
}

/** A river boat with one tall slanting sail. */
export function felucca(seed: number, stripe: string): BufferGeometry {
  const g = new Geo(rng(seed))
  // Hull: a long hexagon, its ends swept up.
  g.poly([[-2.8, 0], [-1.6, 0.75], [1.6, 0.75], [2.8, 0], [1.6, -0.75], [-1.6, -0.75]], 0, 0.65, '#8a5a33', { topColor: '#c79c66' })
  for (const x of [-1, 1]) g.cone(x * 2.75, 0.35, 0, 0.22, 1.2, '#8a5a33', 5, { rz: -x * 0.5 })
  g.box(0, 0.55, 0.72, 3.4, 0.16, 0.08, E.blue)
  g.cyl(0, 0.6, 0, 0.06, 0.09, 4.6, E.woodDark, 6)
  const sail = (y0: number, y1: number, c: string) => {
    // A triangle from the yard down to the stern, cut in bands.
    const at = (t: number) => [2.3 - t * 2.9, 0.9 + t * 5.2]
    const [ax, ay] = at(y0)
    const [bx, by] = at(y1)
    const la = -1.9 + y0 * 1.3
    const lb = -1.9 + y1 * 1.3
    for (const s of [1, -1]) {
      const q = [la, ay, 0.06, ax, ay, 0.06, bx, by, 0.06, la, ay, 0.06, bx, by, 0.06, lb, by, 0.06]
      if (s < 0) for (let k = 0; k < q.length; k += 9) [q[k + 3], q[k + 4], q[k + 6], q[k + 7]] = [q[k + 6], q[k + 7], q[k + 3], q[k + 4]]
      g.tris(q, c)
    }
  }
  for (let i = 0; i < 5; i++) sail(i / 5, (i + 1) / 5, i % 2 ? stripe : '#fbf3df')
  ball(g, 1.6, 1.15, 0, 0.18, 0.42, 0.18, '#f1e8d2')
  ball(g, 1.6, 1.68, 0, 0.15, 0.17, 0.15, SKINS[1])
  return g.build(2)
}

/** The basket of bulrushes among the reeds, a child asleep in it (Exodus 2:3). */
export function basket(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 4; i++) g.cyl(0, 0.1 + i * 0.14, 0, 0.62 + i * 0.05, 0.56 + i * 0.05, 0.15, i % 2 ? '#c79a55' : '#a87a3c', 10)
  ball(g, 0, 0.62, 0, 0.5, 0.16, 0.5, '#dfeaf2')
  ball(g, 0.12, 0.8, 0.1, 0.17, 0.16, 0.17, SKINS[2])
  g.slope(0, 0.72, -0.35, 1.1, 0.35, 0.6, 0.07, '#c79a55')
  for (let i = 0; i < 16; i++) {
    const a = (i / 16) * Math.PI * 2
    const d = 1.1 + r() * 0.5
    g.cyl(Math.cos(a) * d, 0, Math.sin(a) * d, 0.025, 0.04, (Math.sin(a) > 0.5 ? 0.6 : 1.6) + r() * 0.5, E.green, 4, { rz: (r() - 0.5) * 0.3 })
  }
  return g.build(1)
}

/** Jump: a small papyrus boat drawn up across the lane. */
export function skiff(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  for (const [z, y] of [[-0.3, 0.1], [0.3, 0.1], [0, 0.02]] as const) g.cyl(0, y - 0.65, z, 0.2, 0.2, 1.8, '#b9a04e', 7, { rz: Math.PI / 2 })
  for (const x of [-1, 1]) {
    g.cone(x * 0.98, 0.18, 0, 0.3, 0.8, '#c9b25e', 7, { rz: -x * 0.75 })
    g.cyl(x * 0.55, 0.05, 0, 0.42, 0.42, 0.62, '#7a6a2e', 8, { rx: 0 })
  }
  g.box(0, 0.42, 0, 1.0, 0.14, 0.6, '#d9c476')
  g.cyl(0.1, 0.3, 0.25, 0.03, 0.03, 1.7, E.wood, 5, { rz: 1.35 })
  return g.build(2)
}

/** Duck: a fishing net hung to dry between two poles (underside at 1.5), fish in it. */
export function nets(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  for (const x of [-1.15, 1.15]) g.cyl(x, 0, 0, 0.09, 0.12, 3.2, E.wood, 6)
  g.cyl(0, 1.72, 0, 0.07, 0.07, 2.6, E.woodDark, 6, { rz: Math.PI / 2 })
  // The mesh: cords both ways, sagging.
  for (let i = 0; i < 8; i++) g.box(-0.95 + i * 0.27, 1.6, 0, 0.05, 1.35, 0.05, '#e9dcb8', { rz: i % 2 ? 0.12 : -0.12 })
  for (let i = 0; i < 4; i++) g.box(0, 1.66 + i * 0.34, 0, 2.1, 0.05, 0.05, '#d9c79a')
  for (let i = 0; i < 5; i++) g.cyl(-0.9 + i * 0.45, 1.52, 0, 0.1, 0.1, 0.12, '#b5653a', 6)
  for (const [x, y, c] of [[-0.5, 2, '#7fb8c4'], [0.35, 2.3, '#e89a6a'], [0.1, 1.75, '#9fd0c4']] as const) {
    ball(g, x, y, 0.1, 0.24, 0.12, 0.07, c)
    g.cone(x - 0.3, y - 0.1, 0.1, 0.1, 0.18, c, 3, { rz: Math.PI / 2 })
  }
  return g.build(2)
}

/** Go round: a hippopotamus on the path, its mouth open. */
export function hippo(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  const hide = '#8d7a86'
  const belly = '#c79a9c'
  for (const x of [-0.55, 0.55]) for (const z of [-0.85, 0.75]) g.cyl(x, 0, z, 0.24, 0.28, 0.6, hide, 7)
  ball(g, 0, 1.18, -0.15, 0.98, 0.86, 1.35, hide)
  ball(g, 0, 0.95, 0.1, 0.86, 0.66, 1.2, belly)
  // The head towards the runner, jaws apart.
  ball(g, 0, 1.6, 1.12, 0.66, 0.5, 0.56, hide)
  ball(g, 0, 1.95, 1.45, 0.62, 0.3, 0.5, hide)
  ball(g, 0, 0.98, 1.42, 0.56, 0.22, 0.48, hide)
  g.box(0, 1.14, 1.4, 0.86, 0.5, 0.62, '#c2505e')
  for (const x of [-0.36, 0.36]) {
    g.cone(x, 1.12, 1.8, 0.09, 0.32, '#fff6dc', 5)
    ball(g, x * 0.75, 2.24, 1.6, 0.09, 0.07, 0.09, '#5e4c58', 0)
    ball(g, x * 1.05, 2.12, 0.92, 0.12, 0.13, 0.12, '#fff6dc')
    ball(g, x * 1.08, 2.14, 1.02, 0.06, 0.07, 0.05, '#1a1014', 0)
    ball(g, x * 1.5, 2.12, 0.72, 0.13, 0.15, 0.08, hide, 0)
  }
  return g.build(2)
}

/** Run along (the Nile): a wooden landing stage with a ramp or without. */
export function quay(seed: number, ramp: boolean): BufferGeometry {
  const g = new Geo(rng(seed))
  const front = ramp ? 2.5 : 7
  for (let z = -6.7; z < front; z += 0.62) g.box(0, 1.34, z + 0.3, 2.25, 0.16, 0.56, z % 1.24 < 0.62 ? '#b98552' : '#a87444', { jitter: 0.1 })
  for (let z = -6.4; z <= front; z += 2.9) for (const x of [-1.02, 1.02]) g.cyl(x, 0, z, 0.13, 0.15, 1.72, E.woodDark, 7)
  for (const x of [-1.02, 1.02]) g.box(x, 1.05, (front - 7) / 2, 0.14, 0.2, front + 7, E.woodDark)
  if (ramp) g.slope(0, 0, 4.75, 2.1, 1.5, 4.5, 0.16, '#b98552')
  else for (const x of [-0.6, 0.2]) jar(g, x, 0, front - 0.3, 0.6, '#b5733f')
  return g.build(2)
}

// ── Elim (Exodus 15:27) ──────────────────────────────────────────────────

/** The rim of a spring-fed pool: rocks and reeds round it (its water is the glassy middle). */
export function pool(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.cyl(0, 0, 0, 3.1, 3.2, 0.09, '#2fa7b4', 18)
  g.cyl(0, 0.02, 0, 2.5, 2.5, 0.09, '#43c4c8', 18)
  g.cyl(0.3, 0.05, 0.2, 1.3, 1.3, 0.08, '#86e6de', 14)
  for (let i = 0; i < 15; i++) {
    const a = (i / 15) * Math.PI * 2 + r() * 0.2
    const s = 0.3 + r() * 0.4
    lump(g, Math.cos(a) * 3.2, s * 0.4, Math.sin(a) * 3.2, s * 1.3, s * 0.8, s, i % 3 ? W.rockPale : '#c9b48a', seed + i)
    if (i % 3 === 0) for (let k = 0; k < 4; k++) g.cone(Math.cos(a) * 3.4 + (r() - 0.5) * 0.6, 0, Math.sin(a) * 3.4 + (r() - 0.5) * 0.6, 0.09, 1 + r() * 0.8, '#5fae4c', 4, { rz: (r() - 0.5) * 0.4 })
  }
  return g.build(2)
}

/** Jump: a watering trough. */
export function trough(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.box(0, 0, 0, 2.1, 0.62, 0.95, '#c9ae84')
  g.box(0, 0.62, 0, 2.16, 0.12, 1.02, '#e3caa0')
  g.box(0, 0.68, 0, 1.8, 0.08, 0.66, '#4fc6cc')
  for (const x of [-0.6, 0, 0.6]) g.box(x, 0.16, 0.48, 0.34, 0.3, 0.06, '#a88c62')
  return g.build(2)
}

/** Duck: a palm leaning right over the lane (its trunk's underside at 1.5). */
export function palmTrunk(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 9; i++) g.cyl(-1.35 + i * 0.32, 1.72 - 0.17, 0, 0.21, 0.25, 0.36, i % 2 ? E.wood : '#9b6a3e', 7, { rz: -Math.PI / 2 })
  lump(g, -1.3, 0.75, 0, 0.42, 0.95, 0.5, W.rockPale, seed)
  lump(g, 1.25, 0.7, 0, 0.4, 0.92, 0.48, W.rock, seed + 1)
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    g.cone(1.35 + Math.cos(a) * 0.35, 1.9, Math.sin(a) * 0.5, 0.26, 1.3, i % 2 ? E.palm : E.palmDark, 4, { rz: -Math.cos(a) * 1.1, rx: Math.sin(a) * 1.1 })
  }
  for (let i = 0; i < 4; i++) ball(g, 1.05, 1.62, -0.2 + i * 0.14, 0.09, 0.13, 0.09, '#b5542a', 0)
  return g.build(2)
}

// ── Sinai (Exodus 19) ────────────────────────────────────────────────────

export const N = { rock: '#6a4a55', dark: '#4a323e', pale: '#8c6466' }

/** A jagged crag. */
export function crag(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 5; i++) {
    const h = 2 + r() * 4
    g.cone((r() - 0.5) * 3, -0.2, (r() - 0.5) * 3, 0.9 + r() * 0.8, h, [N.rock, N.dark, N.pale][i % 3], 5, { ry: r() * 6, rz: (r() - 0.5) * 0.35, rx: (r() - 0.5) * 0.3, jitter: 0.12 })
  }
  lump(g, 0, 0.4, 0, 2.1, 0.7, 1.9, N.dark, seed)
  return g.build(3)
}

/** A burnt tree. */
export function deadTree(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  const bark = '#3c2a2a'
  g.cyl(0, 0, 0, 0.16, 0.28, 2.2, bark, 6, { rz: 0.08 })
  const branch = (x: number, y: number, z: number, len: number, rx: number, rz: number, d: number) => {
    g.cyl(x, y, z, 0.05 * d, 0.075 * d, len, bark, 5, { rx, rz })
    if (d > 1) for (const s of [-1, 1]) branch(x - Math.sin(rz) * len * 0.9, y + Math.cos(rz) * len * 0.85, z + Math.sin(rx) * len * 0.8, len * 0.62, rx + (r() - 0.5), rz + s * (0.4 + r() * 0.4), d - 1)
  }
  branch(-0.15, 1.9, 0, 1.3, 0.2, 0.5, 2)
  branch(-0.15, 2, 0, 1.4, -0.3, -0.5, 2)
  return g.build(2)
}

/** A torch on a post. */
export function torch(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.cyl(0, 0, 0, 0.07, 0.1, 2.1, E.woodDark, 6)
  g.cyl(0, 2, 0, 0.2, 0.1, 0.3, W.bronze, 7)
  flame(g, 0, 2.2, 0, 0.9)
  return g.build(1)
}

/** The altar with the twelve pillars Moses set up at the mountain's foot (Exodus 24:4). */
export function altar12(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  for (let i = 0; i < 3; i++) g.box(0, i * 0.45, 0, 2.6 - i * 0.3, 0.46, 2 - i * 0.25, i % 2 ? '#9a7f78' : '#86696a')
  flame(g, 0, 1.35, 0, 1.6)
  flame(g, 0.45, 1.35, 0.2, 1.1)
  flame(g, -0.45, 1.35, -0.1, 1.2)
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2
    g.cyl(Math.cos(a) * 3.6, 0, Math.sin(a) * 3, 0.24, 0.32, 2.1 + (i % 3) * 0.3, '#9c8488', 6)
  }
  return g.build(2)
}

/** The bush that burned and was not consumed (Exodus 3:2). */
export function burningBush(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  lump(g, 0, 0.2, 0, 1.5, 0.35, 1.3, N.rock, seed)
  for (let i = 0; i < 9; i++) {
    const a = (i / 9) * Math.PI * 2
    ball(g, Math.cos(a) * 0.6, 0.95 + r() * 0.8, Math.sin(a) * 0.6, 0.45, 0.42, 0.45, i % 2 ? '#6fae4a' : '#4f8a3a', 0, 0.08)
    flame(g, Math.cos(a) * 0.85, 0.85 + r() * 1.1, Math.sin(a) * 0.85, 0.9 + r() * 0.5)
  }
  flame(g, 0, 1.8, 0, 1.7)
  return g.build(2)
}

/** Duck: an arch of dark rock (underside at 1.5). */
export function rockArch(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  lump(g, -1.1, 0.95, 0, 0.45, 1.15, 0.5, N.rock, seed)
  lump(g, 1.1, 0.95, 0, 0.45, 1.15, 0.5, N.dark, seed + 1)
  g.box(0, 1.55, 0, 2.5, 0.6, 0.7, N.pale)
  lump(g, -0.4, 2.2, 0, 0.9, 0.35, 0.5, N.rock, seed + 2)
  lump(g, 0.6, 2.2, 0, 0.7, 0.3, 0.45, N.dark, seed + 3)
  // Glowing seams.
  g.box(-0.3, 1.8, 0.36, 0.9, 0.05, 0.02, bright('#ff6a2a', 1.3), { rz: 0.2, jitter: 0 })
  g.box(0.5, 1.72, 0.36, 0.5, 0.05, 0.02, bright('#ff6a2a', 1.3), { rz: -0.35, jitter: 0 })
  return g.build(2)
}

/** Go round: a boulder rolling down the track (centred, so that it can turn). */
export function roller(seed: number, colors: readonly [string, string]): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  lump(g, 0, 0, 0, 1.12, 1.12, 1.12, colors[0], seed)
  for (let i = 0; i < 7; i++) {
    const a = r() * 6.3
    const b = Math.acos(r() * 2 - 1)
    lump(g, Math.sin(b) * Math.cos(a) * 0.86, Math.cos(b) * 0.86, Math.sin(b) * Math.sin(a) * 0.86, 0.36, 0.32, 0.36, colors[1], seed + i + 1)
  }
  return g.build(2)
}

// ── The camp by night (Exodus 13:21) ─────────────────────────────────────

/** A tent with a lamp burning in it: the doorway and the seams glow. */
export function tentLit(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  const w = 4 + r()
  g.prism(0, 0, 0, w, 2.4, 3.4, '#54403c', { ry: Math.PI / 2 })
  for (let i = 0; i < 3; i++) g.box(0, 0.45 + i * 0.55, 1.7, w * (0.86 - i * 0.22), 0.12, 0.05, '#8a6a58')
  g.box(0, 0, 1.74, 1.1, 1.5, 0.04, LAMP, { jitter: 0 })
  g.box(-0.62, 0, 1.82, 0.3, 1.7, 0.05, '#6a4e48', { rz: -0.12 })
  g.box(0.62, 0, 1.82, 0.3, 1.7, 0.05, '#6a4e48', { rz: 0.12 })
  jar(g, 1.5, 0, 2.2, 0.5, '#a8643a')
  return g.build(2)
}

/** Jump: a bed of embers right across the lane, little flames on it. */
export function embers(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 9; i++) lump(g, -1 + i * 0.25, 0.14, (i % 2 ? 0.36 : -0.36) + (r() - 0.5) * 0.1, 0.2, 0.18, 0.2, '#4a3a3c', seed + i)
  g.box(0, 0.02, 0, 1.9, 0.14, 0.6, bright('#ff5a1a', 1.5), { jitter: 0 })
  for (let i = 0; i < 4; i++) g.cyl(-0.7 + i * 0.45, -0.1, 0, 0.09, 0.09, 0.8, '#3a241a', 6, { rz: Math.PI / 2, ry: (r() - 0.5) * 0.9 })
  for (let i = 0; i < 6; i++) flame(g, -0.85 + i * 0.34, 0.1, (r() - 0.5) * 0.3, 0.7 + r() * 0.35)
  return g.build(1)
}

/** Go round: baggage of the camp, stacked: chests, rolled rugs, jars, a lamp on top. */
export function baggage(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.box(-0.45, 0, 0, 1.1, 0.9, 1.5, '#8a5a33')
  g.box(-0.45, 0.62, 0.76, 1.1, 0.1, 0.04, E.gold)
  g.box(0.6, 0, 0.1, 0.8, 0.75, 1.2, '#a8462f')
  g.box(0.6, 0.3, 0.71, 0.8, 0.1, 0.04, '#e7b63e')
  for (const [x, y, c] of [[-0.55, 1.14, '#2f6f8a'], [-0.05, 1.12, '#c4722f'], [-0.3, 1.52, '#8a3f5a']] as const) {
    g.cyl(x, y - 0.85, 0, 0.24, 0.24, 1.7, c, 9, { rx: Math.PI / 2 })
    g.cyl(x, y - 0.04, 0.86, 0.12, 0.12, 0.06, '#f1e6cf', 8, { rx: Math.PI / 2 })
  }
  g.box(0.6, 0.75, 0, 0.7, 0.6, 0.8, '#dcc698')
  jar(g, 0.6, 1.35, 0, 0.55, '#b5733f')
  g.cyl(-0.3, 1.76, 0.4, 0.12, 0.16, 0.16, W.bronze, 7)
  flame(g, -0.3, 1.9, 0.4, 0.4)
  return g.build(2)
}

// ── Canaan (Deuteronomy 8:8) ─────────────────────────────────────────────

/** A row of vines on their poles, heavy with grapes (along the track). */
export function vines(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let row = 0; row < 3; row++) {
    const x = (row - 1) * 2.1
    for (let i = 0; i < 3; i++) {
      const z = -2 + i * 2
      g.cyl(x, 0, z, 0.06, 0.08, 1.7, '#7a5434', 5)
      ball(g, x + (r() - 0.5) * 0.2, 1.45, z + 0.5, 0.62, 0.42, 0.95, i % 2 ? '#5f9a3a' : '#77b048', 0, 0.1)
      for (let k = 0; k < 2; k++) g.cone(x + (k ? 0.45 : -0.45), 0.72, z + 0.3 + r() * 0.6, 0.15, 0.42, k ? '#6a2f8a' : '#7f3f9e', 6, { rx: Math.PI })
    }
  }
  return g.build(2)
}

/** A field of ripe wheat. */
export function wheat(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.box(0, 0, 0, 6, 0.55, 8.6, '#c9993c')
  for (let i = 0; i < 72; i++) {
    const [x, z] = [(r() - 0.5) * 5.8, (r() - 0.5) * 8.4]
    const c = r() < 0.5 ? '#f0c75a' : '#e2b244'
    g.cone(x, 0.4, z, 0.17, 0.75 + r() * 0.25, c, 3, { rz: (r() - 0.5) * 0.3, rx: (r() - 0.5) * 0.3, jitter: 0.1 })
  }
  // Sheaves at the edge.
  for (const z of [-3, 1.5]) {
    g.cyl(-2.4, 0.5, z, 0.5, 0.3, 0.9, '#f3d068', 8)
    g.cyl(-2.4, 0.85, z, 0.37, 0.37, 0.12, '#a87434', 8)
  }
  return g.build(2)
}

/** A stone farmhouse with a vine over the door. Faces +z. */
export function stoneHouse(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.box(0, 0, 0, 6, 3.1, 4.4, '#efdcb4')
  for (let i = 0; i < 16; i++) g.box(-2.7 + r() * 5.4, 0.2 + r() * 2.5, 2.2, 0.5 + r() * 0.3, 0.24, 0.06, '#d9bf8e')
  g.box(0, 3.1, 0, 6.3, 0.3, 4.7, '#d9b684')
  g.box(-1.6, 3.4, -0.6, 2.6, 1.8, 2.8, '#f4e4c0')
  g.box(-1.6, 5.2, -0.6, 2.8, 0.22, 3, '#d9b684')
  g.box(0.4, 0, 2.22, 1.1, 2, 0.08, '#7a4a28')
  for (const x of [-1.8, 2.2]) {
    g.box(x, 1.3, 2.22, 0.7, 0.8, 0.06, '#5a3a22')
    g.box(x, 1.2, 2.28, 0.9, 0.12, 0.2, '#4f8ab0')
  }
  for (let i = 0; i < 9; i++) ball(g, -0.7 + i * 0.3, 2.3 + Math.sin(i * 1.1) * 0.12, 2.5, 0.3, 0.24, 0.34, i % 2 ? '#5f9a3a' : '#7ab54a', 0, 0.1)
  jar(g, 2.4, 0, 2.7, 0.7, '#b5733f')
  return g.build(2)
}

/** Clay hives on a shelf: the honey of the land. Faces +z. */
export function hives(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.box(0, 0.55, 0, 2.8, 0.14, 0.9, '#8a5a33')
  for (const x of [-1.2, 1.2]) g.box(x, 0, 0, 0.16, 0.6, 0.7, '#7a4a28')
  for (let row = 0; row < 2; row++)
    for (let i = 0; i < 3 - row; i++) {
      const [x, y] = [-0.85 + i * 0.85 + row * 0.42, 1.05 + row * 0.66]
      g.cyl(x, y - 0.5, 0, 0.36, 0.36, 1, row ? '#d9a050' : '#e2b060', 10, { rx: Math.PI / 2 })
      g.cyl(x, y - 0.02, 0.51, 0.1, 0.1, 0.05, '#3a2414', 7, { rx: Math.PI / 2 })
    }
  return g.build(2)
}

/** An olive tree: gnarled, silver-green. */
export function olive(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.cyl(0, 0, 0, 0.28, 0.48, 1.3, '#7a6650', 7, { rz: 0.12 })
  g.cyl(-0.2, 1.1, 0, 0.16, 0.26, 1.2, '#7a6650', 6, { rz: 0.5 })
  g.cyl(-0.1, 1.1, 0, 0.16, 0.26, 1.2, '#7a6650', 6, { rz: -0.55, rx: 0.2 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    ball(g, Math.cos(a) * (0.9 + r() * 0.3), 2.5 + r() * 0.7, Math.sin(a) * (0.9 + r() * 0.3), 0.95, 0.68, 0.95, ['#8fae72', '#7b9c60', '#a4bf86'][i % 3], i % 2, 0.08)
  }
  ball(g, 0, 3.2, 0, 1, 0.65, 1, '#a4bf86', 1)
  return g.build(2)
}

export function cypress(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.cyl(0, 0, 0, 0.15, 0.2, 0.7, '#6b4a2e', 6)
  ball(g, 0, 2, 0, 0.72, 1.6, 0.72, '#4a8044', 1, 0.08)
  ball(g, 0, 3.9, 0, 0.52, 1.7, 0.52, '#578f4c', 1, 0.08)
  return g.build(2)
}

export function greenHill(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  const s = new SphereGeometry(1, 14, 8)
  g.add(s, new Matrix4().makeScale(17, 6, 12), '#8dbb58', 0.03)
  g.add(s, place(8, -0.6, 4).multiply(new Matrix4().makeScale(12, 5, 9)), '#a2c868', 0.03)
  s.dispose()
  for (let i = 0; i < 9; i++) {
    const [x, z] = [(r() - 0.5) * 20, (r() - 0.2) * 9]
    const y = 6 * Math.sqrt(Math.max(0, 1 - (x / 17) ** 2 - (z / 12) ** 2))
    ball(g, x, y + 0.8, z, 1.1, 1, 1.1, i % 2 ? '#5f9446' : '#7aa85a', 0, 0.1)
  }
  return g.build(4)
}

/** Jump: a low field wall with flowers growing on it. */
export function fieldWall(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let row = 0; row < 2; row++) for (let i = 0; i < 4; i++) lump(g, -0.82 + i * 0.55 + row * 0.12, 0.2 + row * 0.32, 0, 0.34, 0.22, 0.36, (i + row) % 2 ? '#d8c6a2' : '#bfa985', seed + row * 5 + i)
  for (let i = 0; i < 7; i++) {
    const x = -0.95 + i * 0.32
    ball(g, x, 0.72, (r() - 0.5) * 0.3, 0.16, 0.1, 0.16, '#6faa4a', 0, 0.1)
    ball(g, x, 0.82, (r() - 0.5) * 0.3, 0.07, 0.06, 0.07, ['#f2607a', '#ffffff', '#f7c948'][i % 3], 0)
  }
  return g.build(2)
}

/** Duck: the cluster of grapes so big that two carried it on a pole (Numbers 13:23); the lowest grape at 1.5. */
export function grapes(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.cyl(0, 1.5, 0, 0.08, 0.08, 3, '#7a5434', 7, { rz: Math.PI / 2 })
  for (const [x, c] of [[-1.22, '#a8462f'], [1.22, '#2f6f8a']] as const) {
    // The two who carry it stand at the lane's edges.
    g.cyl(x, 0, 0, 0.2, 0.32, 1.75, c, 8)
    g.cyl(x, 1.7, 0, 0.2, 0.2, 0.9, c, 8)
    ball(g, x, 2.85, 0, 0.2, 0.23, 0.2, SKINS[x > 0 ? 0 : 1])
    ball(g, x, 2.95, -0.03, 0.23, 0.19, 0.23, '#f1e6cf')
  }
  for (let row = 0; row < 5; row++) {
    const n = 5 - row
    for (let i = 0; i < n; i++) for (const z of [-0.16, 0.16]) ball(g, (i - (n - 1) / 2) * 0.33 + (r() - 0.5) * 0.05, 2.75 - row * 0.27, z, 0.2, 0.2, 0.2, (i + row) % 2 ? '#7a35a0' : '#5f2686', 1, 0.1)
  }
  for (const x of [-0.4, 0.45]) ball(g, x, 3.02, 0.1, 0.36, 0.08, 0.26, '#6fae42', 0)
  return g.build(2)
}

/** Go round: a hayrick. */
export function hay(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  g.cyl(0, 0, 0, 1.15, 1.02, 1.2, '#e2b84e', 10)
  g.cone(0, 1.2, 0, 1.28, 1.5, '#f0cc66', 10)
  for (let i = 0; i < 22; i++) {
    const a = r() * 6.3
    g.box(Math.cos(a) * 1.08, r() * 1.2, Math.sin(a) * 1.08, 0.05, 0.5, 0.05, i % 2 ? '#fbe08a' : '#c9983a', { rz: (r() - 0.5) * 0.8, rx: (r() - 0.5) * 0.6 })
  }
  g.cyl(0.5, 0.4, 0.95, 0.04, 0.04, 2.2, '#7a5434', 5, { rx: -0.25, rz: -0.15 })
  return g.build(2)
}

/** Go round: a winepress: a stone vat full of grapes, its beam and screw. */
export function winepress(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  g.cyl(0, 0, 0, 1.12, 1.2, 1.05, '#cdb68e', 12)
  g.cyl(0, 1.05, 0, 1.2, 1.2, 0.14, '#e6d2aa', 12)
  g.cyl(0, 1.12, 0, 0.98, 0.98, 0.1, '#6a2f8a', 12)
  for (let i = 0; i < 9; i++) ball(g, Math.cos(i * 2.4) * 0.6, 1.28, Math.sin(i * 2.4) * 0.6, 0.2, 0.17, 0.2, i % 2 ? '#7a35a0' : '#8f4ab4', 0)
  for (const x of [-1, 1]) g.box(x, 0, 0, 0.2, 2.9, 0.26, '#7a5434')
  g.box(0, 2.75, 0, 2.4, 0.26, 0.32, '#8a5a33')
  g.cyl(0, 1.4, 0, 0.1, 0.1, 1.4, '#a87444', 7)
  g.box(0.2, 0.3, 1.2, 0.3, 0.14, 0.4, '#cdb68e')
  g.cyl(0.2, 0, 1.45, 0.22, 0.16, 0.26, '#b5733f', 8)
  return g.build(2)
}

/** Run along (Canaan): a terrace wall with grass and flowers on it. */
export function terrace(seed: number, ramp: boolean): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  const front = ramp ? 2.5 : 7
  g.box(0, 0, (front - 7) / 2, 2.1, 1.38, front + 7, '#d2bd94')
  g.box(0, 1.38, (front - 7) / 2, 2.24, 0.12, front + 7.1, '#86b852')
  for (let z = -6.6; z < front; z += 0.9) for (const x of [-1.07, 1.07]) for (let row = 0; row < 2; row++) g.box(x, 0.12 + row * 0.62, z + row * 0.4, 0.1, 0.5, 0.74, r() < 0.5 ? '#e6d4ae' : '#bfa880', { jitter: 0.1 })
  for (let i = 0; i < 16; i++) ball(g, (r() < 0.5 ? -1 : 1) * (0.92 + r() * 0.15), 1.54, -6.6 + r() * (front + 6), 0.09, 0.08, 0.09, ['#f2607a', '#ffffff', '#f7c948', '#9a6ad8'][i % 4], 0)
  if (ramp) {
    g.slope(0, 0, 4.75, 2.1, 1.5, 4.5, 0.18, '#9ac764')
    g.box(0, 0, 3, 1.9, 0.9, 1.2, '#d2bd94')
  } else for (let i = 0; i < 4; i++) g.box(-0.78 + i * 0.52, 0.1 + (i % 2) * 0.55, 7.02, 0.46, 0.5, 0.1, '#e6d4ae', { jitter: 0.1 })
  return g.build(2)
}

/** Jump (Jericho): fallen bricks of the wall. */
export function rubble(seed: number): BufferGeometry {
  const r = rng(seed)
  const g = new Geo(r)
  for (let i = 0; i < 16; i++) g.box(-0.85 + r() * 1.7, r() * 0.42, (r() - 0.5) * 0.7, 0.5, 0.26, 0.34, r() < 0.5 ? E.brick : '#c58658', { ry: r() * 3, rz: (r() - 0.5) * 0.7, rx: (r() - 0.5) * 0.5 })
  return g.build(2)
}

// ── Things to run into on purpose ────────────────────────────────────────

/** A spring: a ring of stones with water leaping up in it. */
export function spring(seed: number): BufferGeometry {
  const g = new Geo(rng(seed))
  for (let i = 0; i < 11; i++) {
    const a = (i / 11) * Math.PI * 2
    lump(g, Math.cos(a) * 0.92, 0.1, Math.sin(a) * 0.92, 0.27, 0.17, 0.24, i % 2 ? '#d8d2c0' : '#b4ae9c', seed + i)
  }
  g.cyl(0, 0, 0, 0.86, 0.86, 0.09, bright('#2fb4d0', 1.15), 14, { jitter: 0 })
  g.cyl(0, 0.05, 0, 0.5, 0.56, 0.1, bright('#8cecf4', 1.2), 12, { jitter: 0 })
  g.cone(0, 0.1, 0, 0.3, 1.5, bright('#c8fbff', 1.15), 8, { jitter: 0 })
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    g.cone(Math.cos(a) * 0.32, 0.1, Math.sin(a) * 0.32, 0.12, 0.85, bright('#a4f0fa', 1.1), 5, { rz: -Math.cos(a) * 0.45, rx: Math.sin(a) * 0.45, jitter: 0 })
  }
  return g.build(1)
}

/** A light: a little flame, the light of a lamp; centred on its middle. */
export function light(): BufferGeometry {
  const g = new Geo(rng(71))
  const drop = new SphereGeometry(1, 8, 6)
  const p = drop.getAttribute('position')
  // Drawn out to a point at the top.
  for (let i = 0; i < p.count; i++) {
    const y = p.getY(i)
    const k = y > 0 ? 1 - y * y * 0.35 - y * 0.55 : 1
    p.setXYZ(i, p.getX(i) * k, y > 0 ? y * 1.75 : y, p.getZ(i) * k)
  }
  drop.computeVertexNormals()
  g.add(drop, new Matrix4().makeScale(0.19, 0.19, 0.19).setPosition(0, -0.05, 0), bright('#ff7d08', 1.02), 0)
  g.add(drop, new Matrix4().makeScale(0.12, 0.13, 0.2).setPosition(0, -0.07, 0), bright('#ffd76a', 1.2), 0)
  drop.dispose()
  return g.build(1)
}

/** Sandals that did not wear out (Deuteronomy 29:5), a pair, little wings of light at the heel; centred. */
export function sandals(): BufferGeometry {
  const g = new Geo(rng(72))
  for (const x of [-0.24, 0.24]) {
    g.box(x, -0.3, 0, 0.3, 0.09, 0.78, '#7a4a28')
    ball(g, x, -0.24, -0.38, 0.15, 0.06, 0.16, '#7a4a28', 0)
    g.box(x, -0.2, -0.16, 0.34, 0.08, 0.12, '#d9902e')
    g.box(x, -0.2, 0.2, 0.34, 0.08, 0.12, '#d9902e')
    g.box(x, -0.2, 0.36, 0.26, 0.34, 0.06, '#a8642e')
    for (let i = 0; i < 3; i++) g.box(x + Math.sign(x) * 0.17, 0.02 + i * 0.13, 0.4, 0.05, 0.1, 0.5 - i * 0.1, bright('#fff3c4', 1.2), { rx: 0.5, jitter: 0 })
  }
  return g.build(1)
}

/** Miriam's timbrel (Exodus 15:20): a frame drum with bronze jingles and ribbons; centred, its face to ±z. */
export function timbrel(): BufferGeometry {
  const g = new Geo(rng(73))
  g.cyl(0, -0.09, 0, 0.52, 0.52, 0.18, '#a8322a', 16, { rx: Math.PI / 2 })
  g.cyl(0, -0.105, 0, 0.45, 0.45, 0.21, '#fbeecb', 16, { rx: Math.PI / 2 })
  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2
    g.cyl(Math.cos(a) * 0.55, Math.sin(a) * 0.55 - 0.11, 0, 0.1, 0.1, 0.22, bright('#f0b93a', 1.15), 8, { rx: Math.PI / 2, jitter: 0 })
  }
  for (const [x, c] of [[-0.25, '#2f6fb8'], [0, '#e7b63e'], [0.25, '#7b3fa0']] as const) g.box(x, -1.05, 0, 0.11, 0.55, 0.03, c, { rz: x * 0.7 })
  return g.build(1)
}

/** The eagle's body (Exodus 19:4), flying towards −z, its back at y = 0; the wings are `eagleWing`. */
export function eagleBody(): BufferGeometry {
  const g = new Geo(rng(74))
  const brown = '#7a4e2c'
  const dark = '#573419'
  ball(g, 0, -0.42, 0.1, 0.52, 0.44, 1.2, brown, 2, 0.02)
  ball(g, 0, -0.5, -0.2, 0.44, 0.38, 0.9, '#a5713f', 1)
  // Neck and head in white and gold.
  ball(g, 0, -0.2, -1.15, 0.32, 0.32, 0.42, '#f4ead2', 1)
  ball(g, 0, -0.04, -1.5, 0.27, 0.25, 0.32, '#fbf5e4', 1)
  g.cone(0, -0.2, -1.84, 0.12, 0.42, '#f2b233', 6, { rx: -Math.PI / 2 - 0.25 })
  for (const x of [-0.2, 0.2]) ball(g, x, 0.02, -1.62, 0.05, 0.05, 0.05, '#20140c', 0)
  // The tail fanned out.
  for (let i = -2; i <= 2; i++) g.box(i * 0.24, -0.46, 1.55, 0.27, 0.06, 1.1, i % 2 ? dark : '#f4ead2', { ry: i * 0.17 })
  for (const x of [-0.24, 0.24]) g.cone(x, -1, 0.5, 0.09, 0.3, '#f2b233', 5, { rx: Math.PI })
  return g.build(2)
}

/** The right wing (its root at the origin, reaching along +x); mirrored for the left. */
export function eagleWing(mirror: boolean): BufferGeometry {
  const g = new Geo(rng(75))
  const s = mirror ? -1 : 1
  const tones = ['#7a4e2c', '#8f5f36', '#6a4122']
  g.box(s * 0.85, -0.06, -0.12, 1.8, 0.16, 0.72, tones[0])
  g.box(s * 2.2, -0.05, -0.18, 1.3, 0.12, 0.56, tones[1])
  // Two rows of feathers, longer towards the tip, the last ones spread like fingers.
  for (let i = 0; i < 12; i++) {
    const x = 0.25 + i * 0.27
    const len = 0.95 + Math.sin(i * 0.28) * 0.65
    const out = Math.max(0, i - 7) * 0.17
    g.box(s * (x + out * 0.7), -0.04, 0.15 + len / 2, 0.29, 0.05, len, i % 2 ? tones[2] : '#4e2f18', { ry: s * out })
    g.box(s * x, 0.01, 0.12 + len * 0.25, 0.28, 0.05, len * 0.55, i % 2 ? '#a5713f' : tones[1], { ry: s * out * 0.6 })
  }
  return g.build(2)
}
