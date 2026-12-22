import { BufferGeometry, Color, CylinderGeometry, IcosahedronGeometry, Matrix4, PlaneGeometry, type ColorRepresentation } from 'three'
import type { YardSpot } from '@sixtysix/shared'
import { Geo, place, type PartOpts } from './geo'
import { C } from './palette'
import { leafy, lit, loft } from './shapes'
import { rng } from './space'

/**
 * The homestead's buildings as low-poly models, one per building and level
 * (shared/src/plot.ts), shared by both 3D scenes: My Home (PlotScene3D) draws
 * every yard spot, the city (CityScene) draws each family's house (levels
 * 1…12) on its lot from the same house models, so a home looks the same in
 * both places.
 *
 * Every model stands on y = 0 with its front facing +z, in city units (a
 * person is ~2.2 tall). The house models carry their own yard plate; the
 * city adds the foundation that sinks into the hillside (houses.ts).
 */

// ── Small parts ─────────────────────────────────────────────────────────

/** Flat roof with a low parapet round it. */
function flatRoof(g: Geo, x: number, y: number, z: number, w: number, d: number, color: string = C.roof, wall: string = C.lime) {
  g.box(x, y, z, w + 0.2, 0.3, d + 0.2, color)
  g.box(x, y + 0.3, z - d / 2, w + 0.2, 0.45, 0.22, wall)
  g.box(x, y + 0.3, z + d / 2, w + 0.2, 0.45, 0.22, wall)
  g.box(x - w / 2, y + 0.3, z, 0.22, 0.45, d + 0.2, wall)
  g.box(x + w / 2, y + 0.3, z, 0.22, 0.45, d + 0.2, wall)
}

const door = (g: Geo, x: number, z: number, w = 0.9, h = 1.8, frame: string = C.woodDark) => {
  g.box(x, 0, z + 0.03, w + 0.3, h + 0.2, 0.06, frame, { jitter: 0 })
  g.box(x, 0, z + 0.07, w, h, 0.06, C.dark, { jitter: 0 })
}
const windowAt = (g: Geo, x: number, y: number, z: number, w = 0.55, h = 0.6) => g.box(x, y, z + 0.04, w, h, 0.06, C.dark, { jitter: 0 })

/** The yard plate a house stands on. */
function plate(g: Geo, size: number, color: string = C.earth) {
  g.box(0, 0, 0, size, 0.14, size, color, { jitter: 0.03 })
}

/** Rounded by its normals, dark below and sunlit on top, for the same twenty triangles. */
const ICO = (() => {
  const g = new IcosahedronGeometry(1, 0)
  lit(g, '#ffffff', 0.66, 1.16)
  g.setAttribute('normal', g.getAttribute('position').clone())
  return g
})()
/** A lumpy round thing (a bush, a heap, a crown of leaves): an icosahedron squashed to rx × ry × rz, centred at y. */
export function blob(g: Geo, x: number, y: number, z: number, rx: number, ry: number, rz: number, color: ColorRepresentation, ry0 = 0) {
  g.addShaded(ICO, place(x, y, z, { ry: ry0 }).multiply(new Matrix4().makeScale(rx, ry, rz)), color, 0.08)
}

/** An olive tree, s = size (1 = a grown tree in a court). */
function olive(g: Geo, x: number, z: number, s = 1, rich = false) {
  if (!rich) {
    g.cyl(x, 0.1, z, 0.12 * s, 0.18 * s, 1.3 * s, C.trunk, 5)
    blob(g, x - 0.2 * s, 1.55 * s, z, 0.95 * s, 0.6 * s, 0.9 * s, C.olive, x)
    blob(g, x + 0.35 * s, 1.95 * s, z + 0.1 * s, 0.75 * s, 0.52 * s, 0.75 * s, '#9dab70', z)
    return
  }
  // An old, twisted trunk forking under a crown in clumps.
  loft(g, [[x + 0.06 * s, -0.05, z, 0.3 * s, 0.28 * s], [x, 0.35 * s, z, 0.17 * s, 0.17 * s], [x - 0.08 * s, 0.8 * s, z + 0.04 * s, 0.15 * s, 0.14 * s], [x - 0.3 * s, 1.4 * s, z, 0.07 * s, 0.07 * s]], '#7d6347', { sides: 6 })
  loft(g, [[x - 0.05 * s, 0.7 * s, z, 0.11 * s, 0.11 * s], [x + 0.35 * s, 1.4 * s, z + 0.1 * s, 0.06 * s, 0.06 * s]], '#7d6347', { sides: 5 })
  const crown: [number, number, number, number, string][] = [[-0.5, 1.5, 0.15, 0.62, '#8c9d5e'], [0.5, 1.5, -0.25, 0.64, '#7f9254'], [0.1, 1.45, 0.55, 0.58, '#97a86a'], [-0.05, 1.95, -0.05, 0.7, '#a3b277']]
  crown.forEach(([dx, y, dz, r, c], i) => leafy(g, x + dx * s, y * s, z + dz * s, r * s, r * 0.72 * s, r * s, c, 1, i === 3 ? 1 : 0))
}

/** A water jar: a round belly, a narrow neck, two handles. */
const jar = (g: Geo, x: number, z: number, s = 1, color: string = '#b9693f') => {
  const ring = (y: number, r: number): [number, number, number, number, number] => [x, 0.06 + y * s, z, r * s, r * s]
  loft(g, [ring(0, 0.13), ring(0.22, 0.3), ring(0.42, 0.32), ring(0.6, 0.2), ring(0.7, 0.1), ring(0.8, 0.12), ring(0.86, 0.17)], [color, color, '#d98a55', color, color, '#d98a55'], { sides: 10 })
  for (const k of [-1, 1]) g.box(x + k * 0.2 * s, 0.06 + 0.56 * s, z, 0.05 * s, 0.24 * s, 0.06 * s, color, { rz: k * 0.5, jitter: 0 })
}
/** A sack of grain, tied at the neck. */
const sack = (g: Geo, x: number, z: number, ry = 0) => {
  const lean = Math.sin(ry * 3 + x) * 0.06
  loft(g, [[x, 0.04, z, 0.3, 0.26], [x, 0.24, z, 0.36, 0.31], [x + lean, 0.48, z, 0.27, 0.24], [x + lean, 0.6, z, 0.09, 0.09], [x + lean * 1.5, 0.74, z, 0.17, 0.14]], ['#c9b283', '#dcc89c', '#e4d2aa', '#c9b283'], { sides: 9 })
}
/** A log lying along x (or turned by ry). */
const log = (g: Geo, x: number, y: number, z: number, len: number, r = 0.16, ry = 0) => g.cyl(x, y - len / 2 + r, z, r, r, len, C.wood, 6, { rz: Math.PI / 2, ry })
/** A stack of bricks. */
function bricks(g: Geo, x: number, z: number, rows = 3, cols = 3, ry = 0) {
  const c = Math.cos(ry)
  const s = Math.sin(ry)
  for (let r = 0; r < rows; r++) {
    for (let k = 0; k < cols; k++) {
      const lx = (k - (cols - 1) / 2) * 0.46 + (r % 2 ? 0.12 : 0)
      g.box(x + lx * c, 0.1 + r * 0.22, z - lx * s, 0.42, 0.2, 0.62, r % 2 ? '#b8683f' : '#c47a4a', { ry, jitter: 0.08 })
    }
  }
}
/** A post-and-rail fence along a straight line from (ax, az) to (bx, bz). */
function rails(g: Geo, ax: number, az: number, bx: number, bz: number, h = 1, every = 1.1) {
  const len = Math.hypot(bx - ax, bz - az)
  const ry = -Math.atan2(bz - az, bx - ax)
  const n = Math.max(1, Math.round(len / every))
  for (let i = 0; i <= n; i++) g.box(ax + ((bx - ax) * i) / n, 0, az + ((bz - az) * i) / n, 0.14, h, 0.14, C.wood, { ry, jitter: 0.1 })
  for (const y of [h * 0.45, h * 0.85]) g.box((ax + bx) / 2, y, (az + bz) / 2, len, 0.1, 0.08, C.woodDark, { ry, jitter: 0.04 })
}
/** A ring of rough stones (a dry-stone wall), radius r, height h, with a gap round angle `gapAt` (0 = +z). */
function stoneRing(g: Geo, r: number, h: number, gapAt = 0, gap = 0.5, rand: () => number = Math.random) {
  const n = Math.round(r * 5)
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2
    let d = Math.abs(a - gapAt)
    d = Math.min(d, Math.PI * 2 - d)
    if (d < gap) continue
    const w = ((Math.PI * 2 * r) / n) * 1.05
    g.box(Math.sin(a) * r, 0, Math.cos(a) * r, w, h * (0.85 + rand() * 0.3), 0.55, rand() < 0.5 ? C.lime : C.limeDark, { ry: a, jitter: 0.1 })
  }
}

// ── The house: tent → mud-brick → stone house → courtyard house → two storeys → villa → house of cedar ──
//
// The city draws up to 400 of these, so the small things are cheap: a window,
// a shutter, a stripe or a rug on a roof is a flat panel (two triangles) held
// a little off what is behind it, never a hole in the wall.

const PLANE = new PlaneGeometry(1, 1)
/** Brighter than 1, like the Temple's gold (buildings.ts), so it shines under the tone mapping. */
const GILT = new Color().setRGB(1.6, 0.92, 0.22)
/** A forge's embers: glowing orange, brighter than 1. */
const EMBER = new Color().setRGB(2.4, 0.9, 0.18)
const STRAW = '#d9c283'
const PAVING = '#c98f66'
const PURPLE = '#7a3a8c'

/** A wall facing +z turned by ry: which way is out, and which way runs along it ([out x, out z, along x, along z]). */
const wallDirs = (ry: number): [number, number, number, number] => [Math.sin(ry), Math.cos(ry), Math.cos(ry), -Math.sin(ry)]

/** A flat panel, seen from its front only: it stands on (x, y, z) facing +z, turned by ry (and leaning by rx about its middle). */
function panel(g: Geo, x: number, y: number, z: number, w: number, h: number, color: string, o: PartOpts = {}) {
  g.add(PLANE, place(x, y + h / 2, z, o).multiply(new Matrix4().makeScale(w, h, 1)), color, o.jitter ?? 0)
}

/** A flat panel lying face up, its middle at (x, y, z): a cloth or a rug spread out on a roof. */
function lying(g: Geo, x: number, y: number, z: number, w: number, d: number, color: string, ry = 0) {
  g.add(PLANE, place(x, y, z, { ry, rx: -Math.PI / 2 }).multiply(new Matrix4().makeScale(w, d, 1)), color, 0.05)
}

/** A rug spread out on a roof (y = the roof's top), with a stripe near each end. */
function rugFlat(g: Geo, x: number, y: number, z: number, w: number, d: number, color: string, stripe: string, ry = 0) {
  lying(g, x, y + 0.04, z, w, d, color, ry)
  for (const k of [-0.32, 0.32]) lying(g, x + Math.cos(ry) * k * w, y + 0.08, z - Math.sin(ry) * k * w, w * 0.12, d, stripe, ry)
}

interface WinOpts {
  w?: number
  h?: number
  /** Wooden shutters folded back against the wall, in this colour. */
  shutters?: string
  /** A lattice across the opening, in this colour. */
  lattice?: string
  /** A sill under it, in this colour. */
  sill?: string
}

/** A small deep-set window: (x, z) on the wall's face, y its foot; the wall faces +z turned by ry. */
function win(g: Geo, x: number, y: number, z: number, ry = 0, o: WinOpts = {}) {
  const w = o.w ?? 0.5
  const h = o.h ?? 0.62
  const [ox, oz, ax, az] = wallDirs(ry)
  panel(g, x + ox * 0.05, y, z + oz * 0.05, w, h, C.dark, { ry })
  if (o.sill) g.box(x + ox * 0.05, y - 0.11, z + oz * 0.05, w + 0.3, 0.11, 0.22, o.sill, { ry, jitter: 0 })
  if (o.shutters) {
    for (const k of [-1, 1]) {
      const d = k * (w * 0.76 + 0.02)
      panel(g, x + ox * 0.09 + ax * d, y - 0.02, z + oz * 0.09 + az * d, w * 0.5, h + 0.04, o.shutters, { ry, jitter: 0.1 })
    }
  }
  if (o.lattice) {
    for (const k of [-1, 1]) panel(g, x + ox * 0.09 + (ax * k * w) / 6, y, z + oz * 0.09 + (az * k * w) / 6, 0.05, h, o.lattice, { ry })
    panel(g, x + ox * 0.09, y + h / 2 - 0.025, z + oz * 0.09, w, 0.05, o.lattice, { ry })
  }
}

/** A house door in a wall facing +z at z: a frame, the dark doorway, a wooden leaf standing half open and a lintel. */
function houseDoor(g: Geo, x: number, z: number, o: { w?: number; h?: number; frame?: string; leaf?: string; lintel?: string } = {}) {
  const w = o.w ?? 0.9
  const h = o.h ?? 1.8
  g.box(x, 0, z + 0.03, w + 0.3, h + 0.2, 0.06, o.frame ?? C.woodDark, { jitter: 0 })
  panel(g, x, 0.14, z + 0.1, w, h - 0.14, C.dark)
  panel(g, x - w * 0.2, 0.14, z + 0.14, w * 0.6, h - 0.14, o.leaf ?? C.wood, { jitter: 0.06 })
  g.box(x, h + 0.08, z + 0.06, w + 0.55, 0.2, 0.24, o.lintel ?? C.wood, { jitter: 0 })
}

/**
 * A cloth awning on a wall facing +z turned by ry: the middle of its back
 * edge is at (x, y, z); it reaches d out and drops by `drop` (0 = a flat
 * shade). Stripes run down it.
 */
function awning(g: Geo, x: number, y: number, z: number, w: number, d: number, drop: number, color: string, o: { ry?: number; stripe?: string; n?: number } = {}) {
  const ry = o.ry ?? 0
  const [ox, oz] = wallDirs(ry)
  const cx = x + (ox * d) / 2
  const cz = z + (oz * d) / 2
  g.slope(cx, y - drop, cz, w, drop, d, 0.06, color, { ry, jitter: 0.04 })
  if (!o.stripe) return
  const n = o.n ?? 3
  const len = Math.hypot(drop, d)
  const base = place(cx, y - drop / 2, cz, { ry }).multiply(new Matrix4().makeRotationX(Math.atan2(drop, d)))
  for (let i = 0; i < n; i++) {
    const m = base
      .clone()
      .multiply(new Matrix4().makeTranslation(((i + 0.5) / n - 0.5) * w, 0.07, 0))
      .multiply(new Matrix4().makeRotationX(-Math.PI / 2))
      .multiply(new Matrix4().makeScale(w / (2 * n), len, 1))
    g.add(PLANE, m, o.stripe, 0)
  }
}

/** A rug hung over a parapet to air: (x, z) the parapet's middle, `top` its top edge; it faces +z turned by ry. */
function rug(g: Geo, x: number, top: number, z: number, w: number, color: string, stripe: string, ry = 0) {
  g.box(x, top - 0.5, z, w, 0.54, 0.32, color, { ry, jitter: 0.04 })
  const [ox, oz, ax, az] = wallDirs(ry)
  for (const k of [-0.3, 0.3]) panel(g, x + ox * 0.2 + ax * k * w, top - 0.5, z + oz * 0.2 + az * k * w, w * 0.14, 0.54, stripe, { ry })
}

/** A storage jar on a roof or in a corner (cheaper than `jar`). */
const pot = (g: Geo, x: number, y: number, z: number, s = 1, color: string = C.mud) => g.cyl(x, y, z, 0.13 * s, 0.24 * s, 0.52 * s, color, 5)

/** A reed mat rolled up. */
const matRoll = (g: Geo, x: number, y: number, z: number, len = 1.3, ry = 0) => g.box(x, y, z, len, 0.26, 0.28, STRAW, { ry, jitter: 0.05 })

/** A ladder against a wall facing +z turned by ry: its top at (x, y + hgt, z), its feet `foot` out from there. */
function ladder(g: Geo, x: number, y: number, z: number, hgt: number, foot: number, ry = 0) {
  const [ox, oz, ax, az] = wallDirs(ry)
  const lean = -Math.atan2(foot, hgt)
  const len = Math.hypot(foot, hgt)
  for (const k of [-0.2, 0.2]) g.box(x + (ox * foot) / 2 + ax * k, y + hgt / 2 - len / 2, z + (oz * foot) / 2 + az * k, 0.07, len, 0.07, C.wood, { ry, rx: lean, jitter: 0 })
  for (let i = 1; i <= 4; i++) {
    const d = foot * (1 - i / 5) + 0.06
    panel(g, x + ox * d, y + (hgt * i) / 5 - 0.035, z + oz * d, 0.4, 0.07, C.woodDark, { ry, rx: lean })
  }
}

/** Stone steps rising towards −z, from zLow up to zHigh: w wide, open on the −x side (and on +x with `both`). */
function stairs(g: Geo, x: number, y: number, zLow: number, zHigh: number, w: number, rise: number, n: number, color: string, both = false) {
  const xl = x - w / 2
  const xr = x + w / 2
  const t: number[] = []
  for (let i = 0; i < n; i++) {
    const z0 = zLow + ((zHigh - zLow) * i) / n
    const z1 = zLow + ((zHigh - zLow) * (i + 1)) / n
    const y0 = y + (rise * i) / n
    const y1 = y + (rise * (i + 1)) / n
    // The riser, the tread, then the side from the ground up to the tread.
    t.push(xl, y0, z0, xr, y0, z0, xr, y1, z0, xl, y0, z0, xr, y1, z0, xl, y1, z0)
    t.push(xl, y1, z0, xr, y1, z0, xr, y1, z1, xl, y1, z0, xr, y1, z1, xl, y1, z1)
    t.push(xl, y, z1, xl, y, z0, xl, y1, z0, xl, y, z1, xl, y1, z0, xl, y1, z1)
    if (both) t.push(xr, y, z0, xr, y, z1, xr, y1, z1, xr, y, z0, xr, y1, z1, xr, y1, z0)
  }
  const top = y + rise
  t.push(xr, y, zHigh, xl, y, zHigh, xl, top, zHigh, xr, y, zHigh, xl, top, zHigh, xr, top, zHigh)
  g.tris(t, color)
}

const post = (g: Geo, x: number, y: number, z: number, h: number, color: string = C.wood) => g.box(x, y, z, 0.1, h, 0.1, color, { jitter: 0 })

function tent(g: Geo) {
  plate(g, 6.2)
  g.prism(0, 0.1, -0.2, 4.4, 2.3, 3.6, C.goatHair)
  g.prism(0, 0.1, -0.2, 4.0, 2.36, 3.7, '#5a443a', { jitter: 0.02 })
  // Woven bands over the ridge.
  g.prism(0, 0.1, -0.2, 0.55, 2.42, 3.8, C.madder, { jitter: 0.02 })
  for (const x of [-1.3, 1.3]) g.prism(x, 0.1, -0.2, 0.26, 2.42, 3.8, C.cream, { jitter: 0.02 })
  // The doorway under a flap held up on two poles.
  g.box(0, 0.1, 1.62, 1.5, 1.3, 0.05, C.dark, { jitter: 0 })
  awning(g, 0, 1.42, 0.6, 2.0, 1.75, -0.08, C.saffron, { stripe: C.madder, n: 2 })
  for (const x of [-0.9, 0.9]) g.cyl(x, 0.1, 2.25, 0.05, 0.05, 1.38, C.wood, 4)
  // A fire ring, a water jar, a rug to sit on and a pack.
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    g.box(2.05 + Math.cos(a) * 0.45, 0.12, 2.2 + Math.sin(a) * 0.45, 0.25, 0.2, 0.25, C.limeDark)
  }
  g.cyl(-2.55, 0.12, 1.7, 0.28, 0.22, 0.7, C.mud, 7)
  rugFlat(g, -1.75, 0.14, 2.45, 1.5, 0.85, C.madder, C.cream, 0.12)
  g.box(2.6, 0.12, 0.5, 0.5, 0.42, 0.8, '#c9b07a', { ry: 0.2 })
}

function mudBrick(g: Geo) {
  plate(g, 6.4)
  g.box(0, 0.1, -0.3, 4.2, 2.7, 3.8, C.mud)
  g.box(0, 2.8, -0.3, 4.5, 0.3, 4.1, C.mudDark)
  for (const x of [-1.6, -0.55, 0.55, 1.6]) g.box(x, 2.82, 1.75, 0.16, 0.16, 0.5, C.woodDark, { jitter: 0 })
  houseDoor(g, -0.6, 1.6, { w: 0.85, h: 1.7 })
  win(g, 1.1, 1.45, 1.6, 0, { w: 0.5, h: 0.5, shutters: C.wood, sill: C.woodDark })
  win(g, -2.1, 1.5, -0.6, -Math.PI / 2, { h: 0.5 })
  win(g, 0.7, 1.5, -2.2, Math.PI, { h: 0.5 })
  // A cloth shade over the door, hung from the roof beams.
  awning(g, -0.6, 2.62, 1.6, 1.8, 1.25, 0.5, C.ochre, { stripe: C.cream, n: 3 })
  // The roof is the family's second room: a ladder up, a mat, cloth drying.
  ladder(g, 2.3, 0.14, -1.1, 3.1, 0.8, Math.PI / 2)
  matRoll(g, -1.1, 3.1, -1.5, 1.3, 0.3)
  lying(g, 0.7, 3.14, -0.7, 1.5, 0.95, C.indigo, 0.1)
  lying(g, -0.9, 3.14, 0.5, 1.0, 0.7, C.cream, -0.2)
  g.cyl(1.9, 0.12, 2.4, 0.3, 0.24, 0.75, C.mudDark, 7)
  g.box(-2.1, 0.12, 2.3, 1.2, 0.5, 0.7, '#c9b07a')
}

function stoneHouse(g: Geo) {
  plate(g, 7)
  g.box(0, 0.1, -0.4, 5, 3.2, 4.4, C.lime)
  flatRoof(g, 0, 3.3, -0.4, 5, 4.4)
  houseDoor(g, -0.9, 1.8, { frame: C.limeDark })
  win(g, 1.1, 1.7, 1.8, 0, { shutters: C.wood, sill: C.limeLight })
  win(g, 2.5, 1.7, -0.4, Math.PI / 2, { shutters: C.wood })
  for (const x of [-1.2, 1.2]) win(g, x, 1.8, -2.6, Math.PI)
  // Outside steps up to the roof.
  stairs(g, -2.95, 0.1, 1.5, -2.2, 0.9, 3.4, 5, C.limeDark)
  // A striped shade over the door on two posts.
  awning(g, -0.9, 2.75, 1.8, 1.9, 1.3, 0.4, C.indigo, { stripe: C.cream, n: 3 })
  for (const x of [-1.75, -0.05]) post(g, x, 0.12, 3.02, 2.24)
  // On the roof: a rug airing over the parapet, a mat, a cloth.
  rug(g, 1.2, 4.05, 1.8, 1.3, C.madder, C.cream)
  matRoll(g, 1.0, 3.6, -1.6, 1.4, -0.3)
  lying(g, -0.6, 3.64, -0.6, 1.5, 1.0, C.saffron, 0.15)
  g.cyl(1.9, 0.12, 2.6, 0.32, 0.25, 0.8, C.mud, 7)
}

interface CourtOpts {
  size: number
  wall: string
  /** The flat roofs' floor. */
  roof: string
  /** The two cloth colours of the house (awnings and rugs), and the shutters' colour. */
  a: string
  b: string
  shutter: string
  storey?: boolean
  upper?: boolean
  cedar?: boolean
  /** A guest room on the top roof (house 8). */
  guest?: boolean
  /** A gatehouse over the court gate, the elder's bench beside it (9). */
  gatehouse?: boolean
  /** The steward's tower on the back rooms (10). */
  tower?: boolean
  /** Hewn stone: course lines and cedar beam ends (11). */
  ashlar?: boolean
  /** Solomon's house: a garden pool in the court, gold everywhere (12). */
  garden?: boolean
}

/** Course lines of hewn stone on a wall facing +z turned by ry: (x, z) its face's middle, w wide, from y0 to y1. */
function courses(g: Geo, x: number, z: number, w: number, y0: number, y1: number, ry = 0) {
  const [ox, oz] = wallDirs(ry)
  for (let y = y0 + 0.62; y < y1 - 0.2; y += 0.62) panel(g, x + ox * 0.03, y, z + oz * 0.03, w, 0.06, '#a8844f', { ry })
}

/** The courtyard house and every level above it share this plan: rooms at the back and left, a walled court in front. */
function courtyard(g: Geo, o: CourtOpts) {
  const s = o.size
  const h = s / 2 - 0.3
  plate(g, s, '#d4b27c')
  // Back rooms (their front at zf) and the left wing (its court side at xw).
  const backD = s * 0.38
  const bz = -h + backD / 2
  const zf = bz + backD / 2
  const wingW = s * 0.3
  const wx = -h + wingW / 2
  const xw = wx + wingW / 2
  const wz = (zf + h) / 2
  const wd = h - zf
  /** The court's right side: the court wall, or the house of cedar's right wing. */
  const xr = o.cedar ? -xw : h - 0.24
  const trim = o.garden ? C.gold : o.cedar ? C.cedar : C.lime
  const timber = o.cedar ? C.cedar : C.woodDark
  const sh = { shutters: o.shutter }
  g.box(0, 0.1, bz, s - 0.6, 3.3, backD, o.wall)
  g.box(wx, 0.1, wz, wingW, 3.0, wd, o.wall)
  if (o.cedar) g.box(-wx, 0.1, wz, wingW, 3.0, wd, o.wall)
  else g.box(h - 0.12, 0.1, wz, 0.24, 1.7, wd, o.wall)
  // The court's front wall and its gate, the leaves swung in.
  const gx = o.cedar ? 0 : (xw + xr) / 2 + 0.3
  const gh = o.cedar ? 0.75 : 0.6
  const fr = o.cedar ? xr : h
  g.box((xw + gx - gh) / 2, 0.1, h - 0.12, gx - gh - xw, 1.7, 0.24, o.wall)
  g.box((gx + gh + fr) / 2, 0.1, h - 0.12, fr - gx - gh, 1.7, 0.24, o.wall)
  if (o.gatehouse) {
    // Two towers and a room over the passage; the elders sit on the bench outside (Ruth 4:1).
    for (const k of [-1, 1]) g.box(k * (gh + 0.45), 0.1, h - 0.12, 0.9, 3.5, 1.1, o.wall)
    g.box(0, 2.1, h - 0.12, 2 * gh + 1.8, 1.2, 1.1, o.wall)
    g.box(0, 3.3, h - 0.12, 2 * gh + 2.0, 0.22, 1.3, trim)
    for (const x of [-1.35, -0.45, 0.45, 1.35]) g.box(x, 3.52, h + 0.32, 0.45, 0.4, 0.22, trim)
    win(g, 0, 2.45, h + 0.43, 0, { w: 0.7, h: 0.45, lattice: timber })
    if (o.garden) panel(g, 0, 3.08, h + 0.45, 2 * gh + 1.9, 0.12, C.gold)
    g.box(-wx, 0.12, h + 0.2, 2.0, 0.45, 0.36, C.limeLight)
    awning(g, -wx, 2.55, h, 2.3, 0.75, 0.35, o.b, { stripe: C.cream, n: 3 })
  } else g.box(gx, 1.8, h - 0.12, 2 * gh + 0.5, 0.25, 0.3, timber, { jitter: 0 })
  const swing = 1.1
  const leaf = (k: 1 | -1, len: number) =>
    g.box(gx - k * gh + (k * Math.cos(swing) * len) / 2, 0.14, h - 0.14 - (Math.sin(swing) * len) / 2, len, 1.5, 0.08, o.cedar ? C.cedar : C.wood, { ry: k * swing, jitter: 0.05 })
  leaf(1, o.cedar ? 0.74 : 1.15)
  if (o.cedar) {
    leaf(-1, 0.74)
    panel(g, gx, 1.87, h + 0.07, 2 * gh + 0.3, 0.1, C.gold)
  }
  // Doors and windows on the court, and windows to the street and the back.
  const dx = o.cedar ? 0 : 0.6
  houseDoor(g, dx, zf, { h: 1.9, frame: timber, leaf: o.cedar ? C.cedar : C.wood, lintel: o.cedar ? C.gold : C.wood })
  win(g, Math.max(xw + 0.45, dx - 1.5), 1.9, zf, 0, { lattice: timber })
  win(g, o.cedar ? 0.93 : 2.0, 1.9, zf, 0, { lattice: timber })
  win(g, xw, 1.6, h - 1.4, Math.PI / 2, sh)
  win(g, wx, 1.7, h, 0, { ...sh, sill: C.limeLight })
  for (const z of [wz - 0.9, wz + 0.9]) win(g, -h, 1.8, z, -Math.PI / 2)
  for (const x of [-2.2, 0, 2.2]) win(g, x, 1.9, -h, Math.PI)
  if (o.cedar) {
    win(g, -wx, 1.7, h, 0, { ...sh, sill: C.limeLight })
    win(g, -xw, 1.6, h - 1.4, -Math.PI / 2, sh)
    for (const z of [wz - 0.9, wz + 0.9]) win(g, h, 1.8, z, Math.PI / 2)
  } else win(g, h, 1.9, bz, Math.PI / 2, sh)
  // Flat roofs: the back rooms', and each wing's a step lower.
  flatRoof(g, 0, 3.4, bz, s - 0.6, backD, o.roof, trim)
  const wingRoof = (k: 1 | -1, parapet: boolean) => {
    g.box(k * wx, 3.1, wz, wingW + 0.2, 0.3, wd + 0.2, o.roof)
    g.box(k * wx, 3.4, h, wingW + 0.2, 0.4, 0.22, trim)
    if (!parapet) return
    g.box(-k * h, 3.4, wz, 0.22, 0.4, wd + 0.2, trim)
    g.box(k * xw, 3.4, wz, 0.22, 0.4, wd + 0.2, trim)
  }
  wingRoof(1, !o.upper)
  if (o.cedar) wingRoof(-1, true)
  rug(g, wx, 3.8, h, 1.2, o.b, C.cream)
  // The court: a tree, a cistern, a jar, and steps up to the roof.
  if (o.garden) {
    // A pool with a marble rim, cypresses at its corners, flowers.
    g.box(0, 0.12, 2.25, 2.3, 0.3, 1.7, C.marble, { jitter: 0 })
    lying(g, 0, 0.44, 2.25, 1.9, 1.3, C.water)
    for (const k of [-1, 1]) {
      g.cone(k * 1.05, 0.12, 3.45, 0.38, 2.6, C.cypress, 6)
      blob(g, k * 1.05, 0.3, 1.0, 0.36, 0.26, 0.36, '#6f9a3c', k)
      blob(g, k * 1.05, 0.5, 1.0, 0.2, 0.12, 0.2, k > 0 ? '#d65a8a' : C.saffron, k)
    }
  } else {
    olive(g, o.cedar ? 0.45 : 1.3, o.cedar ? 1.8 : 1.6, o.cedar ? 1.0 : 0.9)
    g.cyl(-0.4, 0.12, 2.0, 0.5, 0.55, 0.45, C.limeDark, 7)
    pot(g, o.cedar ? -1.05 : xr - 0.4, 0.12, h - 0.65, 1.3)
  }
  if (!o.cedar) stairs(g, xr - 0.4, 0.1, zf + 3.0, zf, 0.8, 3.3, 5, C.limeDark, true)
  if (!o.upper) {
    // A cloth shade over the door, and washing spread out on the wing's roof.
    awning(g, dx, 2.75, zf, 1.9, 1.2, 0.35, o.a, { stripe: C.cream, n: 3 })
    for (const x of [dx - 0.86, dx + 0.86]) post(g, x, 0.12, zf + 1.12, 2.26)
    lying(g, wx - 0.1, 3.44, wz - 0.7, 1.2, 0.8, C.cream, 0.2)
    lying(g, wx + 0.15, 3.44, wz + 0.8, 1.0, 0.7, o.a, -0.3)
  }
  if (!o.storey) {
    rugFlat(g, 1.2, 3.7, bz, 1.7, 1.1, o.b, C.cream, 0.1)
    matRoll(g, -1.2, 3.7, bz - 0.3, 1.4, 0.4)
    pot(g, 2.7, 3.7, bz + 0.6)
  }
  if (o.storey) {
    // A second storey on the back rooms, with a shaded roof terrace beside it.
    const ux = -s * 0.16
    const uw = s * 0.55
    const ud = backD - 0.2
    const zu = bz + ud / 2
    g.box(ux, 3.4, bz, uw, 2.8, ud, o.wall)
    flatRoof(g, ux, 6.2, bz, uw, ud, o.roof, trim)
    // Its windows on the court, clear of the upper room.
    const cu = o.upper ? (xw + ux + uw / 2) / 2 : ux
    const gap = o.upper ? 0.6 : 0.9
    for (const k of [-1, 1]) win(g, cu + k * gap, 4.6, zu, 0, { ...sh, sill: o.cedar ? C.gold : C.limeLight })
    for (const x of [ux - 1.0, ux + 1.0]) win(g, x, 4.6, bz - ud / 2, Math.PI)
    win(g, ux - uw / 2, 4.6, bz, -Math.PI / 2)
    rug(g, cu, 6.95, zu, 0.7, o.b, C.cream)
    const tx = (ux + uw / 2 + h) / 2
    if (o.tower) {
      // The steward's tower on the back rooms, keeping watch over the house.
      const tw = h - (ux + uw / 2) - 0.1
      g.box(tx, 3.7, bz - 0.1, tw, 4.5, 2.4, o.wall)
      flatRoof(g, tx, 8.2, bz - 0.1, tw, 2.4, o.roof, trim)
      for (const x of [tx - tw / 2 + 0.25, tx + tw / 2 - 0.25]) g.box(x, 8.95, bz + 1.15, 0.4, 0.4, 0.2, trim)
      win(g, tx, 6.4, bz + 1.1, 0, { w: 0.45, h: 0.7, shutters: o.shutter })
      win(g, h, 6.4, bz - 0.1, Math.PI / 2, { w: 0.45, h: 0.7 })
      if (o.ashlar) {
        courses(g, tx, bz + 1.1, tw, 3.7, 8.2)
        courses(g, h, bz - 0.1, 2.4, 3.7, 8.2, Math.PI / 2)
      }
      if (o.garden) {
        // A gilded dome on the tower.
        g.cyl(tx, 8.5, bz - 0.1, 0.8, 0.9, 0.4, C.marble, 8)
        g.cone(tx, 8.9, bz - 0.1, 0.85, 1.1, GILT, 8, { jitter: 0 })
      } else {
        g.box(tx, 8.5, bz - 0.1, 0.08, 1.8, 0.08, C.woodDark, { jitter: 0 })
        g.box(tx + 0.42, 9.6, bz - 0.1, 0.75, 0.6, 0.04, o.a, { jitter: 0.03 })
      }
    } else {
      for (const [px, pz] of [[-0.9, -0.8], [0.9, -0.8], [-0.9, 0.8], [0.9, 0.8]]) g.box(tx + px, 3.7, bz + pz, 0.12, 1.7, 0.12, timber, { jitter: 0 })
      awning(g, tx, 5.45, bz - 1.0, 2.2, 2.0, 0, o.a, { stripe: C.cream, n: 3 })
      pot(g, tx + 0.7, 3.7, zf - 0.4, 1.1)
      blob(g, tx + 0.7, 4.5, zf - 0.4, 0.34, 0.32, 0.34, C.green)
    }
    if (o.guest) {
      // The guest room on the top roof (2 Kings 4:10), its door under a shade.
      const gz = bz - 0.35
      const gw = 2.4
      g.box(ux - 0.6, 6.5, gz, gw, 2.0, 2.0, o.wall)
      g.box(ux - 0.6, 8.5, gz, gw + 0.3, 0.25, 2.3, o.roof)
      g.box(ux - 0.6, 8.75, gz + 1.08, gw + 0.3, 0.3, 0.16, trim)
      houseDoor(g, ux - 0.95, gz + 1.0, { w: 0.7, h: 1.5, frame: timber, leaf: o.cedar ? C.cedar : C.wood, lintel: timber })
      win(g, ux + 0.1, 7.4, gz + 1.0, 0, { w: 0.45, h: 0.5, lattice: timber })
      win(g, ux - 0.6 - gw / 2, 7.4, gz, -Math.PI / 2, { w: 0.45, h: 0.5 })
      awning(g, ux - 0.6, 8.3, gz + 1.0, gw, 1.0, 0.35, o.a, { stripe: C.cream, n: 3 })
      if (o.ashlar) courses(g, ux - 0.6, gz + 1.0, gw, 6.5, 8.5)
      if (o.garden) panel(g, ux - 0.6, 8.8, gz + 1.18, gw + 0.3, 0.1, C.gold)
      pot(g, ux + 1.2, 6.5, bz + 0.9, 1.1)
      blob(g, ux + 1.2, 7.3, bz + 0.9, 0.34, 0.32, 0.34, C.green)
    } else {
      // On the top roof: a rug, a mat, a jar.
      rugFlat(g, ux + 0.7, 6.5, bz, 1.6, 1.0, o.cedar ? C.blue : C.green, C.cream, 0.12)
      matRoll(g, ux - 1.0, 6.5, bz + 0.2, 1.3, 1.2)
      pot(g, ux - uw / 2 + 0.6, 6.5, bz - 0.5)
    }
    if (o.cedar) g.box(ux, 6.55, zu + 0.1, uw, 0.18, 0.1, C.gold, { jitter: 0 })
    if (o.ashlar) courses(g, ux, zu, uw, 3.4, 6.2)
  }
  if (o.upper) {
    // The upper room (aliyah) over the wing, with a little colonnade in the court.
    const rz = wz - 0.2
    const rd = wd - 0.6
    g.box(wx, 3.4, rz, wingW, 2.3, rd, o.wall)
    flatRoof(g, wx, 5.7, rz, wingW, rd, o.roof, trim)
    win(g, xw, 4.4, wz, Math.PI / 2, sh)
    win(g, wx, 4.3, rz + rd / 2, 0, { lattice: timber, sill: o.cedar ? C.gold : C.limeLight })
    for (const z of [wz - 0.8, wz + 0.6]) win(g, -h, 4.4, z, -Math.PI / 2)
    rugFlat(g, wx, 6.0, rz, 1.3, 0.9, o.a, C.cream, Math.PI / 2 + 0.1)
    if (o.cedar) g.box(wx, 6.05, rz + rd / 2 + 0.1, wingW, 0.18, 0.1, C.gold, { jitter: 0 })
    if (o.ashlar) courses(g, wx, rz + rd / 2, wingW, 3.4, 5.7)
    const c0 = xw
    const c1 = o.cedar ? xr : xr - 0.9
    for (const x of [c0 + 0.2, c1 - 0.2]) g.cyl(x, 0.12, zf + 0.95, 0.18, 0.2, 3.05, C.marble, 6)
    g.box((c0 + c1) / 2, 3.17, zf + 0.95, c1 - c0, 0.16, 0.2, timber, { jitter: 0 })
    if (o.cedar) {
      // A cedar roof on the colonnade, edged with gold.
      g.box((c0 + c1) / 2, 3.33, zf + 0.6, c1 - c0, 0.2, 1.2, C.cedar)
      g.box((c0 + c1) / 2, 3.36, zf + 1.2, c1 - c0, 0.14, 0.08, C.gold, { jitter: 0 })
    } else awning(g, (c0 + c1) / 2, 3.62, zf, c1 - c0, 1.25, 0.3, C.tile, { stripe: '#cf7a52', n: 6 })
  }
  if (o.cedar) {
    // The right wing's roof: a blue shade and a rug.
    awning(g, -wx, 4.9, wz - 1.0, 1.7, 1.8, 0, C.blue, { stripe: C.gold, n: 2 })
    for (const [px, pz] of [[-0.75, 0.1], [0.75, 0.1], [-0.75, 1.7], [0.75, 1.7]]) post(g, -wx + px, 3.4, wz - 1.0 + pz, 1.47, C.cedar)
    rug(g, -wx, 3.8, h, 1.2, C.red, C.gold)
  }
  if (o.ashlar) {
    // Both wings in hewn courses, cedar beam ends under their roofs.
    for (const k of [1, -1]) {
      courses(g, k * wx, h, wingW, 0.1, 3.1)
      courses(g, -k * h, wz, wd, 0.1, 3.1, (-k * Math.PI) / 2)
      for (let i = 0; i < 4; i++) panel(g, k * wx - wingW / 2 + 0.35 + i * ((wingW - 0.7) / 3), 2.75, h + 0.06, 0.2, 0.2, C.cedar)
    }
  }
}

/** Yard size of each house level 1…12 (the city's foundations and fence rings follow it; past 8.8 they would leave the lot). */
export const HOUSE_YARD = [6.2, 6.4, 7, 7.4, 7.6, 8, 8.4, 8.6, 8.8, 8.8, 8.8, 8.8]

const HEWN = '#e6c98f'
const HOUSE: ((g: Geo) => void)[] = [
  tent,
  mudBrick,
  stoneHouse,
  (g) => courtyard(g, { size: 7.4, wall: C.lime, roof: C.roof, a: C.madder, b: C.saffron, shutter: C.wood }),
  (g) => courtyard(g, { size: 7.6, wall: C.limeLight, roof: '#dcc59a', a: C.indigo, b: C.madder, shutter: C.wood, storey: true }),
  (g) => courtyard(g, { size: 8, wall: C.plaster, roof: PAVING, a: C.saffron, b: C.indigo, shutter: C.green, storey: true, upper: true }),
  (g) => courtyard(g, { size: 8.4, wall: C.marble, roof: C.cream, a: C.red, b: C.blue, shutter: C.cedar, storey: true, upper: true, cedar: true }),
  (g) => courtyard(g, { size: 8.6, wall: C.plaster, roof: PAVING, a: C.madder, b: C.saffron, shutter: C.blue, storey: true, upper: true, cedar: true, guest: true }),
  (g) => courtyard(g, { size: 8.8, wall: C.limeLight, roof: C.roof, a: C.indigo, b: C.red, shutter: C.cedar, storey: true, upper: true, cedar: true, guest: true, gatehouse: true }),
  (g) => courtyard(g, { size: 8.8, wall: C.plaster, roof: C.cream, a: C.green, b: C.saffron, shutter: C.cedar, storey: true, upper: true, cedar: true, guest: true, gatehouse: true, tower: true }),
  (g) => courtyard(g, { size: 8.8, wall: HEWN, roof: C.cream, a: C.blue, b: C.madder, shutter: C.cedar, storey: true, upper: true, cedar: true, guest: true, gatehouse: true, tower: true, ashlar: true }),
  (g) => courtyard(g, { size: 8.8, wall: C.marble, roof: C.cream, a: PURPLE, b: C.blue, shutter: C.cedar, storey: true, upper: true, cedar: true, guest: true, gatehouse: true, tower: true, ashlar: true, garden: true }),
]

/** Draws house level 1…12 into g (the city adds its foundation first). */
export function drawHouse(g: Geo, level: number) {
  HOUSE[Math.min(HOUSE.length, Math.max(1, level)) - 1](g)
}

// ── The well: dug pit → stone-lined → pulley and trough → covered with a cistern → cistern with channels ──

/** My Home's own house, finished with what the city's hundreds of houses can't afford: climbing vines, tubs of flowers, a lamp and a woodpile. */
function dressHouse(g: Geo, level: number) {
  if (level === 1) {
    // Guy ropes and pegs, and the goats' milk hanging to churn.
    for (const [x, z, k] of [[-2.1, 1.7, -1], [2.1, 1.7, 1], [-2.1, -2.1, -1], [2.1, -2.1, 1]] as const) g.box(x + k * 0.45, 0.2, z, 0.03, 1.3, 0.03, C.cream, { rz: k * 0.95, jitter: 0 })
    jar(g, -2.4, 0.9, 0.9)
    sack(g, 2.4, 0.4)
    return
  }
  if (level === 2) return
  // Where the front corners are: the stone house's own, then the courtyard house's wings.
  const size = [7.4, 7.6, 8, 8.4, 8.6, 8.8][Math.min(5, level - 4)]
  const [hx, hz] = level === 3 ? [2.5, 1.8] : [size / 2 - 0.3, size / 2 - 0.3]
  for (const k of level === 3 || level >= 7 ? [-1, 1] : [-1]) {
    // A vine up the corner, in flower, out of a tub.
    for (let i = 0; i < 9; i++) leafy(g, k * (hx - 0.1 - (i % 3) * 0.13), 0.45 + i * 0.27, hz + 0.06, 0.34 - i * 0.012, 0.25, 0.2, i % 2 ? '#6f9a3c' : '#86ad4c', 1, 0)
    for (let i = 0; i < 9; i++) blob(g, k * (hx - (i % 3) * 0.2), 0.8 + i * 0.26, hz + 0.24, 0.08, 0.08, 0.06, k > 0 ? '#d65a8a' : '#f4efe4')
    g.cyl(k * (hx - 0.2), 0.12, hz + 0.18, 0.34, 0.26, 0.42, '#b9693f', 9)
    // Beam ends under the roof.
    const w = level === 3 ? hx : size * 0.3
    for (let i = 0; i < 4; i++) g.cyl(k * (hx - ((i + 0.5) / 4) * w), level === 3 ? 2.95 : 2.75, hz + 0.1, 0.075, 0.075, 0.4, C.woodDark, 6, { rx: Math.PI / 2 })
  }
}

function well(g: Geo, level: number, rand: () => number) {
  yardFloor(g, 4.6, 4.6, '#d8bb88')
  if (level === 1) {
    for (let i = 0; i < 9; i++) {
      const a = (i / 9) * Math.PI * 2
      g.box(Math.cos(a) * 0.95, 0.05, Math.sin(a) * 0.95, 0.5, 0.3 + rand() * 0.15, 0.4, C.limeDark, { ry: -a, jitter: 0.1 })
    }
    g.cyl(0, 0.06, 0, 0.75, 0.75, 0.04, C.dark, 10)
    blob(g, 1.6, 0.1, -1.0, 0.9, 0.45, 0.7, C.mud)
    g.box(-1.5, 0.08, 0.9, 0.12, 1.4, 0.12, C.wood, { rz: 0.5, jitter: 0 })
    return
  }
  // A round stone well-head with water deep inside.
  for (let r = 0; r < 3; r++) for (let i = 0; i < 12; i++) {
    const a = ((i + (r % 2) / 2) / 12) * Math.PI * 2
    g.box(Math.sin(a) * 0.92, 0.05 + r * 0.28, Math.cos(a) * 0.92, 0.5, 0.27, 0.3, ['#e6cf9f', '#d3b887', '#f0dfb8'][(i * 5 + r) % 3], { ry: a, jitter: 0.08 })
  }
  g.cyl(0, 0.84, 0, 0.78, 0.78, 0.04, C.water, 12)
  for (let i = 0; i < 12; i++) g.box(Math.sin(i * 0.5236) * 0.94, 0.88, Math.cos(i * 0.5236) * 0.94, 0.52, 0.12, 0.4, C.limeLight, { ry: i * 0.5236, jitter: 0.06 })
  if (level === 2) {
    // A rope and a bucket on the rim.
    g.cyl(0.85, 0.98, 0.2, 0.17, 0.13, 0.3, C.woodDark, 6)
    jar(g, -1.4, 0.9)
    return
  }
  // Pulley frame and a stone trough.
  for (const x of [-1.15, 1.15]) g.box(x, 0.05, 0, 0.18, 2.5, 0.18, C.wood, { jitter: 0 })
  g.box(0, 2.45, 0, 2.6, 0.16, 0.16, C.woodDark, { jitter: 0 })
  g.cyl(0, 2.05, 0, 0.28, 0.28, 0.14, C.woodDark, 8, { rx: Math.PI / 2 })
  g.box(0, 1.05, 0, 0.03, 1.1, 0.03, '#d8c49a', { jitter: 0 })
  g.cyl(0, 0.95, 0, 0.16, 0.12, 0.25, C.woodDark, 6)
  g.box(1.9, 0.05, 1.0, 0.7, 0.5, 1.6, C.limeDark)
  g.box(1.9, 0.5, 1.0, 0.5, 0.04, 1.4, C.water, { jitter: 0 })
  if (level === 3) {
    jar(g, -1.5, 1.0)
    return
  }
  // A little roof over the well, and a cistern beside it.
  for (const [x, z] of [[-1.15, -1.1], [1.15, -1.1], [-1.15, 1.1], [1.15, 1.1]]) g.box(x, 0.05, z, 0.16, 2.4, 0.16, C.wood, { jitter: 0 })
  tiledRoof(g, 0, 2.5, 0, 3.0, 1.0, 2.8, C.tile)
  g.box(-1.7, 0.05, -0.6, 1.6, 0.6, 2.6, C.lime)
  g.box(-1.7, 0.6, -0.6, 1.3, 0.04, 2.3, C.water, { jitter: 0 })
  if (level === 4) return
  // Channels running out to the yard, and a second basin.
  g.box(0.8, 0.05, 1.9, 0.4, 0.22, 2.4, C.limeDark, { ry: 0.9 })
  g.box(0.8, 0.27, 1.9, 0.22, 0.02, 2.4, C.water, { ry: 0.9, jitter: 0 })
  g.box(-1.7, 0.05, 1.5, 0.36, 0.22, 1.6, C.limeDark)
  g.box(-1.7, 0.27, 1.5, 0.2, 0.02, 1.6, C.water, { jitter: 0 })
  g.cyl(-1.7, 0.05, 2.3, 0.6, 0.65, 0.45, C.limeLight, 10)
  g.cyl(-1.7, 0.48, 2.3, 0.48, 0.48, 0.03, C.water, 10)
}

// ── The storehouse: granary pit → granary → barn → storehouse → Joseph's storehouse ──

function store(g: Geo, level: number) {
  if (level === 1) {
    yardFloor(g, 3.8, 3.8, '#d8bb88')
    g.cyl(0, 0.05, 0, 1.1, 1.2, 0.35, C.limeDark, 10)
    g.cyl(0, 0.38, 0, 0.95, 1.05, 0.12, C.mud, 10)
    sack(g, 1.5, 0.6)
    sack(g, 1.4, -0.2, 1)
    sack(g, -1.5, 0.8, 2)
    return
  }
  if (level === 2) {
    // Two beehive silos of mud brick, a ladder and sacks.
    yardFloor(g, 5, 4.2, '#d8bb88')
    for (const [x, z, s] of [[-0.9, -0.3, 1], [1.1, 0.1, 0.85]] as const) {
      clayDome(g, x, z, 1.04 * s, 2.9 * s, ['#c3935e', '#cf9f69', '#c3935e', '#b98a56', '#a87b4b'])
      g.box(x, 1.4 * s, z + 0.92 * s, 0.4, 0.4, 0.06, C.dark, { jitter: 0 })
    }
    g.box(-0.9, 0.08, 0.95, 0.5, 2.2, 0.08, C.wood, { rx: -0.28, jitter: 0 })
    sack(g, 1.6, 1.3)
    sack(g, 0.3, 1.4, 1)
    return
  }
  if (level === 3) {
    // A timber barn under a pitched roof, its big doors open.
    yardFloor(g, 5.6, 4.8, '#d8bb88')
    g.box(0, 0.1, -0.2, 4.4, 2.3, 3.4, C.wood)
    for (let i = 0; i < 12; i++) if (Math.abs(i - 5.5) > 1.6) g.box(-2.05 + i * 0.373, 0.1, 1.52, 0.33, 2.3, 0.06, i % 2 ? '#96653a' : '#7d5230', { jitter: 0.08 })
    tiledRoof(g, 0, 2.4, -0.2, 4.9, 1.4, 4, '#a86a3c')
    g.box(0, 0.1, 1.53, 1.6, 1.9, 0.06, C.dark, { jitter: 0 })
    g.box(-1.15, 0.1, 1.85, 0.7, 1.9, 0.08, C.woodDark, { ry: -0.7, jitter: 0 })
    g.box(1.15, 0.1, 1.85, 0.7, 1.9, 0.08, C.woodDark, { ry: 0.7, jitter: 0 })
    sack(g, 2.0, 1.8)
    blob(g, -2.0, 0.3, 1.7, 0.7, 0.45, 0.6, '#e0c26a')
    return
  }
  // Stone storehouses: a long hall with a flat roof; Joseph's has a colonnade and gold.
  const big = level >= 5
  const w = big ? 6 : 5
  const d = big ? 4 : 3.6
  g.box(0, 0, 0.3, w + 0.8, 0.14, d + 1.6, C.limeDark, { jitter: 0.03 })
  g.box(0, 0.12, -0.3, w, 2.9, d, big ? C.limeLight : C.lime)
  ashlar(g, 0, 0.12, -0.3, w, 2.9, d, big ? '#fbf1d8' : '#f0dfb8', big ? '#dcc59a' : '#d3b887')
  homeRoof(g, 0, 3.02, -0.3, w, d, C.roof, big ? C.limeLight : C.lime)
  door(g, 0, d / 2 - 0.3, 1.1, 2.0, big ? C.cedar : C.woodDark)
  for (const x of [-w / 2 + 0.9, w / 2 - 0.9]) windowAt(g, x, 2.1, d / 2 - 0.3, 0.4, 0.3)
  sack(g, -w / 2 + 0.4, d / 2 + 0.5)
  sack(g, -w / 2 + 1.0, d / 2 + 0.7, 1)
  jar(g, w / 2 - 0.4, d / 2 + 0.6)
  if (big) {
    for (const x of [-2.2, -0.8, 0.8, 2.2]) g.cyl(x, 0.14, d / 2 + 0.6, 0.2, 0.24, 2.9, C.marble, 8)
    g.box(0, 3.0, d / 2 + 0.3, w, 0.3, 1.0, C.limeLight)
    g.box(0, 3.3, d / 2 + 0.78, w, 0.16, 0.06, C.gold, { jitter: 0 })
    // Grain heaped in the yard, as in the seven good years.
    blob(g, w / 2 + 0.2, 0.2, -1.2, 0.8, 0.55, 0.8, '#e0c26a')
  }
}

// ── Richer parts, for the models drawn once each (My Home's yard; the city's houses use the cheap ones above) ──

/** The beaten-earth floor a building stands on: a rounded patch edged with stones at the back and sides, a few slabs in front. */
function yardFloor(g: Geo, w: number, d: number, color: string, h = 0.08) {
  const r = rng(Math.round(w * 31 + d * 17))
  const pts: [number, number][] = []
  const N = 26
  for (let i = 0; i < N; i++) {
    const a = (i / N) * Math.PI * 2
    const [c, s] = [Math.cos(a), Math.sin(a)]
    const k = 1.02 + r() * 0.035
    pts.push([(w / 2) * Math.sign(c) * Math.abs(c) ** 0.42 * k, (d / 2) * Math.sign(s) * Math.abs(s) ** 0.42 * k])
  }
  g.poly(pts, 0, h, color)
  pts.forEach(([x, z], i) => {
    if (z > d * 0.3 && Math.abs(x) < w * 0.36) return
    const [ax, az] = pts[(i + N - 1) % N]
    const [bx, bz] = pts[(i + 1) % N]
    const ry = -Math.atan2(bz - az, bx - ax)
    g.box(x * 0.98, 0, z * 0.98, 0.42 + r() * 0.2, 0.13 + r() * 0.12, 0.26 + r() * 0.08, r() < 0.5 ? C.lime : C.limeDark, { ry: ry + (r() - 0.5) * 0.3, jitter: 0.1 })
  })
  for (let i = 0; i < 6; i++) g.box((r() - 0.5) * w * 0.6, h, d * (0.3 + r() * 0.14), 0.4 + r() * 0.2, 0.025, 0.34 + r() * 0.14, r() < 0.5 ? '#dfcaa0' : '#cdb68c', { ry: r() * 3, jitter: 0.06 })
}

/** Dressed stone on the front and sides of a wall block (as Geo.box takes it): corner stones and blocks a shade apart. */
function ashlar(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, light: string = '#f0dfb8', dark: string = '#d3b887') {
  const r = rng(Math.round(w * 13 + h * 71 + d * 7))
  for (const [ry, len, off] of [[0, w, d / 2], [Math.PI / 2, d, w / 2], [-Math.PI / 2, d, w / 2]] as const) {
    const [ox, oz, ax, az] = wallDirs(ry)
    for (let k = 0; k < len * h * 0.75; k++) {
      const bw = 0.4 + r() * 0.4
      const u = (r() - 0.5) * (len - bw - 0.3)
      const row = Math.floor(r() * (h / 0.36 - 0.5))
      panel(g, x + ox * (off + 0.015) + ax * u, y + 0.08 + row * 0.36, z + oz * (off + 0.015) + az * u, bw, 0.29, r() < 0.55 ? light : dark, { ry })
    }
  }
  for (const k of [-1, 1]) for (let i = 0; i * 0.42 < h - 0.3; i++) g.box(x + k * (w / 2 - (i % 2 ? 0.14 : 0.22)), y + i * 0.42, z + d / 2 - 0.1, i % 2 ? 0.34 : 0.5, 0.36, 0.28, light, { jitter: 0.07 })
}

/** A flat roof with beam ends under it, and a mat, jars and drying fruit on it. */
function homeRoof(g: Geo, x: number, y: number, z: number, w: number, d: number, color: string = C.roof, wall: string = C.lime) {
  flatRoof(g, x, y, z, w, d, color, wall)
  const n = Math.max(2, Math.round(w / 0.62))
  for (let i = 0; i < n; i++) g.cyl(x + ((i + 0.5) / n - 0.5) * w, y - 0.36, z + d / 2 + 0.12, 0.075, 0.075, 0.42, C.woodDark, 6, { rx: Math.PI / 2 })
  matRoll(g, x - w * 0.24, y + 0.32, z - d * 0.2, Math.min(1.4, w * 0.4), 0.2)
  if (w > 2.4) {
    pot(g, x + w * 0.34, y + 0.3, z - d * 0.22, 1.1, '#b9693f')
    lying(g, x + w * 0.08, y + 0.33, z + d * 0.08, w * 0.24, d * 0.38, '#e8d9b4', 0.1)
    for (let i = 0; i < 8; i++) blob(g, x + w * (0 + (i % 4) * 0.055), y + 0.39, z + d * (0 + Math.floor(i / 4) * 0.16), 0.1, 0.07, 0.1, i % 3 ? '#c0662c' : '#7a3a5c', i)
  }
}

/** Roof tiles: ribs running down a slab (as Geo.slope takes it) towards +z, or -z with `back`. */
function ribs(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, color: string, back = false) {
  const n = Math.round(w / 0.3)
  const tilt = Math.atan2(h, d) * (back ? -1 : 1)
  const len = Math.hypot(h, d)
  for (let i = 0; i <= n; i++) {
    const m = place(x + (i / n - 0.5) * (w - 0.12), y + h / 2, z, { rx: tilt }).multiply(new Matrix4().makeRotationX(Math.PI / 2)).multiply(new Matrix4().makeScale(1, len + 0.08, 1))
    g.add(TILE, m, color, 0.12)
  }
}
const TILE = new CylinderGeometry(0.085, 0.1, 1, 6)

/** A pitched roof of clay tiles (as Geo.prism takes it). */
function tiledRoof(g: Geo, x: number, y: number, z: number, w: number, h: number, d: number, color: string) {
  g.prism(x, y, z, w, h, d, color)
  ribs(g, x, y + 0.05, z + d / 4, w, h, d / 2, color)
  ribs(g, x, y + 0.05, z - d / 4, w, h, d / 2, color, true)
  g.cyl(x, y + h - w / 2 + 0.03, z, 0.13, 0.13, w + 0.1, '#d06a42', 7, { rz: Math.PI / 2 })
}

/** A roof of reeds and branches: bundles side by side, their ends uneven (x, z its middle, y its underside). */
function reeds(g: Geo, x: number, y: number, z: number, w: number, d: number, tilt = 0) {
  const r = rng(Math.round(w * 19 + d * 23))
  const n = Math.round(w / 0.26)
  for (let i = 0; i < n; i++) {
    const m = place(x + ((i + 0.5) / n - 0.5) * w, y + 0.1 + r() * 0.05, z + (r() - 0.5) * 0.16, { rx: tilt + (r() - 0.5) * 0.04, ry: (r() - 0.5) * 0.08 }).multiply(new Matrix4().makeRotationX(Math.PI / 2)).multiply(new Matrix4().makeScale(1.75, d + r() * 0.35, 1.2))
    g.add(TILE, m, ['#b9a558', '#cdb96c', '#a8964c', '#c4ad62'][i % 4], 0.1)
  }
  for (const k of [-0.3, 0.3]) g.box(x, y + 0.2 - Math.sin(tilt) * k * d, z + k * d, w + 0.1, 0.07, 0.07, C.woodDark, { rx: tilt, jitter: 0 })
}

/** A smooth clay dome, banded, standing at (x, z): radius r, height h. */
function clayDome(g: Geo, x: number, z: number, r: number, h: number, colours: readonly string[]) {
  loft(g, [[x, 0, z, r * 1.06, r * 1.06], [x, h * 0.3, z, r * 1.02, r * 1.02], [x, h * 0.55, z, r * 0.9, r * 0.9], [x, h * 0.78, z, r * 0.64, r * 0.64], [x, h * 0.94, z, r * 0.32, r * 0.32], [x, h, z, r * 0.1, r * 0.1]], colours, { sides: 14 })
}

/** An arched, sooty mouth with a fire in it, facing +z at z. */
function fireMouth(g: Geo, x: number, z: number, s: number) {
  for (let i = 0; i <= 6; i++) {
    const a = (i / 6) * Math.PI
    g.box(x + Math.cos(a) * 0.4 * s, 0.06 + Math.sin(a) * 0.4 * s, z, 0.2 * s, 0.17 * s, 0.24, i % 2 ? '#9a6a4a' : '#b98562', { rz: a, jitter: 0.08 })
  }
  g.cyl(x, 0.12, z + 0.02, 0.36 * s, 0.36 * s, 0.1, '#2a1a12', 12, { rx: Math.PI / 2, jitter: 0 })
  blob(g, x, 0.17, z + 0.1, 0.24 * s, 0.13 * s, 0.1, EMBER)
  blob(g, x + 0.05 * s, 0.28 * s, z + 0.1, 0.12 * s, 0.17 * s, 0.07, '#ffd36a')
}

/** Where smoke rises from a building at a level (its own frame), or null. */
export function smokeOf(spot: Spot, level: number): [number, number, number] | null {
  if (level < 1) return null
  if (spot === 'bake') return level >= 3 ? [1.3, 4.2, -1.5] : [-0.7, 2.2, 0.3]
  if (spot === 'kiln') return level >= 3 ? [-1.1, 2.7, -0.5] : level === 2 ? [0, 2.7, -0.5] : null
  if (spot === 'smithy') return level >= 3 ? [-0.9, 4.1, -1.85] : [-0.6, 1.3, -0.6]
  return null
}

// ── The workshop: bench → shop → lathe → apprentice → master's workshop ──

function bench(g: Geo, x: number, z: number, ry = 0) {
  g.box(x, 0.75, z, 1.8, 0.12, 0.6, C.wood, { ry })
  for (const dx of [-0.75, 0.75]) for (const dz of [-0.22, 0.22]) {
    const c = Math.cos(ry)
    const s = Math.sin(ry)
    g.box(x + dx * c + dz * s, 0.05, z - dx * s + dz * c, 0.1, 0.7, 0.1, C.woodDark, { ry, jitter: 0 })
  }
}
function logPile(g: Geo, x: number, z: number, n = 3) {
  for (let r = 0; r < n; r++) for (let k = 0; k < n - r; k++) log(g, x, 0.18 + r * 0.28, z + (k - (n - r - 1) / 2) * 0.32, 1.8, 0.15)
}

function workshop(g: Geo, level: number) {
  yardFloor(g, 5.4, 4.4, '#d3b27c')
  // Wood shavings on the ground.
  g.box(0.3, 0.08, 0.9, 1.6, 0.02, 0.9, '#e6cf8f', { ry: 0.3, jitter: 0.05 })
  if (level === 1) {
    bench(g, 0, 0.5)
    logPile(g, -1.4, -0.9)
    g.box(1.6, 0.05, -0.6, 0.12, 0.9, 0.9, C.woodDark, { rz: 0.3, jitter: 0 })
    g.box(1.6, 0.05, -0.6, 0.12, 0.9, 0.9, C.woodDark, { rz: -0.3, jitter: 0 })
    log(g, 1.6, 0.95, -0.6, 1.6, 0.13, Math.PI / 2)
    return
  }
  // A shed: a back wall and posts under a lean-to roof.
  const stone = level >= 3
  const wall = stone ? C.lime : C.mud
  const w = level >= 4 ? 4.4 : 3.8
  g.box(0, 0.05, -1.5, w, 2.4, 0.4, wall)
  g.box(-w / 2 + 0.2, 0.05, -0.6, 0.4, 2.2, 1.8, wall)
  for (const x of [w / 2 - 0.15, 0.2]) g.box(x, 0.05, 0.5, 0.16, 2.0, 0.16, C.wood, { jitter: 0 })
  g.slope(0, 2.0, -0.55, w + 0.4, 0.5, 2.4, 0.1, level >= 5 ? C.cedar : C.wood)
  if (stone) ribs(g, 0, 2.07, -0.55, w + 0.4, 0.5, 2.4, level >= 5 ? '#c4633a' : '#b9743f')
  else reeds(g, 0, 2.18, -0.55, w + 0.4, 2.4, Math.atan2(0.5, 2.4))
  if (stone) ashlar(g, 0, 0.05, -1.5, w, 2.4, 0.4)
  bench(g, 0.6, -0.4)
  logPile(g, -1.0, 1.4, level >= 4 ? 4 : 3)
  if (stone) {
    // The lathe: a wheel and a bed.
    g.box(1.5, 0.05, 1.2, 1.2, 0.7, 0.3, C.woodDark)
    g.cyl(1.0, 0.75, 1.2, 0.35, 0.35, 0.1, C.wood, 10, { rx: Math.PI / 2 })
  }
  if (level >= 4) {
    // The apprentice's room: a small stone house at the side.
    g.box(w / 2 + 0.9, 0.05, -0.8, 1.8, 2.3, 2.2, C.lime)
    ashlar(g, w / 2 + 0.9, 0.05, -0.8, 1.8, 2.3, 2.2)
    homeRoof(g, w / 2 + 0.9, 2.35, -0.8, 1.8, 2.2)
    door(g, w / 2 + 0.9, 0.3, 0.7, 1.5)
  }
  if (level >= 5) {
    // Cedar beams waiting, and a finished chest.
    for (let i = 0; i < 3; i++) g.box(-0.6 + i * 0.05, 0.1 + i * 0.22, 2.0, 3.2, 0.2, 0.3, C.cedar, { jitter: 0.06 })
    g.box(2.1, 0.08, 1.9, 0.9, 0.6, 0.6, C.cedar)
    g.box(2.1, 0.68, 1.9, 0.95, 0.08, 0.65, C.gold, { jitter: 0 })
  }
}

// ── The sheepfold: pen → small flock → with goats → shepherd's hut → great flock ──

function fold(g: Geo, level: number, rand: () => number) {
  const r = [0, 2.2, 2.6, 2.9, 3.0, 3.3][level]
  g.cyl(0, 0, 0, r + 0.2, r + 0.3, 0.06, '#c3a46a', 16)
  if (level === 1) {
    // A pen of posts and rails.
    const n = 10
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2
      const b = ((i + 1) / n) * Math.PI * 2
      if (i === 0) continue
      rails(g, Math.sin(a) * r, Math.cos(a) * r, Math.sin(b) * r, Math.cos(b) * r, 0.9, 2)
    }
  } else {
    stoneRing(g, r, 1.0, 0, 0.42, rand)
    // Thorn branches along the top keep out the wolves.
    for (let i = 0; i < 6; i++) {
      const a = 0.7 + (i / 6) * (Math.PI * 2 - 1.4)
      blob(g, Math.sin(a) * r, 1.05, Math.cos(a) * r, 0.5, 0.22, 0.35, '#6f7a3a', a)
    }
  }
  // A water trough.
  g.box(r * 0.45, 0.05, -r * 0.35, 1.4, 0.4, 0.5, level >= 2 ? C.limeDark : C.wood, { ry: 0.5 })
  g.box(r * 0.45, 0.43, -r * 0.35, 1.2, 0.02, 0.32, C.water, { ry: 0.5, jitter: 0 })
  if (level >= 3) {
    // A shade of branches at the back.
    for (const [x, z] of [[-1.6, -r + 0.6], [0.2, -r + 0.6], [-1.6, -r + 1.8], [0.2, -r + 1.8]]) g.box(x, 0.05, z, 0.12, 1.7, 0.12, C.wood, { jitter: 0 })
    reeds(g, -0.7, 1.72, -r + 1.2, 2.3, 1.7)
  }
  if (level >= 4) {
    // The shepherd's round hut, outside the gate.
    g.cyl(r - 0.2, 0.05, r - 0.1, 0.95, 1.0, 1.4, C.limeDark, 10)
    g.cone(r - 0.2, 1.45, r - 0.1, 1.2, 1.1, '#b59a55', 10)
    g.box(r - 0.2, 0.05, r + 0.85, 0.5, 1.0, 0.06, C.dark, { jitter: 0 })
  }
  if (level >= 5) {
    // Hay for the camel and the donkey.
    blob(g, -r + 0.3, 0.45, r - 0.4, 0.8, 0.55, 0.7, '#e0c26a')
    blob(g, -r + 1.2, 0.35, r - 0.1, 0.6, 0.4, 0.55, '#d8b85a')
  }
}

// ── The olive grove: two young trees → small grove → oil press → large grove → vineyard terraces ──

function oilPress(g: Geo, x: number, z: number) {
  g.cyl(x, 0.05, z, 0.9, 1.0, 0.5, C.limeDark, 12)
  g.cyl(x, 0.55, z, 0.7, 0.7, 0.03, '#6f6a2a', 12)
  g.cyl(x - 0.45, 0.55, z, 0.42, 0.42, 0.24, C.lime, 10, { rz: Math.PI / 2 })
  g.box(x, 0.65, z, 2.4, 0.12, 0.12, C.woodDark, { jitter: 0 })
  jar(g, x + 1.2, z + 0.4, 0.9)
}

function grove(g: Geo, level: number, rand: () => number) {
  g.box(0, 0, 0, 6.6, 0.06, 6.2, '#b9955c', { jitter: 0.02 })
  const trees: [number, number, number][] =
    level === 1
      ? [[-1.2, 0.6, 0.55], [1.3, -0.4, 0.5]]
      : level === 2
        ? [[-1.6, 1.4, 0.8], [1.5, 1.2, 0.75], [-1.4, -1.6, 0.85], [1.6, -1.6, 0.8]]
        : level === 3
          ? [[-1.9, 1.6, 0.9], [-1.8, -1.6, 0.95], [1.6, -1.7, 0.9], [0.0, -0.2, 0.85]]
          : level === 4
            ? [[-2.2, 1.8, 1.0], [-2.3, -0.4, 0.95], [-1.4, -2.3, 1.05], [0.6, -2.0, 0.95], [2.3, -1.6, 1.0], [0.0, 0.2, 0.9], [2.4, 0.6, 0.85]]
            : [[-2.3, 1.8, 1.05], [-2.4, -0.2, 1.0], [0.0, 0.0, 0.95], [2.4, 0.4, 0.9], [-0.8, 2.3, 0.85], [2.0, 2.2, 0.9]]
  for (const [x, z, s] of trees) {
    // A ring of earth round each trunk, then the tree.
    g.cyl(x, 0.05, z, 0.7 * s, 0.75 * s, 0.05, '#8f6e3e', 8)
    olive(g, x + (rand() - 0.5) * 0.2, z + (rand() - 0.5) * 0.2, s * 1.25, true)
  }
  if (level === 1) for (const [x, z] of trees) g.box(x + 0.35, 0.05, z, 0.06, 1.1, 0.06, C.wood, { jitter: 0 })
  if (level >= 3) oilPress(g, level === 3 ? 1.5 : 1.6, level === 3 ? 1.6 : 2.0)
  if (level >= 5) {
    // Terraces at the back with rows of vines.
    for (let k = 0; k < 2; k++) {
      const z = -2.0 - k * 1.1
      g.box(0, 0, z, 6.6, 0.35 + k * 0.35, 1.1, C.limeDark, { jitter: 0.05 })
      for (let i = 0; i < 7; i++) {
        const x = -2.8 + i * 0.93
        g.box(x, 0.35 + k * 0.35, z, 0.07, 0.9, 0.07, C.woodDark, { jitter: 0 })
        blob(g, x, 1.05 + k * 0.35, z, 0.42, 0.3, 0.32, i % 2 ? '#5f7f3a' : '#6f8a3c', i)
        if (i % 2) blob(g, x + 0.15, 0.85 + k * 0.35, z + 0.25, 0.1, 0.12, 0.1, '#5a2a5a')
      }
    }
  }
}

// ── The brick kiln: clay pit → kiln → double kiln → brickworks ──

function kilnDome(g: Geo, x: number, z: number, s = 1) {
  clayDome(g, x, z, 1.12 * s, 2.15 * s, ['#a85a35', '#b8683f', '#c4744a', '#b8683f', '#8f4b2d'])
  g.cyl(x, 2.0 * s, z, 0.24 * s, 0.3 * s, 0.45 * s, '#8a4a2c', 9)
  for (let i = 0; i < 11; i++) if (i > 0) g.box(x + Math.sin(i * 0.571) * 1.2 * s, 0, z + Math.cos(i * 0.571) * 1.2 * s, 0.5 * s, 0.24, 0.24, i % 2 ? '#c47a4a' : '#a85a35', { ry: i * 0.571, jitter: 0.08 })
  fireMouth(g, x, z + 1.08 * s, 0.95 * s)
}

function kiln(g: Geo, level: number) {
  yardFloor(g, 5.2, 4.6, '#c49764', 0.06)
  if (level === 1) {
    // A clay pit, bricks drying in rows, a heap of straw.
    g.box(-0.8, 0.02, -0.4, 2.2, 0.06, 1.8, '#7a4a2a', { jitter: 0 })
    g.box(-0.8, 0.07, -0.4, 1.8, 0.02, 1.4, '#9a6a44', { jitter: 0 })
    for (let r = 0; r < 3; r++) for (let k = 0; k < 4; k++) g.box(0.8 + k * 0.5, 0.06, 0.6 + r * 0.7 - 0.7, 0.4, 0.12, 0.55, '#c98d5a', { jitter: 0.1 })
    g.cone(-1.6, 0.05, 1.3, 0.8, 0.9, '#e0c26a', 8)
    return
  }
  kilnDome(g, level >= 3 ? -1.1 : 0, -0.5)
  if (level >= 3) kilnDome(g, 1.2, -0.7, 0.9)
  bricks(g, level >= 3 ? 0.1 : 1.6, 1.3)
  bricks(g, -1.8, 1.4, 2, 3, 0.3)
  log(g, 1.8, 0.2, 1.6, 1.4, 0.12, 0.5)
  if (level >= 4) {
    // A drying shed and more stacks: the brickworks.
    for (const [x, z] of [[2.6, -1.8], [2.6, 0.2], [0.8, -1.8], [0.8, 0.2]]) g.box(x + 0.2, 0.05, z - 0.4, 0.14, 1.8, 0.14, C.wood, { jitter: 0 })
    reeds(g, 1.9, 1.85, -1.2, 2.3, 2.6)
    bricks(g, 1.9, -1.2, 2, 3)
    bricks(g, -2.0, -1.6, 4, 2)
  }
}

// ── The gate in the fence (the `wall` spot): posts → gate → stone gateway → gatehouse → with banners ──

/** Half the gap the fence leaves for the gate (the gate spans it), in plot units. */
export const GATE_HALF = 2.4

function gate(g: Geo, level: number) {
  const h = GATE_HALF
  if (level === 1) {
    for (const x of [-h, h]) g.box(x, 0, 0, 0.22, 1.5, 0.22, C.wood, { jitter: 0 })
    // A hurdle of woven branches, swung open.
    g.box(-h + 1.0, 0.1, 0.9, 1.9, 1.0, 0.1, '#8a6a3a', { ry: -1.1, jitter: 0.08 })
    for (const x of [-h - 0.5, h + 0.5]) blob(g, x, 0.55, 0, 0.7, 0.6, 0.6, '#5f7a35')
    return
  }
  if (level === 2) {
    for (const x of [-h, h]) g.box(x, 0, 0, 0.32, 2.2, 0.32, C.woodDark, { jitter: 0 })
    g.box(0, 2.05, 0, 2 * h + 0.6, 0.22, 0.26, C.wood, { jitter: 0 })
    for (const [x, ry] of [[-h + 0.85, -0.9], [h - 0.85, 0.9]] as const) {
      g.box(x + (ry < 0 ? 0.3 : -0.3), 0.15, 0.75, 1.9, 1.3, 0.08, C.wood, { ry, jitter: 0.05 })
    }
    return
  }
  // Stone gateposts (3), a gatehouse with a lintel (4), merlons and banners (5).
  const tall = level >= 4
  const pw = tall ? 1.4 : 0.9
  const ph = tall ? 3.6 : 2.8
  for (const x of [-h - pw / 2 + 0.3, h + pw / 2 - 0.3]) {
    g.box(x, 0, 0, pw, ph, 1.2, C.lime)
    g.box(x, ph, 0, pw + 0.2, 0.25, 1.4, C.limeLight)
    ashlar(g, x, 0, 0, pw, ph, 1.2)
  }
  // Doors, swung open.
  g.box(-h + 0.75, 0.05, 0.8, 1.6, ph - 0.6, 0.12, C.woodDark, { ry: -1.0, jitter: 0.04 })
  g.box(h - 0.75, 0.05, 0.8, 1.6, ph - 0.6, 0.12, C.woodDark, { ry: 1.0, jitter: 0.04 })
  if (tall) {
    // The lintel and the room over the passage.
    g.box(0, ph - 0.6, 0, 2 * h + 2 * pw - 0.6, 1.4, 1.2, C.lime)
    for (let i = 0; i < 5; i++) g.box(-h - pw + 0.6 + i * ((2 * h + 2 * pw - 1.2) / 4), ph + 0.8, 0.45, 0.5, 0.55, 0.3, C.limeLight)
    g.box(0, ph - 0.6, 0.62, 2 * h - 0.4, 0.3, 0.06, C.woodDark, { jitter: 0 })
  }
  if (level >= 5) {
    for (const x of [-h - pw / 2 + 0.3, h + pw / 2 - 0.3]) {
      g.box(x, ph + 0.25, 0, 0.08, 2.0, 0.08, C.woodDark, { jitter: 0 })
      g.box(x + 0.45, ph + 1.3, 0, 0.8, 0.9, 0.04, C.red, { jitter: 0.03 })
    }
  }
}

// ── The courtyard spot (where the Bakehouse will stand) ──

function courtyardSpot(g: Geo) {
  g.box(0, 0, 0, 4.2, 0.1, 4.2, '#d4b27c', { jitter: 0.02 })
  for (let i = 0; i < 16; i++) {
    const x = -1.5 + (i % 4) * 1.0
    const z = -1.5 + Math.floor(i / 4) * 1.0
    g.box(x, 0.1, z, 0.92, 0.04, 0.92, i % 3 ? C.limeLight : C.lime, { jitter: 0.06 })
  }
  // A stone bench, a fig tree in a ring, two planters.
  g.box(-0.6, 0.12, -1.6, 1.8, 0.42, 0.5, C.limeDark)
  g.cyl(1.2, 0.12, -1.0, 0.65, 0.7, 0.3, C.limeDark, 8)
  g.cyl(1.2, 0.3, -1.0, 0.1, 0.14, 1.1, C.trunk, 5)
  blob(g, 1.2, 1.7, -1.0, 0.9, 0.7, 0.9, C.leaf)
  for (const x of [-1.6, 1.6]) {
    g.cyl(x, 0.12, 1.5, 0.3, 0.24, 0.45, C.mud, 7)
    blob(g, x, 0.75, 1.5, 0.35, 0.3, 0.35, '#7d9a44')
  }
}

// ── Animals (the Stable's, standing) ──

/** Draws in a frame at (x, z) turned by ry and scaled by s, then puts the Geo's frame back. */
function inFrame(g: Geo, x: number, z: number, ry: number, s: number, draw: () => void) {
  const before = g.frame
  g.frame = before.clone().multiply(place(x, 0, z, { ry })).multiply(new Matrix4().makeScale(s, s, s))
  draw()
  g.frame = before
}

/** A donkey facing +x: grey-brown, long ears, a pale muzzle. */
function donkey(g: Geo, x: number, z: number, ry = 0, s = 1, packed = false) {
  const coat = '#8d7b68'
  const dark = '#6f6052'
  inFrame(g, x, z, ry, s, () => {
    for (const [lx, lz] of [[-0.44, -0.15], [-0.44, 0.15], [0.42, -0.15], [0.42, 0.15]]) loft(g, [[lx, 0, lz, 0.075, 0.075], [lx, 0.1, lz, 0.05, 0.05], [lx + 0.02, 0.36, lz, 0.065, 0.065], [lx, 0.72, lz, 0.12, 0.1]], ['#3d342c', dark, coat], { sides: 6 })
    loft(g, [[-0.66, 0.82, 0, 0.12, 0.16], [-0.42, 0.84, 0, 0.24, 0.27], [0, 0.8, 0, 0.26, 0.27], [0.42, 0.86, 0, 0.23, 0.26], [0.62, 1, 0, 0.14, 0.18]], coat, { sides: 9 })
    loft(g, [[0.5, 0.94, 0, 0.14, 0.18], [0.74, 1.28, 0, 0.1, 0.13], [0.86, 1.42, 0, 0.1, 0.11]], coat, { sides: 8 })
    loft(g, [[0.72, 1.45, 0, 0.1, 0.1], [0.92, 1.38, 0, 0.13, 0.14], [1.14, 1.22, 0, 0.09, 0.1], [1.24, 1.15, 0, 0.09, 0.08]], [coat, coat, '#e4d9c6'], { sides: 8 })
    for (const ez of [-1, 1]) loft(g, [[0.78, 1.48, ez * 0.08, 0.04, 0.03], [0.74, 1.68, ez * 0.14, 0.06, 0.03], [0.7, 1.86, ez * 0.16, 0.01, 0.01]], dark, { sides: 5 })
    loft(g, [[0.4, 1.12, 0, 0.03, 0.05], [0.66, 1.42, 0, 0.03, 0.08], [0.82, 1.54, 0, 0.03, 0.04]], '#4c4037', { sides: 5 })
    loft(g, [[-0.68, 0.94, 0, 0.03, 0.03], [-0.8, 0.62, 0, 0.025, 0.025], [-0.8, 0.42, 0, 0.06, 0.05]], '#4c4037', { sides: 5 })
    if (packed) {
      loft(g, [[-0.32, 0.85, 0, 0.27, 0.3], [0.3, 0.85, 0, 0.27, 0.3]], C.madder, { sides: 9 })
      for (const pz of [-0.36, 0.36]) loft(g, [[-0.28, 0.82, pz, 0.13, 0.2], [0, 0.8, pz, 0.17, 0.25], [0.28, 0.82, pz, 0.13, 0.2]], '#d8c49a', { sides: 8 })
    }
  })
}

/** A camel facing +x: sand-coloured, one hump, a long neck. */
function camel(g: Geo, x: number, z: number, ry = 0, s = 1, packed = false) {
  const coat = '#c9a36b'
  const dark = '#ab864f'
  inFrame(g, x, z, ry, s, () => {
    for (const [lx, lz] of [[-0.58, -0.19], [-0.58, 0.19], [0.55, -0.19], [0.55, 0.19]]) loft(g, [[lx + 0.03, 0, lz, 0.11, 0.1], [lx, 0.12, lz, 0.055, 0.055], [lx, 0.62, lz, 0.085, 0.085], [lx, 0.85, lz, 0.08, 0.08], [lx, 1.3, lz, 0.17, 0.14]], [dark, coat, coat, coat], { sides: 6 })
    loft(g, [[-0.86, 1.4, 0, 0.13, 0.2], [-0.55, 1.45, 0, 0.29, 0.34], [0, 1.42, 0, 0.33, 0.36], [0.55, 1.45, 0, 0.28, 0.34], [0.86, 1.52, 0, 0.15, 0.2]], coat, { sides: 10 })
    loft(g, [[-0.05, 1.6, 0, 0.42, 0.26], [-0.05, 1.92, 0, 0.27, 0.18], [-0.05, 2.12, 0, 0.09, 0.08]], '#b9925a', { sides: 9 })
    loft(g, [[0.72, 1.45, 0, 0.17, 0.22], [1.06, 1.5, 0, 0.12, 0.15], [1.2, 1.9, 0, 0.09, 0.11], [1.24, 2.34, 0, 0.1, 0.11]], coat, { sides: 8 })
    loft(g, [[1.12, 2.4, 0, 0.1, 0.1], [1.34, 2.42, 0, 0.13, 0.13], [1.58, 2.32, 0, 0.1, 0.1], [1.7, 2.26, 0, 0.09, 0.07]], [coat, coat, '#e3c996'], { sides: 8 })
    for (const ez of [-0.09, 0.09]) g.cone(1.18, 2.48, ez, 0.045, 0.14, dark, 5, { jitter: 0 })
    loft(g, [[-0.88, 1.5, 0, 0.03, 0.03], [-1, 1.05, 0, 0.025, 0.025], [-1, 0.86, 0, 0.06, 0.05]], dark, { sides: 5 })
    if (packed) {
      loft(g, [[-0.5, 1.5, 0, 0.32, 0.38], [0.42, 1.5, 0, 0.32, 0.38]], C.indigo, { sides: 10 })
      loft(g, [[-0.05, 1.62, 0, 0.44, 0.28], [-0.05, 1.96, 0, 0.29, 0.2]], C.madder, { sides: 9 })
      for (const pz of [-0.46, 0.46]) loft(g, [[-0.42, 1.38, pz, 0.15, 0.24], [0, 1.34, pz, 0.21, 0.31], [0.34, 1.38, pz, 0.15, 0.24]], '#d8c49a', { sides: 8 })
      for (let i = 0; i < 5; i++) blob(g, 0.62 - i * 0.02, 1.2, -0.28 + i * 0.14, 0.05, 0.08, 0.05, i % 2 ? C.saffron : C.red)
    }
  })
}

/** A manger: a wooden trough of hay on legs. */
function manger(g: Geo, x: number, z: number, ry = 0) {
  inFrame(g, x, z, ry, 1, () => {
    for (const lx of [-0.5, 0.5]) g.box(lx, 0, 0, 0.1, 0.5, 0.4, C.woodDark, { jitter: 0 })
    g.box(0, 0.45, 0, 1.3, 0.3, 0.5, C.wood)
    g.box(0, 0.72, 0, 1.15, 0.12, 0.38, '#e0c26a', { jitter: 0.1 })
  })
}

// ── The Stable: a donkey under a lean-to → two donkeys in a shed → a camel shed → a caravan yard ──

function stable(g: Geo, level: number) {
  yardFloor(g, 6.2, 5.2, '#cfb27e', 0.06)
  const hay = (x: number, z: number, k = 1) => blob(g, x, 0.36 * k, z, 0.7 * k, 0.5 * k, 0.6 * k, '#e0c26a')
  if (level === 1) {
    // Four posts and a roof of branches against the weather; a manger, a donkey.
    for (const [x, z] of [[-1.6, -1.7], [1.6, -1.7], [-1.6, 0.2], [1.6, 0.2]]) g.box(x, 0, z, 0.14, z < 0 ? 2.1 : 1.7, 0.14, C.wood, { jitter: 0 })
    reeds(g, 0, 1.85, -0.75, 3.8, 2.4, Math.atan2(0.45, 2.4))
    manger(g, -0.7, -1.3)
    donkey(g, 0.3, -0.5, 2.6)
    hay(-2.2, 1.2)
    g.box(1.9, 0.05, 1.2, 1.2, 0.36, 0.45, C.wood, { ry: 0.3 })
    g.box(1.9, 0.39, 1.2, 1.0, 0.02, 0.28, C.water, { ry: 0.3, jitter: 0 })
    return
  }
  if (level === 2) {
    // A mud-brick shed open to the front, two donkeys.
    g.box(0, 0.05, -1.9, 5, 2.2, 0.35, C.mud)
    for (const x of [-2.5, 2.5]) g.box(x, 0.05, -0.9, 0.35, 2.2, 2.3, C.mud)
    reeds(g, 0, 2.2, -0.9, 5.5, 2.7)
    for (const x of [-0.9, 0.9]) g.box(x, 0.05, 0.25, 0.16, 2.15, 0.16, C.wood, { jitter: 0 })
    manger(g, -1.5, -1.3)
    manger(g, 1.2, -1.3)
    donkey(g, -1.3, -0.5, 1.9)
    donkey(g, 1.4, 0.9, -0.4, 1, true)
    hay(-2.2, 1.5)
    g.box(2.1, 0.05, 1.7, 1.3, 0.38, 0.5, C.limeDark)
    g.box(2.1, 0.41, 1.7, 1.1, 0.02, 0.32, C.water, { jitter: 0 })
    return
  }
  // Stone: a camel shed (3), a caravan yard with two bays, packs and banners (4).
  const big = level >= 4
  const w = big ? 5.6 : 5
  g.box(0, 0.05, -1.7, w, 2.9, 1.5, C.lime)
  for (const x of big ? [-1.4, 1.4] : [0]) g.box(x, 0.05, -0.93, big ? 1.9 : 2.6, 2.3, 0.06, C.dark, { jitter: 0 })
  ashlar(g, 0, 0.05, -1.7, w, 2.9, 1.5)
  homeRoof(g, 0, 2.95, -1.7, w, 1.5)
  // An awning of cloth on poles in front of the bays.
  for (const x of [-w / 2 + 0.3, w / 2 - 0.3]) g.box(x, 0.05, 0.5, 0.12, 2.2, 0.12, C.wood, { jitter: 0 })
  g.slope(0, 2.2, -0.2, w - 0.2, 0.45, 1.6, 0.06, big ? C.indigo : C.madder, { jitter: 0.04 })
  manger(g, -1.7, 0.1, 0.2)
  camel(g, 0.7, 0.6, 2.9, 1, big)
  donkey(g, -1.5, 1.5, -0.3, 1, true)
  hay(2.4, 1.7, 1.1)
  for (const [x, z, ry] of [[-2.5, 0.4, 0], [-2.3, 1.0, 1], [2.3, 0.2, 2]]) sack(g, x, z, ry)
  jar(g, 2.6, 1.0)
  if (big) {
    camel(g, -0.4, 1.9, 0.5, 0.92, true)
    for (const x of [-w / 2 + 0.2, w / 2 - 0.2]) {
      g.box(x, 3.7, -1.7, 0.08, 1.7, 0.08, C.woodDark, { jitter: 0 })
      g.box(x + 0.42, 4.6, -1.7, 0.75, 0.7, 0.04, C.saffron, { jitter: 0.03 })
    }
    bricks(g, 2.3, -0.3, 2, 2)
  }
}

// ── The Bakehouse: a hand mill and a clay oven → two millstones → a bakehouse → a donkey mill ──

/** A domed clay oven with a glowing mouth towards +z. */
function oven(g: Geo, x: number, z: number, s = 1) {
  clayDome(g, x, z, 0.86 * s, 1.25 * s, ['#b98a62', '#c79a70', '#d3a87e', '#c79a70', '#a87c58'])
  fireMouth(g, x, z + 0.8 * s, 0.8 * s)
}
/** A pair of millstones on a block. */
function quern(g: Geo, x: number, z: number, s = 1) {
  g.cyl(x, 0.05, z, 0.5 * s, 0.55 * s, 0.4 * s, C.limeDark, 8)
  g.cyl(x, 0.45 * s, z, 0.42 * s, 0.42 * s, 0.18 * s, '#8f8a82', 10)
  g.cyl(x, 0.63 * s, z, 0.36 * s, 0.4 * s, 0.16 * s, '#a39d94', 10)
  g.box(x + 0.3 * s, 0.75 * s, z, 0.08, 0.3 * s, 0.08, C.wood, { jitter: 0 })
}
/** Loaves on a board. */
function loaves(g: Geo, x: number, z: number, n = 4, ry = 0) {
  inFrame(g, x, z, ry, 1, () => {
    g.box(0, 0.55, 0, 0.3 + n * 0.32, 0.06, 0.5, C.wood, { jitter: 0 })
    for (const lx of [-n * 0.14, n * 0.14]) g.box(lx, 0, 0, 0.08, 0.55, 0.4, C.woodDark, { jitter: 0 })
    for (let i = 0; i < n; i++) g.cyl(-((n - 1) * 0.3) / 2 + i * 0.3, 0.61, 0, 0.1, 0.13, 0.1, '#d79a52', 6, { jitter: 0.1 })
  })
}

function bakehouse(g: Geo, level: number) {
  yardFloor(g, 4.4, 4.6, '#dcbf8c')
  if (level <= 2) {
    oven(g, -0.7, -0.8)
    quern(g, 1.1, -0.9)
    if (level === 2) quern(g, 1.3, 0.4, 0.9)
    loaves(g, -0.9, 1.1, 3, 0.2)
    sack(g, 1.5, 1.4)
    sack(g, 0.8, 1.5, 1)
    logPile(g, -1.7, 0.2, 2)
    // A shade of reeds over the oven.
    for (const [x, z] of [[-1.7, -1.7], [0.3, -1.7], [-1.7, 0.1], [0.3, 0.1]]) g.box(x, 0.05, z, 0.1, 1.9, 0.1, C.wood, { jitter: 0 })
    reeds(g, -0.7, 1.95, -0.8, 2.4, 2.2)
    return
  }
  // A plastered bakehouse with a chimney; ovens in front; a donkey turning the mill (4).
  const big = level >= 4
  g.box(0, 0.05, -1.1, 3.6, 2.4, 1.8, C.plaster)
  homeRoof(g, 0, 2.45, -1.1, 3.6, 1.8, C.roof, C.plaster)
  for (let i = 0; i < 9; i++) g.box(-1.75 + i * 0.44, 0.05, -0.16, 0.4, 0.3 + (i % 3) * 0.05, 0.12, i % 2 ? C.lime : C.limeDark, { jitter: 0.08 })
  door(g, -0.9, -0.2, 0.8, 1.7)
  windowAt(g, 0.8, 1.3, -0.2)
  g.box(1.3, 2.75, -1.5, 0.5, 1.3, 0.5, C.mudDark)
  oven(g, 1.2, 0.5, 0.85)
  loaves(g, -1.2, 0.8, 5, 0.1)
  sack(g, -1.7, 1.6)
  sack(g, -1.1, 1.7, 1)
  awning(g, -0.9, 2.0, -0.2, 1.6, 1.0, 0.4, C.saffron, { stripe: C.madder })
  if (big) {
    g.cyl(0.6, 0.05, 1.5, 0.7, 0.75, 0.45, C.limeDark, 10)
    g.cyl(0.6, 0.5, 1.5, 0.55, 0.6, 0.3, '#8f8a82', 10)
    g.box(0.6, 0.8, 1.5, 1.9, 0.08, 0.08, C.wood, { ry: 0.5, jitter: 0 })
    donkey(g, 1.55, 1.05, 2.1, 0.8)
  } else quern(g, 0.3, 1.5)
}

// ── The threshing floor: a ring of beaten earth → paved → with a winnowing shelter → Araunah's floor ──

/** The threshing floor (the valley's `thresh`), level 0 = the bare ring it will be. Faces +z, about 9 across. */
export function threshGeometry(level: number): BufferGeometry {
  const lv = Math.max(0, Math.min(4, level))
  return make(`thresh:${lv}`, 73 + lv, (g, rand) => {
    const r = 4.2
    g.cyl(0, 0, 0, r, r + 0.25, 0.1, lv >= 2 ? C.limeLight : '#d9bd84', 20, { jitter: 0.03 })
    if (lv === 0) {
      for (let i = 0; i < 6; i++) g.box(Math.sin(i * 1.05) * (r - 0.3), 0, Math.cos(i * 1.05) * (r - 0.3), 0.12, 0.6, 0.12, C.wood, { jitter: 0 })
      return
    }
    // A kerb of stones round it.
    const n = lv >= 2 ? 26 : 14
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + 0.2
      if (Math.abs(a - Math.PI) < 0.35) continue
      g.box(Math.sin(a) * (r + 0.1), 0, Math.cos(a) * (r + 0.1), lv >= 2 ? 0.95 : 0.6, 0.24 + rand() * 0.16, 0.5, lv >= 2 ? C.lime : C.limeDark, { ry: a })
    }
    if (lv >= 2) for (let i = 0; i < 18; i++) g.box(Math.sin(i * 2.4) * (0.6 + (i % 5) * 0.7), 0.1, Math.cos(i * 2.4) * (0.6 + (i % 5) * 0.7), 0.9, 0.03, 0.8, i % 2 ? C.lime : C.limeLight, { ry: i, jitter: 0.08 })
    // The grain spread out, a threshing sledge, the heap of grain, sheaves.
    g.cyl(-0.4, 0.1, 0.2, 2.3, 2.4, 0.05, '#e3c463', 14, { jitter: 0.1 })
    g.box(-0.6, 0.16, 0.4, 1.5, 0.1, 0.8, C.wood, { ry: 0.5 })
    g.box(0.3, 0.2, -0.1, 0.9, 0.06, 0.06, C.woodDark, { ry: 0.5, jitter: 0 })
    g.cone(2.3, 0.1, -1.6, 0.9 + lv * 0.12, 0.7 + lv * 0.14, '#e8c95a', 9)
    for (let i = 0; i < 3 + lv; i++) {
      const a = 3.6 + i * 0.42
      const x = Math.sin(a) * (r - 0.9)
      const z = Math.cos(a) * (r - 0.9)
      g.cyl(x, 0.1, z, 0.12, 0.3, 0.9, '#d9b24c', 6, { jitter: 0.1 })
      g.cone(x, 0.95, z, 0.34, 0.4, '#e8c95a', 6)
    }
    if (lv >= 3) {
      // A shelter where the wind winnows: poles and a cloth, a winnowing fork leaning.
      for (const [x, z] of [[-2.9, -2.2], [-1.3, -2.9], [-3.3, -0.6], [-1.6, -1.2]]) g.box(x, 0.1, z, 0.1, 2.0, 0.1, C.wood, { jitter: 0 })
      g.box(-2.3, 2.1, -1.75, 2.3, 0.07, 2.1, C.cream, { ry: 0.45, jitter: 0.05 })
      g.box(-0.9, 0.1, -2.6, 0.06, 1.9, 0.06, C.woodDark, { rz: 0.3, jitter: 0 })
    }
    if (lv >= 4) {
      // Araunah's floor: an altar of unhewn stones at its edge (2 Sam 24:25).
      g.box(0, 0.1, -3.1, 1.6, 0.9, 1.1, C.lime, { jitter: 0.1 })
      g.box(0, 1.0, -3.1, 1.8, 0.16, 1.3, C.limeLight)
      for (const x of [-0.8, 0.8]) for (const z of [-3.6, -2.6]) g.box(x, 1.16, z, 0.2, 0.24, 0.2, C.limeLight, { jitter: 0 })
    }
  })
}

// ── The vineyard: young vines → a hedge round it → winepress → watchtower → the vineyards of En-gedi ──

const GRAPE = '#6b2d7a'
const GRAPE_LIGHT = '#8a46a0'
const WINE = '#7a1f4a'

/** A vine on a stake (s = how grown): a trunk, a crown of leaves, grapes once grown. */
function vine(g: Geo, x: number, z: number, s: number, grapes: number, k: number) {
  g.box(x, 0.06, z, 0.07, 0.5 + 0.7 * s, 0.07, C.woodDark, { jitter: 0 })
  blob(g, x, 0.45 + 0.75 * s, z, 0.25 + 0.3 * s, 0.2 + 0.18 * s, 0.24 + 0.2 * s, k % 2 ? '#6f9a3c' : '#5f8a34', k)
  for (let i = 0; i < grapes; i++) {
    const a = k * 1.7 + i * 2.4
    g.cone(x + Math.sin(a) * 0.32, 0.62 + 0.45 * s, z + 0.24 + Math.cos(a) * 0.08, 0.15, 0.34, i % 2 ? GRAPE_LIGHT : GRAPE, 5, { rx: Math.PI })
  }
}

/** A basket (of grapes, wool, honeycomb): a squat open cylinder with a heap on top. */
function basket(g: Geo, x: number, z: number, fill: string, s = 1) {
  g.cyl(x, 0.06, z, 0.32 * s, 0.24 * s, 0.32 * s, '#c79a52', 7)
  blob(g, x, 0.38 * s, z, 0.26 * s, 0.13 * s, 0.26 * s, fill)
}

/** A rock-cut winepress: the treading floor, a channel, the vat below it full of juice. */
function winepress(g: Geo, x: number, z: number) {
  g.box(x, 0.06, z, 1.9, 0.55, 1.6, C.limeDark)
  lying(g, x, 0.62, z, 1.5, 1.2, WINE)
  g.box(x + 1.3, 0.06, z + 0.3, 0.8, 0.32, 0.9, C.limeDark)
  lying(g, x + 1.3, 0.39, z + 0.3, 0.55, 0.65, WINE)
  g.box(x + 0.95, 0.5, z + 0.3, 0.3, 0.08, 0.16, C.lime, { jitter: 0 })
  for (const dx of [-0.3, 0.35]) blob(g, x + dx, 0.75, z - 0.2, 0.22, 0.14, 0.2, GRAPE_LIGHT, dx)
}

function vineyard(g: Geo, level: number, rand: () => number) {
  g.box(0, 0, 0, 9.6, 0.08, 7.1, '#a87a4a', { jitter: 0.02 })
  const grown = level >= 2
  const rows = level === 1 ? 3 : 4
  const right = level >= 3 ? 1.6 : 4.0
  // Rows of vines across the front; a winepress and a watchtower take the right side from level 3.
  for (let r = 0; r < rows; r++) {
    const z = -2.6 + r * 1.15
    g.box(-1.4 + right / 2, 0.06, z, 3.6 + right, 0.08, 0.5, '#8a5f36', { jitter: 0.04 })
    const n = level === 1 ? 5 : 6
    for (let i = 0; i < n; i++) {
      const x = -4.2 + i * ((3.6 + right) / (n - 1))
      vine(g, x + (rand() - 0.5) * 0.1, z, level === 1 ? 0.3 : level >= 4 ? 1 : 0.8, grown ? (level >= 4 ? 3 : 2) : 0, r * 7 + i)
    }
    if (grown) g.box(-1.4 + right / 2, 1.0, z, 3.6 + right, 0.03, 0.03, '#e3d3a8', { jitter: 0 })
  }
  if (level === 1) {
    // A hoe, a basket of cuttings, stakes waiting.
    g.box(2.6, 0.06, 2.4, 0.07, 1.4, 0.07, C.wood, { rz: 1.2, jitter: 0 })
    basket(g, 3.3, 1.5, '#6f9a3c')
    for (let i = 0; i < 4; i++) g.box(3.4 + i * 0.12, 0.08, -1.0, 0.07, 1.1, 0.07, C.woodDark, { rz: 1.5, jitter: 0 })
    return
  }
  // A hedge of thorn bushes round three sides (Isaiah 5:2), open at the front.
  const hx = 4.5
  const hz = 3.25
  for (let i = 0; i < 9; i++) blob(g, -hx + 0.45 + i * ((2 * hx - 0.9) / 8), 0.4, -hz, 0.62, 0.55, 0.42, i % 2 ? '#56782f' : '#4d6c35', i)
  for (const k of [-1, 1]) for (let i = 0; i < 6; i++) blob(g, k * hx, 0.4, -hz + 0.9 + i * 0.95, 0.42, 0.52, 0.6, i % 2 ? '#56782f' : '#4d6c35', i + k)
  if (level === 2) {
    basket(g, 2.6, 2.2, GRAPE)
    basket(g, 3.3, 2.5, GRAPE_LIGHT, 0.8)
    return
  }
  winepress(g, 2.3, 1.5)
  jar(g, 3.7, 2.6, 1, C.mudDark)
  jar(g, 3.2, 2.85, 0.85)
  basket(g, 1.2, 2.7, GRAPE)
  if (level === 3) return
  // A round stone watchtower in the corner, a shelter of branches on top.
  const tx = 3.2
  const tz = -1.9
  g.cyl(tx, 0.06, tz, 0.95, 1.1, 3.0, C.limeDark, 9)
  g.cyl(tx, 3.06, tz, 1.05, 1.0, 0.18, C.lime, 9)
  g.box(tx, 2.2, tz + 0.98, 0.4, 0.5, 0.05, C.dark, { jitter: 0 })
  g.box(tx - 0.2, 0.06, tz + 1.02, 0.6, 1.3, 0.05, C.dark, { jitter: 0 })
  for (const [px, pz] of [[-0.6, -0.6], [0.6, -0.6], [-0.6, 0.6], [0.6, 0.6]]) post(g, tx + px, 3.24, tz + pz, 1.3, C.wood)
  reeds(g, tx, 4.42, tz, 1.7, 1.7)
  if (level === 4) return
  // En-gedi: date palms by the spring, a booth for the harvest, baskets full.
  for (const [px, pz, s] of [[-3.8, 2.3, 1], [-1.1, 3.3, 0.8]] as const) {
    g.cyl(px, 0.06, pz, 0.12 * s, 0.17 * s, 3.4 * s, C.trunk, 5, { rz: 0.08 })
    for (let i = 0; i < 6; i++) g.box(px + Math.sin(i * 1.05) * 0.7 * s, 3.3 * s, pz + Math.cos(i * 1.05) * 0.7 * s, 0.32 * s, 0.06, 1.6 * s, '#5f8a34', { ry: i * 1.05, rx: 0.35, jitter: 0.08 })
  }
  g.cyl(-2.4, 0.07, 2.65, 0.75, 0.75, 0.05, C.water, 10, { jitter: 0 })
  g.cyl(-2.4, 0.04, 2.65, 0.9, 0.95, 0.06, C.limeDark, 10)
  for (const [px, pz] of [[-0.3, 1.9], [0.9, 1.9], [-0.3, 3.0], [0.9, 3.0]]) post(g, px, 0.06, pz, 1.9, C.wood)
  awning(g, 0.3, 1.95, 1.9, 1.5, 1.2, 0.25, C.saffron, { stripe: C.madder, n: 3 })
  basket(g, 1.8, 3.0, GRAPE_LIGHT, 0.85)
  g.box(tx + 0.1, 4.64, tz, 0.06, 1.2, 0.06, C.woodDark, { jitter: 0 })
  g.box(tx + 0.45, 5.35, tz, 0.65, 0.45, 0.04, GRAPE_LIGHT, { jitter: 0.03 })
}

// ── The weaver's house: a loom → weaver's shed → Lydia's dye works → embroiderers' house → fine linen and purple ──

/** An upright loom facing +z: two posts, the beam, the warp with a band woven in at the bottom. */
function loom(g: Geo, x: number, z: number, band: string, ry = 0) {
  inFrame(g, x, z, ry, 1, () => {
    for (const lx of [-0.75, 0.75]) g.box(lx, 0.06, 0, 0.12, 2.1, 0.12, C.wood, { jitter: 0 })
    g.box(0, 2.0, 0, 1.8, 0.14, 0.16, C.woodDark, { jitter: 0 })
    panel(g, 0, 0.75, 0.02, 1.3, 1.25, C.cream)
    panel(g, 0, 0.75, 0.04, 1.3, 0.55, band)
    panel(g, 0, 1.05, 0.06, 1.3, 0.08, C.gold)
    // Loom weights hanging on the warp.
    for (let i = 0; i < 5; i++) g.box(-0.52 + i * 0.26, 0.42, 0.04, 0.14, 0.22, 0.14, C.mud, { jitter: 0.1 })
  })
}

/** A line between two poles with cloths hanging from it: its middle at (x, z), w long, running along x turned by ry. */
function clothLine(g: Geo, x: number, z: number, w: number, colours: string[], ry = 0, stripe?: string) {
  inFrame(g, x, z, ry, 1, () => {
    for (const k of [-1, 1]) g.box((k * w) / 2, 0.06, 0, 0.1, 2.3, 0.1, C.wood, { jitter: 0 })
    g.box(0, 2.25, 0, w, 0.03, 0.03, C.cream, { jitter: 0 })
    const n = colours.length
    colours.forEach((c, i) => {
      const cx = -w / 2 + ((i + 0.5) * w) / n
      const h = 1.0 + ((i * 7) % 3) * 0.2
      g.box(cx, 2.25 - h, 0, w / n - 0.12, h, 0.04, c, { jitter: 0.04 })
      if (stripe) for (const k of [-1, 1]) panel(g, cx, 2.25 - h + 0.12, k * 0.03, w / n - 0.12, 0.1, stripe, { ry: k > 0 ? 0 : Math.PI })
    })
  })
}

/** A dye vat: a stone tub of coloured dye. */
function vat(g: Geo, x: number, z: number, dye: string) {
  g.cyl(x, 0.06, z, 0.45, 0.5, 0.6, C.limeDark, 8)
  lying(g, x, 0.68, z, 0.6, 0.6, dye, 0.4)
}

const ROYAL = '#7a2a8c'

function weaver(g: Geo, level: number) {
  yardFloor(g, 5.9, 4.9, '#d8bb88')
  if (level === 1) {
    loom(g, -0.6, -0.6, C.madder)
    basket(g, 0.9, 0.5, '#f4efe4')
    g.cyl(-1.8, 0.06, 0.6, 0.24, 0.2, 0.42, C.wood, 6)
    rugFlat(g, 1.2, 0.08, -0.8, 1.2, 0.8, C.indigo, C.cream, 0.3)
    return
  }
  if (level >= 4) {
    // The embroiderers' house: plastered, flat-roofed, cloth spread on the roof, a striped awning over the loom.
    g.box(-0.5, 0.06, -1.5, 4.2, 2.6, 1.6, C.plaster)
    flatRoof(g, -0.5, 2.66, -1.5, 4.2, 1.6, C.roof, C.plaster)
    for (let i = 0; i < 7; i++) g.cyl(-2.3 + i * 0.6, 2.3, -0.58, 0.075, 0.075, 0.42, C.woodDark, 6, { rx: Math.PI / 2 })
    lying(g, -1.4, 3.0, -1.5, 1.4, 1.0, level >= 5 ? ROYAL : C.red, 0.1)
    lying(g, 0.5, 3.0, -1.4, 1.2, 0.9, C.saffron, -0.15)
    door(g, -1.9, -0.7, 0.8, 1.7)
    win(g, 0.9, 1.3, -0.7, 0, { shutters: C.blue, sill: C.limeLight })
    awning(g, 0.0, 2.4, -0.7, 2.4, 1.3, 0.4, level >= 5 ? ROYAL : C.indigo, { stripe: level >= 5 ? C.gold : C.cream, n: 4 })
    for (const x of [-1.1, 1.1]) post(g, x, 0.06, 0.55, 1.95, C.wood)
    rug(g, -0.5, 3.4, -0.7, 1.4, C.madder, C.gold)
    loom(g, 0.0, -0.25, level >= 5 ? ROYAL : C.madder)
  } else {
    // A lean-to of mud brick with a straw roof; the loom stands just under its edge.
    g.box(-0.4, 0.06, -1.9, 3.6, 2.6, 0.3, C.mud)
    g.box(-2.05, 0.06, -1.3, 0.3, 2.4, 1.2, C.mud)
    post(g, 1.25, 0.06, -0.55, 2.4, C.wood)
    reeds(g, -0.4, 2.52, -1.25, 3.9, 1.6, Math.atan2(0.35, 1.5))
    loom(g, -0.4, -0.75, C.madder)
  }
  // A basket of fleece and skeins of dyed wool.
  basket(g, -2.4, 0.2, '#f4efe4')
  for (const [x, c] of [[-2.2, C.madder], [-1.85, C.indigo], [-1.5, C.saffron]] as const) g.cyl(x, 0.06, 0.85, 0.15, 0.15, 0.3, c, 6)
  if (level === 2) return
  // Lydia's dye works (Acts 16:14): vats of purple, red and blue in front, the cloth drying on a line.
  vat(g, -0.6, 1.7, ROYAL)
  vat(g, 0.5, 1.7, C.red)
  vat(g, 1.6, 1.7, C.indigo)
  clothLine(g, 2.45, -0.4, 3.4, level >= 5 ? [ROYAL, C.cream, C.red, ROYAL] : [ROYAL, C.red, C.indigo], -Math.PI / 2, level >= 4 ? C.gold : undefined)
  if (level <= 4) return
  // Fine linen and purple: bolts of cloth for sale on a table.
  g.box(-2.0, 0.06, 1.7, 1.5, 0.75, 0.7, C.wood)
  for (const [x, c] of [[-2.55, ROYAL], [-2.2, C.cream], [-1.85, C.red], [-1.5, ROYAL]] as const) g.cyl(x, 0.65, 1.7, 0.15, 0.15, 0.62, c, 6, { rx: Math.PI / 2 })
}

// ── The smithy: a forge → with bellows → Bezalel's workshop → Hiram's bronze foundry → swords into ploughshares ──

/** A stone hearth with glowing coals; its fire faces +z. */
function hearth(g: Geo, x: number, z: number, s = 1) {
  g.box(x, 0.06, z, 1.3 * s, 0.85, 1.0 * s, C.limeDark)
  g.box(x, 0.91, z, 0.9 * s, 0.1, 0.7 * s, '#3a2a22', { jitter: 0 })
  blob(g, x, 0.98, z, 0.38 * s, 0.14, 0.28 * s, EMBER)
  blob(g, x + 0.15, 1.06, z + 0.05, 0.18 * s, 0.1, 0.15 * s, '#ffd36a')
}

/** An anvil on a tree stump, a hammer lying on it. */
function anvil(g: Geo, x: number, z: number, ry = 0) {
  g.cyl(x, 0.06, z, 0.3, 0.35, 0.55, C.trunk, 7)
  g.box(x, 0.61, z, 0.6, 0.18, 0.28, '#4a4a52', { ry, jitter: 0 })
  g.box(x, 0.79, z, 0.75, 0.12, 0.3, '#5a5a64', { ry, jitter: 0 })
  g.box(x + 0.05, 0.93, z + 0.05, 0.42, 0.06, 0.06, C.woodDark, { ry: ry + 0.5, jitter: 0 })
}

/** Goatskin bellows: two puffed skins on the ground by the hearth. */
function bellows(g: Geo, x: number, z: number) {
  for (const dz of [-0.3, 0.3]) {
    blob(g, x, 0.3, z + dz, 0.4, 0.26, 0.26, '#9a7550', dz)
    g.box(x + 0.45, 0.3, z + dz * 0.5, 0.5, 0.08, 0.08, C.woodDark, { ry: -dz, jitter: 0 })
  }
}

/** A cast bronze pillar with a lily capital (1 Kings 7:15–22), on a stone base. */
function pillar(g: Geo, x: number, z: number, h: number) {
  g.box(x, 0.06, z, 0.8, 0.3, 0.8, C.limeLight)
  g.cyl(x, 0.36, z, 0.3, 0.34, h, BRONZE_BRIGHT, 8)
  g.cyl(x, 0.36 + h, z, 0.48, 0.32, 0.5, BRONZE_BRIGHT, 8)
  blob(g, x, 0.36 + h + 0.6, z, 0.34, 0.22, 0.34, GILT)
}
const BRONZE_BRIGHT = new Color().setRGB(0.95, 0.42, 0.12)

function smithy(g: Geo, level: number) {
  yardFloor(g, 5.5, 4.6, '#b59c76')
  // Soot and charcoal on the ground.
  lying(g, 0.2, 0.1, 0.4, 2.0, 1.4, '#6a5a4a', 0.3)
  if (level === 1) {
    hearth(g, -0.6, -0.6)
    anvil(g, 0.9, 0.5)
    g.cone(-1.9, 0.08, 0.9, 0.55, 0.5, '#2f2a28', 7)
    g.cyl(1.8, 0.06, -0.8, 0.26, 0.22, 0.45, C.wood, 7)
    g.cyl(1.8, 0.5, -0.8, 0.22, 0.22, 0.02, C.water, 7, { jitter: 0 })
    return
  }
  const stone = level >= 3
  const wall = stone ? C.lime : C.mud
  // The back wall with the hearth against it, a roof over the front.
  g.box(-0.3, 0.06, -1.85, 4.4, stone ? 2.8 : 2.3, 0.4, wall)
  g.box(-2.3, 0.06, -1.1, 0.4, stone ? 2.6 : 2.1, 1.5, wall)
  hearth(g, -0.9, -1.1, 1.1)
  bellows(g, -2.0, 0.0)
  anvil(g, 0.5, 0.2)
  if (stone) {
    for (const x of [1.6]) post(g, x, 0.06, 0.1, 2.25, C.wood)
    g.slope(-0.3, 2.3, -0.9, 4.4, 0.5, 2.1, 0.1, C.tile)
    ribs(g, -0.3, 2.37, -0.9, 4.4, 0.5, 2.1, C.tile)
    ashlar(g, -0.3, 0.06, -1.85, 4.4, 2.8, 0.4)
    // The chimney over the hearth.
    g.box(-0.9, 2.3, -1.85, 0.7, 1.6, 0.6, wall)
  } else {
    post(g, 1.6, 0.06, 0.1, 1.85, C.wood)
    reeds(g, -0.3, 2.0, -0.9, 4.4, 2.2, Math.atan2(0.45, 2.1))
  }
  // Tools on the back wall: tongs, hammers.
  for (let i = 0; i < 3; i++) panel(g, 0.6 + i * 0.35, 1.1, -1.63, 0.08, 0.7, '#4a4a52')
  if (level === 2) {
    g.cone(1.9, 0.08, 1.4, 0.55, 0.5, '#2f2a28', 7)
    return
  }
  // Bezalel's bench (Exodus 31:2–5): gold work and a small lampstand.
  g.box(1.7, 0.06, 1.3, 1.4, 0.8, 0.6, C.wood)
  g.cyl(1.4, 0.86, 1.3, 0.08, 0.14, 0.55, GILT, 6, { jitter: 0 })
  g.box(1.4, 1.36, 1.3, 0.55, 0.05, 0.05, GILT, { jitter: 0 })
  for (const dx of [-0.25, 0, 0.25]) g.box(1.4 + dx, 1.36, 1.3, 0.05, 0.22, 0.05, GILT, { jitter: 0 })
  g.cyl(2.05, 0.86, 1.3, 0.16, 0.12, 0.14, GILT, 6, { jitter: 0 })
  if (level === 3) return
  // Hiram's foundry (1 Kings 7:13): a furnace for the bronze, a pillar newly cast, ingots.
  g.cyl(-2.0, 0.06, 1.4, 0.6, 0.75, 1.5, '#a85a35', 8)
  g.cyl(-2.0, 1.56, 1.4, 0.32, 0.5, 0.5, '#8a4a2c', 8)
  g.box(-2.0, 0.3, 2.07, 0.4, 0.35, 0.06, EMBER, { jitter: 0 })
  pillar(g, 2.15, -0.6, level >= 5 ? 2.6 : 2.3)
  for (let i = 0; i < 3; i++) g.box(-0.8 + i * 0.25, 0.08 + (i === 1 ? 0.12 : 0), 1.7, 0.22, 0.12, 0.5, '#c27a3a', { jitter: 0.08 })
  if (level === 4) return
  // Swords into ploughshares (Isaiah 2:4): a rack of new ploughshares and sickles, a plough.
  g.box(0.2, 0.06, 1.9, 1.4, 0.12, 0.12, C.woodDark, { jitter: 0 })
  g.box(0.2, 0.9, 1.9, 1.4, 0.1, 0.1, C.woodDark, { jitter: 0 })
  for (let i = 0; i < 4; i++) g.box(-0.35 + i * 0.36, 0.2, 1.95, 0.22, 0.65, 0.05, i % 2 ? '#8c8c96' : '#b0b0ba', { jitter: 0 })
  g.box(1.0, 0.25, 2.05, 1.4, 0.08, 0.08, C.wood, { rz: 0.35, ry: 0.4, jitter: 0 })
  g.box(0.4, 0.06, 1.8, 0.3, 0.3, 0.1, '#9a9aa4', { ry: 0.4, jitter: 0 })
  g.box(-0.3, 2.85, -1.85, 0.06, 1.1, 0.06, C.woodDark, { jitter: 0 })
  g.box(0.05, 3.55, -1.85, 0.6, 0.4, 0.04, C.saffron, { jitter: 0.03 })
}

// ── The apiary: wild bees in the rock → clay hives → a bee garden → hives among flowers → milk and honey ──

const HONEY = '#f0b32e'
const BLOOMS = ['#d65a8a', C.saffron, '#c9a3e0', '#f4efe4', C.madder]

/** A patch of flowers: a bush of leaves with blooms on top. */
function flowerBush(g: Geo, x: number, z: number, k: number, s = 1) {
  blob(g, x, 0.25 * s, z, 0.38 * s, 0.25 * s, 0.38 * s, k % 2 ? '#6f9a3c' : '#5f8a34', k)
  for (let i = 0; i < 3; i++) {
    const a = k + i * 2.1
    blob(g, x + Math.sin(a) * 0.2 * s, 0.46 * s, z + Math.cos(a) * 0.2 * s, 0.14 * s, 0.08 * s, 0.14 * s, BLOOMS[(k + i) % BLOOMS.length], a)
  }
}

/** A clay hive: a cylinder lying along z on (x, y, z), its dark entrance towards +z. */
function clayHive(g: Geo, x: number, y: number, z: number) {
  g.cyl(x, y + 0.24 - 0.45, z, 0.24, 0.24, 0.9, '#dc8f58', 8, { rx: Math.PI / 2 })
  g.cyl(x, y + 0.23, z + 0.455, 0.12, 0.12, 0.02, C.dark, 6, { rx: Math.PI / 2, jitter: 0 })
}

/** A straw skep: a beehive dome with bands round it. */
function skep(g: Geo, x: number, z: number) {
  g.cyl(x, 0.06, z, 0.4, 0.45, 0.35, C.limeDark, 7)
  g.cyl(x, 0.41, z, 0.38, 0.42, 0.35, STRAW, 8)
  g.cone(x, 0.76, z, 0.4, 0.45, '#cfb46e', 8)
  g.box(x, 0.45, z + 0.4, 0.14, 0.1, 0.05, C.dark, { jitter: 0 })
}

function apiary(g: Geo, level: number, rand: () => number) {
  yardFloor(g, 5.9, 4.9, '#a9b065')
  if (level === 1) {
    // A rock with a cleft where the wild bees keep their comb (Judges 14:8), wild flowers.
    blob(g, -0.6, 0.6, -0.9, 1.6, 1.1, 1.1, '#cdbb98')
    blob(g, 0.6, 0.45, -1.2, 1.0, 0.85, 0.9, '#bcaa86', 1)
    g.box(-0.4, 0.35, 0.12, 0.5, 0.85, 0.1, C.dark, { jitter: 0 })
    blob(g, -0.4, 0.75, 0.22, 0.24, 0.3, 0.08, HONEY)
    for (let i = 0; i < 5; i++) flowerBush(g, -2.0 + i * 0.95 + rand() * 0.2, 1.3 + (i % 2) * 0.5, i, 0.8)
    basket(g, 1.6, 0.7, HONEY, 0.8)
    return
  }
  // Clay hives stacked in a wall of mud, as at Tel Rehov; more rows as it grows.
  const stacks = level >= 3 ? 2 : 1
  for (let s = 0; s < stacks; s++) {
    const x0 = s === 0 ? -1.6 : 0.4
    const rows = level >= 3 ? 2 : 1
    g.box(x0 + 0.6, 0.06, -1.95, 1.8, rows * 0.5 + 0.1, 0.6, C.mudDark)
    for (let r = 0; r < rows; r++) for (let i = 0; i < 3; i++) clayHive(g, x0 + i * 0.6, 0.06 + r * 0.5, -1.5)
  }
  // A smoker pot and a honey jar by the hives.
  jar(g, 2.3, -1.0, 0.9, C.mudDark)
  blob(g, 2.3, 0.95, -1.0, 0.12, 0.16, 0.12, '#d9d3cc')
  if (level === 2) {
    for (let i = 0; i < 4; i++) flowerBush(g, -2.0 + i * 1.2, 1.4, i)
    return
  }
  // The bee garden: beds of flowers in front of the hives, a low wattle fence.
  const beds = level >= 4 ? 3 : 2
  for (let b = 0; b < beds; b++) {
    const z = 0.2 + b * 0.9
    for (let i = 0; i < 5; i++) flowerBush(g, -2.2 + i * 0.9 + (b % 2) * 0.4, z, i + b * 2, 0.9)
  }
  if (level === 3) {
    rails(g, -2.7, 2.2, 2.7, 2.2, 0.6, 1.2)
    return
  }
  // Straw skeps among the flowers, a shade for the beekeeper.
  for (const [x, z] of [[2.3, 0.3], [2.4, 1.4]]) skep(g, x, z)
  for (const [px, pz] of [[1.6, -2.0], [2.8, -2.0]]) post(g, px, 0.06, pz, 1.9, C.wood)
  awning(g, 2.2, 1.95, -2.1, 1.5, 1.0, 0.2, C.saffron, { stripe: C.cream, n: 2 })
  if (level === 4) return
  // Milk and honey (Exodus 3:8): a stall of honey jars, a goat.
  g.box(-2.2, 0.06, 2.0, 1.4, 0.7, 0.55, C.wood)
  for (let i = 0; i < 4; i++) g.cyl(-2.7 + i * 0.32, 0.76, 2.0, 0.11, 0.13, 0.26, HONEY, 6, { jitter: 0 })
  awning(g, -2.2, 1.7, 1.6, 1.6, 0.8, 0.25, C.madder, { stripe: C.cream, n: 3 })
  for (const x of [-2.9, -1.5]) post(g, x, 0.06, 2.35, 1.4, C.wood)
  inFrame(g, 0.2, 2.1, 0.3, 0.7, () => {
    for (const [lx, lz] of [[-0.4, -0.2], [-0.4, 0.2], [0.4, -0.2], [0.4, 0.2]]) g.box(lx, 0, lz, 0.12, 0.55, 0.12, '#4a3d34', { jitter: 0 })
    g.box(0, 0.55, 0, 1.1, 0.5, 0.5, '#f1ebe0')
    g.box(0.65, 0.85, 0, 0.35, 0.35, 0.3, '#f1ebe0')
    for (const z of [-0.08, 0.08]) g.box(0.6, 1.1, z, 0.06, 0.25, 0.06, '#8a7a6a', { rz: 0.4, jitter: 0 })
  })
}

// ── Things standing about a yard (placed by plotSpace.ts YARD_PROPS); each is drawn round its own origin ──

export type PropId = 'fire' | 'garden' | 'washing' | 'tree' | 'bench' | 'jars' | 'cart' | 'dovecote' | 'flowers' | 'pots' | 'hay' | 'border' | 'shade'

export const PROP: Record<PropId, (g: Geo) => void> = {
  /** Big clay pots with herbs and a rosemary bush. */
  pots(g) {
    for (const [x, z, s, c] of [[0, 0, 1, '#7d9c4a'], [0.75, 0.25, 0.75, '#5f8a4a'], [-0.55, 0.5, 0.65, '#93ae55']] as const) {
      g.cyl(x, 0, z, 0.34 * s, 0.24 * s, 0.55 * s, '#b9693f', 9)
      g.cyl(x, 0.55 * s, z, 0.39 * s, 0.39 * s, 0.08 * s, '#cf8152', 9)
      leafy(g, x, 0.85 * s, z, 0.46 * s, 0.4 * s, 0.46 * s, c)
      for (let i = 0; i < 5; i++) blob(g, x + Math.cos(i * 1.3) * 0.34 * s, (0.95 + (i % 2) * 0.16) * s, z + Math.sin(i * 1.3) * 0.34 * s, 0.07, 0.07, 0.07, ['#f4efe4', '#d65a8a', '#c9a3e0'][i % 3])
    }
  },
  /** A hayrick with a ladder of light through it, a fork stuck in. */
  hay(g) {
    leafy(g, 0, 0.55, 0, 1.15, 0.75, 1.05, '#d9b454')
    leafy(g, 0.1, 1.15, 0, 0.78, 0.6, 0.72, '#e7c566')
    leafy(g, -1.05, 0.22, 0.6, 0.42, 0.28, 0.42, '#d9b454', 1, 0)
    g.box(0.85, 0.1, 0.55, 0.06, 1.9, 0.06, C.wood, { rz: 0.3, rx: -0.2, jitter: 0 })
  },
  /** A border of flowers and low bushes edged with stones. */
  border(g) {
    g.box(0, 0, 0, 3.2, 0.1, 1.1, '#8a6040', { jitter: 0.04 })
    for (let i = 0; i < 9; i++) for (const z of [-0.62, 0.62]) g.box(-1.6 + i * 0.4, 0, z, 0.34, 0.2, 0.2, i % 2 ? C.lime : C.limeDark, { ry: i * 0.7, jitter: 0.1 })
    for (let i = 0; i < 7; i++) leafy(g, -1.35 + i * 0.45, 0.32, (i % 2 ? 0.2 : -0.2), 0.36, 0.34 + (i % 3) * 0.06, 0.34, i % 2 ? '#6f9a3c' : '#86ad4c', 1, 0)
    for (let i = 0; i < 22; i++) blob(g, -1.5 + ((i * 0.37) % 3), 0.55 + ((i * 7) % 5) * 0.05, -0.4 + ((i * 0.23) % 0.85), 0.09, 0.08, 0.09, BLOOMS[i % BLOOMS.length])
  },
  /** A vine-grown shade: a rug, cushions and a low table with bread and a jug (Micah 4:4). */
  shade(g) {
    for (const x of [-1.7, 1.7]) for (const z of [-1.2, 1.2]) loft(g, [[x, 0, z, 0.1, 0.1], [x * 0.98, 1.2, z, 0.08, 0.08], [x, 2.3, z, 0.08, 0.08]], C.wood, { sides: 6 })
    for (const z of [-1.2, 1.2]) g.box(0, 2.26, z, 4, 0.13, 0.13, C.woodDark, { jitter: 0 })
    for (let i = 0; i < 6; i++) g.box(-1.75 + i * 0.7, 2.38, 0, 0.09, 0.09, 3, C.wood, { jitter: 0.05 })
    for (let i = 0; i < 9; i++) leafy(g, -1.7 + (i % 3) * 1.65 + (i % 2) * 0.2, 2.56, -1.05 + Math.floor(i / 3) * 1.05, 0.62, 0.22, 0.52, i % 2 ? '#7fa644' : '#6b9138', 1, 0)
    for (let i = 0; i < 6; i++) blob(g, -1.5 + i * 0.6, 2.12, i % 2 ? 1.1 : -0.9, 0.13, 0.2, 0.13, '#7a3a8c')
    rugFlat(g, 0, 0.02, 0, 3, 2, C.madder, C.saffron)
    g.box(0, 0.05, 0, 1.2, 0.32, 0.75, C.wood)
    for (const [x, z, c] of [[-1.05, 0.2, C.indigo], [1.05, -0.1, C.saffron], [0.1, 0.8, C.indigo], [-0.2, -0.8, '#7a3a8c']] as const) leafy(g, x, 0.18, z, 0.34, 0.16, 0.3, c, 1, 0)
    blob(g, -0.2, 0.46, 0.05, 0.2, 0.11, 0.16, '#c98a44')
    g.cyl(0.3, 0.37, 0, 0.07, 0.12, 0.3, '#b9693f', 8)
  },
  /** A cooking fire in a ring of stones, a pot on three sticks, two stools. */
  fire(g) {
    for (let i = 0; i < 8; i++) g.box(Math.sin(i * 0.785) * 0.6, 0, Math.cos(i * 0.785) * 0.6, 0.3, 0.2, 0.26, C.limeDark, { ry: i * 0.785 })
    g.cone(0, 0.02, 0, 0.3, 0.42, '#f08a2a', 5, { jitter: 0 })
    g.cone(0.1, 0.02, 0.05, 0.16, 0.3, '#ffd15a', 4, { jitter: 0 })
    for (let i = 0; i < 3; i++) g.box(Math.sin(i * 2.1) * 0.5, 0, Math.cos(i * 2.1) * 0.5, 0.06, 1.35, 0.06, C.woodDark, { rz: Math.sin(i * 2.1) * 0.36, rx: -Math.cos(i * 2.1) * 0.36, jitter: 0 })
    g.cyl(0, 0.55, 0, 0.24, 0.18, 0.28, '#3a302a', 7)
    for (const [x, z] of [[1.2, 0.5], [-0.9, 1.0]]) g.cyl(x, 0, z, 0.24, 0.2, 0.36, C.wood, 6)
    rugFlat(g, -1.3, 0.03, -0.6, 1.4, 0.9, C.madder, C.cream, 0.5)
  },
  /** A kitchen garden: three beds of greens, a scarecrow. */
  garden(g) {
    for (let r = 0; r < 3; r++) {
      g.box(0, 0, -1.1 + r * 1.1, 4.6, 0.14, 0.8, '#7d5132', { jitter: 0.04 })
      for (let i = 0; i < 7; i++) blob(g, -2 + i * 0.66, 0.26, -1.1 + r * 1.1, 0.24, 0.2, 0.24, r === 1 ? '#8fb04a' : i % 2 ? '#6f9a3c' : '#5f8a34', i)
    }
    g.box(2.7, 0, 0, 0.08, 1.7, 0.08, C.woodDark, { jitter: 0 })
    g.box(2.7, 1.1, 0, 1.1, 0.07, 0.07, C.woodDark, { jitter: 0 })
    g.box(2.7, 0.75, 0, 0.5, 0.6, 0.1, C.indigo)
    g.cyl(2.7, 1.45, 0, 0.16, 0.16, 0.26, '#e0c26a', 6)
    g.cone(2.7, 1.68, 0, 0.3, 0.2, '#b59a55', 7)
  },
  /** A washing line between two poles: cloths in the family's colours. */
  washing(g) {
    for (const x of [-1.9, 1.9]) g.box(x, 0, 0, 0.1, 2.0, 0.1, C.wood, { jitter: 0 })
    g.box(0, 1.9, 0, 3.8, 0.03, 0.03, C.cream, { jitter: 0 })
    const cloths: [number, number, string][] = [[-1.3, 0.9, C.cream], [-0.45, 1.1, C.madder], [0.4, 0.7, C.saffron], [1.2, 1.0, C.indigo]]
    for (const [x, h, col] of cloths) g.box(x, 1.9 - h, 0, 0.62, h, 0.04, col, { jitter: 0.04 })
  },
  /** An olive tree in a ring of stones. */
  tree(g) {
    for (let i = 0; i < 7; i++) g.box(Math.sin(i * 0.9) * 0.9, 0, Math.cos(i * 0.9) * 0.9, 0.4, 0.22, 0.3, C.limeDark, { ry: i * 0.9 })
    olive(g, 0, 0, 1.5)
  },
  /** A fig tree with a stone bench in its shade. */
  bench(g) {
    g.cyl(0, 0, 0, 0.16, 0.24, 1.7, C.trunk, 6)
    blob(g, 0, 2.5, 0, 1.7, 1.1, 1.6, '#5f8a34')
    blob(g, 0.9, 2.0, 0.5, 1.0, 0.7, 1.0, '#6f9a3c', 1)
    blob(g, -0.8, 2.1, -0.4, 1.0, 0.7, 0.9, '#567d30', 2)
    for (const x of [-0.7, 0.7]) g.box(x, 0, 1.5, 0.3, 0.4, 0.5, C.limeDark)
    g.box(0, 0.4, 1.5, 1.9, 0.14, 0.6, C.lime)
  },
  /** Jars and sacks waiting by the gate. */
  jars(g) {
    jar(g, 0, 0, 1.2)
    jar(g, 0.7, 0.2, 0.9, C.mudDark)
    jar(g, 0.3, 0.7, 1)
    sack(g, -0.8, 0.3)
    sack(g, -0.6, -0.5, 1)
  },
  /** A two-wheeled cart with a load of stone. */
  cart(g) {
    g.box(0, 0.55, 0, 2.2, 0.12, 1.2, C.wood)
    for (const z of [-0.6, 0.6]) g.box(0, 0.67, z, 2.2, 0.4, 0.07, C.woodDark, { jitter: 0 })
    g.box(-1.1, 0.67, 0, 0.07, 0.4, 1.2, C.woodDark, { jitter: 0 })
    for (const z of [-0.72, 0.72]) g.cyl(0, 0.49, z, 0.55, 0.55, 0.12, C.woodDark, 10, { rx: Math.PI / 2 })
    for (const z of [-0.35, 0.35]) g.box(1.9, 0.5, z, 1.7, 0.07, 0.07, C.wood, { rz: -0.12, jitter: 0 })
    for (let i = 0; i < 5; i++) g.box(-0.6 + (i % 3) * 0.55, 0.67 + (i > 2 ? 0.3 : 0), -0.2 + (i % 2) * 0.4, 0.5, 0.3, 0.42, C.lime, { ry: i * 0.5 })
  },
  /** A round dovecote with a thatched cone. */
  dovecote(g) {
    g.cyl(0, 0, 0, 1.0, 1.15, 2.6, C.plaster, 10)
    g.cone(0, 2.6, 0, 1.3, 1.2, '#b59a55', 10)
    for (let r = 0; r < 2; r++) for (let i = 0; i < 5; i++) g.box(Math.sin(i * 1.26 + r * 0.6) * 1.04, 1.2 + r * 0.7, Math.cos(i * 1.26 + r * 0.6) * 1.04, 0.2, 0.2, 0.1, C.dark, { ry: i * 1.26 + r * 0.6, jitter: 0 })
    for (const [x, y, z] of [[0.3, 3.82, 0], [-0.95, 2.62, 0.5]]) g.box(x, y, z, 0.26, 0.14, 0.12, '#f4f0e8', { jitter: 0 })
  },
  /** Pots of flowers by the door. */
  flowers(g) {
    const blooms = [C.madder, C.saffron, '#c9a3e0']
    for (let i = 0; i < 3; i++) {
      pot(g, i * 0.55 - 0.55, 0, (i % 2) * 0.3, 1 + (i % 2) * 0.2)
      blob(g, i * 0.55 - 0.55, 0.66 + (i % 2) * 0.1, (i % 2) * 0.3, 0.26, 0.2, 0.26, '#6f9a3c', i)
      blob(g, i * 0.55 - 0.55, 0.84 + (i % 2) * 0.1, (i % 2) * 0.3, 0.16, 0.1, 0.16, blooms[i], i)
    }
  },
}

/** A sheep, standing (the lost one in the hills round the homestead): facing +x, about 1.3 tall. */
export function sheepGeometry(): BufferGeometry {
  return make('sheep', 79, (g) => {
    for (const [x, z] of [[-0.4, -0.22], [-0.4, 0.22], [0.4, -0.22], [0.4, 0.22]]) g.box(x, 0, z, 0.12, 0.5, 0.12, '#3a302a', { jitter: 0 })
    blob(g, 0, 0.85, 0, 0.85, 0.52, 0.55, '#f4efe4')
    blob(g, -0.5, 0.95, 0, 0.4, 0.36, 0.42, '#ece5d6', 1)
    g.box(0.85, 0.85, 0, 0.42, 0.38, 0.34, '#4a3d34')
    for (const z of [-0.2, 0.2]) g.box(0.78, 1.12, z, 0.1, 0.1, 0.16, '#4a3d34', { jitter: 0 })
  })
}

// ── Empty spots and building sites ──

/** Footprint (w × d) of each building's spot, for the site markers, scaffolds and tap boxes. */
export const FOOTPRINT: Record<YardSpot, [number, number]> = {
  house: [9.2, 9.2],
  well: [4.6, 4.6],
  wall: [7.4, 2.4],
  store: [6.2, 5.4],
  workshop: [5.6, 4.4],
  fold: [7, 7],
  grove: [6.6, 6.2],
  kiln: [5, 4.4],
  bake: [4.2, 4.2],
  stable: [6, 5],
  vineyard: [10, 7.5],
  weaver: [6, 5],
  smithy: [5.6, 4.6],
  apiary: [6, 5],
}

/** An empty spot: surveyor's pegs and a string round the ground. */
function emptySite(g: Geo, w: number, d: number) {
  g.box(0, 0, 0, w - 0.4, 0.04, d - 0.4, '#d8bb88', { jitter: 0.02 })
  const corners: [number, number][] = [[-w / 2 + 0.4, -d / 2 + 0.4], [w / 2 - 0.4, -d / 2 + 0.4], [w / 2 - 0.4, d / 2 - 0.4], [-w / 2 + 0.4, d / 2 - 0.4]]
  for (const [x, z] of corners) g.box(x, 0, z, 0.12, 0.7, 0.12, C.wood, { jitter: 0 })
  for (let i = 0; i < 4; i++) {
    const [ax, az] = corners[i]
    const [bx, bz] = corners[(i + 1) % 4]
    const len = Math.hypot(bx - ax, bz - az)
    g.box((ax + bx) / 2, 0.55, (az + bz) / 2, len, 0.03, 0.03, '#efe3c6', { ry: -Math.atan2(bz - az, bx - ax), jitter: 0 })
  }
}

/** Scaffolding round a building going up: poles, ledgers, planks, a ladder, a heap of stone. */
function scaffold(g: Geo, w: number, d: number, h: number) {
  const hw = w / 2 + 0.25
  const hd = d / 2 + 0.25
  const top = Math.max(2.2, h)
  const xs = [-hw, 0, hw]
  const zs = [-hd, hd]
  for (const x of xs) for (const z of zs) g.cyl(x, 0, z, 0.07, 0.07, top + 0.6, C.wood, 5, { jitter: 0.1 })
  for (const z of [-hd / 3, hd / 3]) for (const x of [-hw, hw]) g.cyl(x, 0, z, 0.07, 0.07, top + 0.6, C.wood, 5, { jitter: 0.1 })
  const levels = top > 4 ? [top * 0.45, top] : [top]
  for (const y of levels) {
    for (const z of zs) g.box(0, y, z, 2 * hw + 0.2, 0.08, 0.08, C.woodDark, { jitter: 0 })
    for (const x of [-hw, hw]) g.box(x, y, 0, 0.08, 0.08, 2 * hd + 0.2, C.woodDark, { jitter: 0 })
    // Planks along the front.
    g.box(0, y + 0.08, hd + 0.05, 2 * hw, 0.06, 0.6, '#c8a06a', { jitter: 0.05 })
  }
  // A cross brace and a ladder.
  const len = Math.hypot(hw, top)
  g.box(-hw / 2, top / 2 - len / 2, -hd - 0.05, 0.06, len, 0.06, C.woodDark, { rz: Math.atan2(hw, top), jitter: 0 })
  for (const x of [hw * 0.55, hw * 0.55 + 0.5]) g.box(x, 0, hd + 0.75, 0.07, top + 0.4, 0.07, C.wood, { rx: -0.25, jitter: 0 })
  for (let i = 1; i < top / 0.45; i++) g.box(hw * 0.55 + 0.25, i * 0.45 * Math.cos(0.25), hd + 0.75 + i * 0.45 * Math.sin(0.25), 0.5, 0.05, 0.05, C.woodDark, { jitter: 0 })
  // Stone and timber waiting at the front.
  for (let i = 0; i < 6; i++) g.box(-hw + 0.7 + (i % 3) * 0.5, 0.02 + (i > 2 ? 0.34 : 0), hd + 0.9 + (i % 2) * 0.12, 0.45, 0.34, 0.42, C.lime, { ry: i * 0.4 })
  log(g, -hw + 1.0, 0.16, hd + 1.6, 2.2, 0.13)
  log(g, -hw + 1.0, 0.16, hd + 1.9, 2.2, 0.13)
}

// ── The catalogue ───────────────────────────────────────────────────────

export type Spot = YardSpot

/** The levels the models are drawn for; higher levels (shared/src/plot.ts) keep the top model. */
const MODELLED: Record<YardSpot, number> = { house: 12, well: 5, wall: 5, store: 5, workshop: 5, fold: 5, grove: 5, kiln: 4, bake: 4, stable: 4, vineyard: 5, weaver: 5, smithy: 5, apiary: 5 }

const cache = new Map<string, BufferGeometry>()
const make = (key: string, seed: number, f: (g: Geo, rand: () => number) => void): BufferGeometry => {
  let geo = cache.get(key)
  if (!geo) {
    const rand = rng(seed)
    const g = new Geo(rand)
    f(g, rand)
    // Shade baked into the colours: where walls meet the ground and each other (ao.ts).
    geo = g.build(3, { ao: { ground: () => 0 } })
    cache.set(key, geo)
  }
  return geo
}

/** The model of a building at a level (level 0 = the empty site; the Bakehouse's spot is a paved courtyard until it is built). Cached. */
export function buildingGeometry(spot: Spot, level: number): BufferGeometry {
  if (spot === 'bake' && level < 1) return make('courtyard', 31, courtyardSpot)
  const lv = Math.min(MODELLED[spot], Math.max(0, level))
  const [w, d] = FOOTPRINT[spot]
  if (lv === 0) return make(`${spot}:0`, 41, (g) => emptySite(g, w, d))
  return make(`${spot}:${lv}`, 50 + lv, (g, rand) => {
    switch (spot) {
      case 'house':
        drawHouse(g, lv)
        return dressHouse(g, lv)
      case 'well':
        return well(g, lv, rand)
      case 'store':
        return store(g, lv)
      case 'workshop':
        return workshop(g, lv)
      case 'fold':
        return fold(g, lv, rand)
      case 'grove':
        return grove(g, lv, rand)
      case 'kiln':
        return kiln(g, lv)
      case 'wall':
        return gate(g, lv)
      case 'bake':
        return bakehouse(g, lv)
      case 'stable':
        return stable(g, lv)
      case 'vineyard':
        return vineyard(g, lv, rand)
      case 'weaver':
        return weaver(g, lv)
      case 'smithy':
        return smithy(g, lv)
      case 'apiary':
        return apiary(g, lv, rand)
    }
  })
}

/** Scaffolding sized to a spot and the height of what is going up there. Cached. */
export function scaffoldGeometry(spot: Spot, height: number): BufferGeometry {
  const [w, d] = FOOTPRINT[spot]
  const h = Math.round(height * 2) / 2
  return make(`scaffold:${spot}:${h}`, 61, (g) => scaffold(g, spot === 'wall' ? w * 0.8 : w * 0.82, spot === 'wall' ? d : d * 0.82, h))
}

/** How tall a model stands (for its name tag and tap box). */
export const topOf = (geo: BufferGeometry) => geo.boundingBox?.max.y ?? 1
