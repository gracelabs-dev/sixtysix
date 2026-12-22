import { type BufferGeometry, Euler, Group, InstancedMesh, type Material, Matrix4, Quaternion, TorusGeometry, Vector3 } from 'three'
import { Geo, place } from '../../world/city3d/geo'
import { rng } from '../../world/city3d/space'
import type { Run } from '../sim'
import type { Particles, Puff } from './fx'
import { loft, type Ring } from '../../world/city3d/shapes'
import { E } from './props'

/**
 * Pharaoh's chariots (Exodus 14:9), facing −z: light Egyptian cars, open at
 * the back, two men in each, behind a pair of galloping horses. The camera
 * looks down on them from behind, so that is where the detail is. Every part
 * is instanced over both chariots with the props' own material, so they need
 * no shader of their own.
 */

const SKIN = '#b5774a'
const GOLD = '#efbe45'
const HUB: readonly [number, number, number] = [0.98, 0.62, 1.35]
/** The four horses' places: x within the pair, and the coat (0 cream, 1 chestnut). */
const PAIR: readonly [number, number][] = [
  [-0.47, 0],
  [0.47, 1],
]
/** Shoulders and hips: x, y, z, and which of the horse's legs it is (front ones first). */
const LEGS: readonly [number, number, number][] = [
  [-0.17, 1.02, -0.5],
  [0.17, 1.02, -0.5],
  [-0.19, 1.08, 0.56],
  [0.19, 1.08, 0.56],
]
const HORSE_Z = -1.65

function horse(seed: number, coat: string, dark: string, cloth: readonly string[]): BufferGeometry {
  const g = new Geo(rng(seed))
  // Rump, barrel, chest.
  loft(g, [[0, 1.24, 0.86, 0.06, 0.08], [0, 1.27, 0.78, 0.25, 0.25], [0, 1.27, 0.5, 0.34, 0.34], [0, 1.2, 0.1, 0.32, 0.33], [0, 1.2, -0.3, 0.31, 0.36], [0, 1.24, -0.62, 0.26, 0.34], [0, 1.26, -0.84, 0.12, 0.18]], coat, { sides: 8 })
  // The arched neck and the head, nose down.
  loft(g, [[0, 1.3, -0.5, 0.16, 0.3], [0, 1.62, -0.8, 0.14, 0.23], [0, 1.92, -1, 0.12, 0.18], [0, 2.14, -1.06, 0.09, 0.12]], coat)
  loft(g, [[0, 2.2, -0.95, 0.07, 0.09], [0, 2.18, -1.1, 0.13, 0.15], [0, 2.02, -1.34, 0.105, 0.125], [0, 1.84, -1.56, 0.08, 0.085], [0, 1.78, -1.64, 0.06, 0.05]], [coat, coat, coat, dark])
  for (const x of [-0.075, 0.075]) g.cone(x, 2.24, -1.0, 0.05, 0.19, coat, 5, { rz: x * -2 })
  // Mane and a streaming tail.
  loft(g, [[0, 2.28, -0.98, 0.045, 0.07], [0, 2.08, -0.8, 0.05, 0.12], [0, 1.8, -0.58, 0.05, 0.12], [0, 1.56, -0.34, 0.03, 0.05]], dark, { sides: 6 })
  loft(g, [[0, 1.42, 0.8, 0.05, 0.05], [0, 1.44, 1.02, 0.09, 0.08], [0, 1.24, 1.26, 0.12, 0.09], [0, 0.94, 1.42, 0.09, 0.06], [0, 0.72, 1.48, 0.02, 0.02]], dark, { sides: 7 })
  // The striped cloth over the back, edged in gold; a broad collar.
  const back: Ring[] = []
  for (let i = 0; i <= 8; i++) back.push([0, 1.225 + (i > 5 ? 0.02 : 0), -0.32 + i * 0.105, 0.35 + (i > 5 ? 0.015 : 0), 0.385])
  loft(g, back, [GOLD, ...cloth, ...cloth, ...cloth, GOLD].slice(0, 7).concat(GOLD), { sides: 8 })
  loft(g, [[0, 1.3, -0.62, 0.225, 0.345], [0, 1.4, -0.72, 0.205, 0.31]], GOLD, { sides: 8 })
  loft(g, [[0, 1.41, -0.72, 0.19, 0.295], [0, 1.5, -0.79, 0.175, 0.265]], cloth[0], { sides: 8 })
  // Bridle and ostrich plumes.
  loft(g, [[0, 2.13, -1.18, 0.14, 0.15], [0, 2.1, -1.22, 0.135, 0.145]], GOLD, { sides: 8 })
  g.cyl(0, 2.3, -1.06, 0.06, 0.08, 0.08, GOLD, 8)
  for (const [x, c] of [[-0.07, cloth[0]], [0, '#fff6e2'], [0.07, cloth[1]]] as const)
    loft(g, [[x * 0.4, 2.36, -1.06, 0.03, 0.03], [x, 2.6, -1.07, 0.07, 0.05], [x * 1.7, 2.8, -0.98, 0.075, 0.05], [x * 2.1, 2.86, -0.84, 0.02, 0.02]], c, { sides: 6 })
  return g.build(2)
}

/** The leg down to the knee, hanging from its joint at the origin; and from the knee to the hoof. */
function legs(coat: string, dark: string): [BufferGeometry, BufferGeometry] {
  const a = new Geo(rng(3))
  loft(a, [[0, 0.16, 0, 0.09, 0.12], [0, 0.02, 0, 0.13, 0.19], [0, -0.22, 0, 0.095, 0.125], [0, -0.5, 0, 0.065, 0.075], [0, -0.56, 0, 0.04, 0.04]], coat, { sides: 7 })
  const b = new Geo(rng(4))
  loft(b, [[0, 0.05, 0, 0.055, 0.06], [0, -0.05, 0, 0.066, 0.07], [0, -0.3, 0, 0.045, 0.05], [0, -0.4, 0, 0.06, 0.066], [0, -0.45, -0.02, 0.075, 0.085], [0, -0.54, -0.04, 0.088, 0.1]], [coat, dark, dark, '#2b2019', '#2b2019'], { sides: 7 })
  return [a.build(2), b.build(2)]
}

/** One man, standing: kilt, chest, broad collar, head; `reach` puts his arms forward to the reins. */
function man(g: Geo, x: number, z: number, crown: 'blue' | 'nemes' | 'wig', reach: boolean) {
  const at = (rings: readonly Ring[]): Ring[] => rings.map(([a, b, c, w, h]) => [a + x, b, c + z, w, h])
  for (const s of [-0.11, 0.11]) loft(g, at([[s, 0.82, 0, 0.08, 0.09], [s, 1.2, 0, 0.1, 0.11]]), SKIN, { sides: 6 })
  loft(g, at([[0, 1.08, 0.02, 0.25, 0.22], [0, 1.2, 0.01, 0.25, 0.21], [0, 1.46, 0, 0.19, 0.15]]), ['#e4d9bd', E.linen], { sides: 8 })
  loft(g, at([[0, 1.43, 0, 0.2, 0.16], [0, 1.51, 0, 0.195, 0.155]]), GOLD, { sides: 8 })
  loft(g, at([[0, 1.48, 0, 0.18, 0.14], [0, 1.68, -0.02, 0.22, 0.155], [0, 1.86, -0.05, 0.25, 0.15], [0, 1.95, -0.06, 0.13, 0.11], [0, 2.02, -0.06, 0.08, 0.08]]), SKIN, { sides: 8 })
  loft(g, at([[0, 1.83, -0.05, 0.265, 0.17], [0, 1.9, -0.055, 0.225, 0.155], [0, 1.96, -0.06, 0.15, 0.13], [0, 1.99, -0.06, 0.11, 0.1]]), [GOLD, '#2f6fb8', GOLD], { sides: 9 })
  loft(g, at([[0, 1.98, -0.07, 0.09, 0.1], [0, 2.08, -0.08, 0.145, 0.155], [0, 2.22, -0.08, 0.155, 0.165], [0, 2.32, -0.07, 0.1, 0.11]]), SKIN, { sides: 9 })
  if (crown === 'blue') {
    // The blue crown of war: a tall helmet swept back, a gold band, two ribbons behind.
    loft(g, at([[0, 2.16, -0.06, 0.18, 0.19], [0, 2.22, -0.05, 0.185, 0.195]]), GOLD, { sides: 9 })
    loft(g, at([[0, 2.21, -0.05, 0.18, 0.19], [0, 2.36, 0, 0.225, 0.225], [0, 2.52, 0.07, 0.19, 0.2], [0, 2.62, 0.14, 0.08, 0.1]]), '#2c66b4', { sides: 9 })
    for (const s of [-0.05, 0.05]) loft(g, at([[s, 2.18, 0.13, 0.035, 0.015], [s * 1.5, 1.98, 0.22, 0.04, 0.015], [s * 1.9, 1.7, 0.27, 0.045, 0.012]]), GOLD, { sides: 4 })
    g.cone(x, 2.26, z - 0.25, 0.04, 0.16, GOLD, 5)
  } else if (crown === 'nemes') {
    // The striped head cloth, spreading to the shoulders and gathered in a tail.
    loft(
      g,
      at([[0, 2.35, -0.06, 0.12, 0.13], [0, 2.3, -0.05, 0.175, 0.18], [0, 2.22, -0.03, 0.2, 0.19], [0, 2.14, -0.01, 0.225, 0.18], [0, 2.06, 0.01, 0.245, 0.165], [0, 1.98, 0.02, 0.255, 0.15], [0, 1.9, 0.03, 0.24, 0.13]]),
      [GOLD, '#2c66b4', GOLD, '#2c66b4', GOLD, '#2c66b4'],
      { sides: 9 },
    )
    loft(g, at([[0, 1.94, 0.14, 0.07, 0.05], [0, 1.72, 0.18, 0.05, 0.04], [0, 1.55, 0.17, 0.035, 0.03]]), [GOLD, '#2c66b4'], { sides: 6 })
  } else {
    // A soldier's black wig with a red band.
    loft(g, at([[0, 2.38, -0.05, 0.09, 0.1], [0, 2.31, -0.04, 0.17, 0.18], [0, 2.16, -0.01, 0.2, 0.19], [0, 2.0, 0.03, 0.2, 0.15]]), '#2a211d', { sides: 8 })
    loft(g, at([[0, 2.24, -0.03, 0.195, 0.195], [0, 2.19, -0.02, 0.205, 0.2]]), '#c4472f', { sides: 8 })
  }
  const arm = (s: number, elbow: [number, number, number], hand: [number, number, number]) => {
    loft(g, at([[s * 0.23, 1.86, -0.05, 0.06, 0.07], [s * 0.27, 1.78, -0.06, 0.075, 0.08], [...elbow, 0.055, 0.055], [...hand, 0.045, 0.045]]), SKIN, { sides: 7 })
    const mid = elbow.map((e, i) => e + (hand[i] - e) * 0.62) as [number, number, number]
    const end = elbow.map((e, i) => e + (hand[i] - e) * 0.85) as [number, number, number]
    loft(g, at([[...mid, 0.062, 0.062], [...end, 0.058, 0.058]]), GOLD, { sides: 7 })
  }
  if (reach) for (const s of [-1, 1]) arm(s, [s * 0.3, 1.55, -0.2], [s * 0.12, 1.62, -0.5])
  else {
    // Spear up in one hand, the shield on the other arm.
    arm(1, [0.42, 1.66, 0.02], [0.4, 1.98, -0.14])
    arm(-1, [-0.36, 1.56, -0.1], [-0.3, 1.5, -0.34])
    const hx = x + 0.4
    loft(g, [[hx, 1.3, z + 0.12, 0.022, 0.022], [hx, 3.1, z - 0.58, 0.022, 0.022]], '#7a4c2a', { sides: 5 })
    loft(g, [[hx, 3.06, z - 0.565, 0.03, 0.03], [hx, 3.16, z - 0.605, 0.085, 0.02], [hx, 3.46, z - 0.73, 0.005, 0.005]], '#d9dde0', { sides: 4 })
    loft(g, [[hx, 2.9, z - 0.5, 0.04, 0.04], [hx, 2.98, z - 0.53, 0.06, 0.06]], '#c4472f', { sides: 6 })
  }
}

/** The outline of the car seen from above: from its open back corner round the front to the other. */
const RIM = 14
const rim = (i: number): [x: number, z: number, high: number] => {
  const a = (i / RIM) * Math.PI
  const c = Math.cos(a)
  const s = Math.sin(a)
  return [Math.sign(c) * Math.abs(c) ** 0.62 * 0.8, 1.62 - Math.abs(s) ** 0.7 * 1.02, 0.84 + 0.36 + 0.5 * Math.abs(s) ** 0.8]
}

function car(seed: number, paint: string, trim: string, crown: 'blue' | 'nemes'): BufferGeometry {
  const g = new Geo(rng(seed))
  const FLOOR = 0.8
  const floor: [number, number][] = []
  for (let i = 0; i <= RIM; i++) floor.push([rim(i)[0], rim(i)[1]])
  g.poly(floor, FLOOR - 0.09, FLOOR, E.woodDark, { topColor: '#a5713f' })
  // Woven leather straps across the floor.
  for (let i = 0; i < 5; i++) g.box(0, FLOOR, 0.84 + i * 0.17, 1.34 - (i === 0 ? 0.3 : 0), 0.012, 0.06, '#7d4e2b', { jitter: 0.03 })
  // The sides: painted outside with a gold band, leather inside, a gold rail on top.
  const rail: Ring[] = []
  for (let i = 0; i < RIM; i++) {
    const [ax, az, ah] = rim(i)
    const [bx, bz, bh] = rim(i + 1)
    const quad = (y0: number, y1: number, k: number, color: string, inside = false) => {
      const [px, pz, qx, qz] = [ax * k, 1.2 + (az - 1.2) * k, bx * k, 1.2 + (bz - 1.2) * k]
      const [a0, a1] = [FLOOR + (ah - FLOOR) * y0, FLOOR + (ah - FLOOR) * y1]
      const [b0, b1] = [FLOOR + (bh - FLOOR) * y0, FLOOR + (bh - FLOOR) * y1]
      const out = [px, a0, pz, px, a1, pz, qx, b1, qz, px, a0, pz, qx, b1, qz, qx, b0, qz]
      if (inside) for (let k = 0; k < 18; k += 9) for (let j = 0; j < 3; j++) [out[k + 3 + j], out[k + 6 + j]] = [out[k + 6 + j], out[k + 3 + j]]
      g.tris(out, color, 0.02)
    }
    quad(0, 0.3, 1.03, paint)
    quad(0.3, 0.42, 1.04, GOLD)
    quad(0.42, 0.8, 1.03, i % 2 ? trim : paint)
    quad(0.8, 1, 1.04, GOLD)
    quad(0, 1, 0.98, '#8b5530', true)
  }
  for (let i = 0; i <= RIM; i++) {
    const [x, z, h] = rim(i)
    rail.push([x, h, z, 0.05, 0.05])
  }
  loft(g, [[rail[0][0], FLOOR, rail[0][2], 0.045, 0.045], ...rail, [rail[RIM][0], FLOOR, rail[RIM][2], 0.045, 0.045]], GOLD, { sides: 6 })
  // Axle, pole and yoke with their gilded ends.
  loft(g, [[-1.12, HUB[1], HUB[2], 0.055, 0.055], [1.12, HUB[1], HUB[2], 0.055, 0.055]], E.woodDark, { sides: 7 })
  loft(g, [[0, 0.76, 1.2, 0.06, 0.06], [0, 0.78, 0.4, 0.06, 0.06], [0, 1.1, -0.7, 0.055, 0.055], [0, 1.62, -2.05, 0.05, 0.05]], E.wood, { sides: 7 })
  loft(g, [[-0.8, 1.56, -2.05, 0.03, 0.03], [-0.47, 1.68, -2.05, 0.05, 0.05], [0, 1.63, -2.05, 0.055, 0.055], [0.47, 1.68, -2.05, 0.05, 0.05], [0.8, 1.56, -2.05, 0.03, 0.03]], [GOLD, E.wood, E.wood, GOLD], { sides: 7 })
  // The crew, the driver on the left, and his reins to the yoke.
  man(g, -0.34, 1.2, crown, true)
  man(g, 0.32, 1.28, 'wig', false)
  for (const [x, hx] of [[-0.47, -0.46], [0.47, -0.22]] as const)
    for (const d of [-0.09, 0.09]) loft(g, [[hx, 1.62, 0.7, 0.014, 0.014], [(hx + x + d) / 2, 1.5, -0.6, 0.014, 0.014], [x + d, 1.74, -2.0, 0.014, 0.014]], '#5a2f1c', { sides: 3 })
  // The bow case slung on the side, a round-topped cowhide shield on the back rail.
  loft(g, [[0.88, 0.8, 1.5, 0.07, 0.08], [0.89, 1.2, 1.16, 0.09, 0.12], [0.89, 1.62, 0.84, 0.1, 0.15]], [paint === '#2c66b4' ? '#b8402c' : '#2c66b4', GOLD], { sides: 8 })
  for (let i = 0; i < 4; i++) loft(g, [[0.85 + (i % 2) * 0.07, 1.55, 0.9 - i * 0.02, 0.012, 0.012], [0.85 + (i % 2) * 0.09, 1.92, 0.66 - i * 0.05, 0.035, 0.012]], i % 2 ? '#fff6e2' : '#c4472f', { sides: 4 })
  const hide = '#f0e4cc'
  loft(g, [[-0.86, 0.78, 1.36, 0.03, 0.27], [-0.87, 1.2, 1.36, 0.035, 0.28], [-0.88, 1.42, 1.36, 0.035, 0.22], [-0.88, 1.52, 1.36, 0.03, 0.1]], [hide, '#7a4a2c', hide], { sides: 8 })
  return g.build(2)
}

/** A light wheel of six spokes, its axle along x. */
function wheel(): BufferGeometry {
  const g = new Geo(rng(9))
  const turn = place(0, 0, 0, { ry: Math.PI / 2 })
  for (const [r, t, c] of [[0.56, 0.06, '#6b4224'], [0.605, 0.035, GOLD]] as const) {
    const torus = new TorusGeometry(r, t, 4, 20)
    g.add(torus, turn, c, 0)
    torus.dispose()
  }
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * Math.PI * 2
    loft(g, [[0, Math.sin(a) * 0.08, Math.cos(a) * 0.08, 0.045, 0.045], [0, Math.sin(a) * 0.54, Math.cos(a) * 0.54, 0.028, 0.028]], '#9a6536', { sides: 5 })
  }
  loft(g, [[-0.16, 0, 0, 0.05, 0.05], [-0.1, 0, 0, 0.11, 0.11], [0.1, 0, 0, 0.11, 0.11], [0.16, 0, 0, 0.05, 0.05]], GOLD, { sides: 9 })
  return g.build(1)
}

const DUST: Puff = { max: 0.7, size: 0.5, grow: 2.4 }

const whole = new Matrix4()
const mount = new Matrix4()
const limb = new Matrix4()
const local = new Matrix4()
const e = new Euler()
const q = new Quaternion()
const v = new Vector3()
const ONE = new Vector3(1, 1, 1)

/** `out` = `parent`, then to (x, y, z), then turned. */
function joint(out: Matrix4, parent: Matrix4, x: number, y: number, z: number, rx: number, ry = 0, rz = 0): Matrix4 {
  return out.multiplyMatrices(parent, local.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), ONE))
}

export class Chariots {
  readonly root = new Group()
  /** What stands on the ground and gets baked shade. */
  readonly shaded: BufferGeometry[]
  private cars: InstancedMesh[]
  private horses: InstancedMesh[]
  private upper: InstancedMesh[]
  private lower: InstancedMesh[]
  private wheels: InstancedMesh
  private all: InstancedMesh[]
  private at = [99, 99]
  private x = [0, 0]
  private gait = 0
  private pace = 0
  private roll = 0

  constructor(mat: Material) {
    const coats = [
      ['#f3eadb', '#8a7663'],
      ['#a4623a', '#3a241a'],
    ]
    const cloths = [
      ['#c4472f', '#2f6fb8'],
      ['#2f6fb8', '#c4472f'],
    ]
    const make = (geo: BufferGeometry, n: number) => {
      const m = new InstancedMesh(geo, mat, n)
      m.castShadow = m.receiveShadow = true
      m.frustumCulled = false
      this.root.add(m)
      return m
    }
    this.cars = [make(car(800, '#2c66b4', '#c4472f', 'blue'), 1), make(car(801, '#b8402c', '#2c66b4', 'nemes'), 1)]
    this.horses = coats.map(([coat, dark], i) => make(horse(810 + i, coat, dark, cloths[i]), 2))
    const shapes = coats.map(([coat, dark]) => legs(coat, dark))
    this.upper = shapes.map(([a]) => make(a, 8))
    this.lower = shapes.map(([, b]) => make(b, 8))
    this.wheels = make(wheel(), 4)
    this.all = [...this.cars, ...this.horses, ...this.upper, ...this.lower, this.wheels]
    this.shaded = [...this.cars, ...this.horses].map((m) => m.geometry)
    this.root.visible = false
  }

  /** Behind the runner, nearer the higher `chase`; past them once they are caught. `real` is 0 while paused. */
  update(r: Run, real: number, dt: number, t: number, dust: Particles) {
    const chase = r.chase
    this.root.visible = chase > 0.03
    if (!this.root.visible) {
      this.at[0] = this.at[1] = 99
      return
    }
    const px = r.player.x
    for (let i = 0; i < 2; i++) {
      const side = i === 0 ? -1 : 1
      // Right behind you, one each side of your back (a phone held upright sees little of the next lanes up close).
      const z = 2.7 + i * 0.6 + (1 - Math.min(chase, 1)) * 10 - Math.max(0, chase - 1) * 5
      const x = Math.max(-3.9, Math.min(3.9, px + side * 1.42))
      const fresh = this.at[i] === 99
      if (dt > 0) {
        // Its own speed over the ground: the run's, and what it gains on you.
        if (i === 0) {
          const speed = Math.max(0, r.pace + (fresh ? 0 : (this.at[0] - z) / dt))
          this.pace += (speed - this.pace) * Math.min(1, dt * 6)
          this.gait += Math.min(this.pace / 5.2, 3.3) * Math.PI * 2 * dt
          this.roll -= (this.pace * dt) / 0.62
        }
      }
      // Swinging after the runner from side to side, a little late.
      const was = fresh ? x : this.x[i]
      this.x[i] = was + (x - was) * Math.min(1, dt * 7)
      this.at[i] = z
      const run = Math.min(1, this.pace / 8)
      const g = this.gait + i * 1.9
      const lean = Math.max(-0.22, Math.min(0.22, (x - this.x[i]) * 0.3))
      joint(whole, identity, this.x[i], 0, z, 0, -lean)

      joint(mount, whole, 0, Math.abs(Math.sin(g * 0.5)) * 0.05 * run, 0, Math.sin(g + 0.6) * 0.022 * run, 0, lean * 0.2 + Math.sin(g * 0.63) * 0.02 * run)
      this.cars[i].setMatrixAt(0, mount)
      for (let s = 0; s < 2; s++) this.wheels.setMatrixAt(i * 2 + s, joint(limb, whole, HUB[0] * (s ? 1 : -1), HUB[1], HUB[2], this.roll))

      for (let h = 0; h < 2; h++) {
        const a = g + h * 0.7
        // Up and down with the stride, nose and rump in turn; standing, they toss their heads a little.
        const idle = (1 - run) * Math.sin(t * 2.1 + h * 2 + i) * 0.02
        joint(mount, whole, PAIR[h][0], (0.05 + Math.sin(a + 1) * 0.09) * run, HORSE_Z + Math.sin(a) * 0.05 * run, Math.sin(a) * 0.085 * run + idle)
        const coat = PAIR[h][1]
        this.horses[coat].setMatrixAt(i, mount)
        for (let k = 0; k < 4; k++) {
          const [lx, ly, lz] = LEGS[k]
          const front = k < 2
          const swing = a + (front ? 0 : Math.PI * 0.85) + (k % 2) * 0.55
          const s = Math.sin(swing)
          const up = Math.max(0, Math.cos(swing))
          // Reaching forward the leg folds: the knee back, the hock forward.
          const thigh = front ? 0.12 + s * 0.8 : -0.2 + s * 0.72
          const shin = front ? -0.1 - up * 1.35 : 0.34 + up * 0.85 - Math.max(0, -s) * 0.3
          joint(limb, mount, lx, ly, lz, (front ? 0 : -0.14) * (1 - run) + thigh * run)
          this.upper[coat].setMatrixAt(i * 4 + k, limb)
          this.lower[coat].setMatrixAt(i * 4 + k, joint(limb, limb, 0, -0.5, 0, (front ? 0 : 0.16) * (1 - run) + shin * run))
        }
      }
      // Dust off the hooves and the wheels, low and to the outside, so it doesn't hide the runner.
      if (real > 0 && run > 0.4 && Math.random() < 0.75) {
        const wheelDust = Math.random() < 0.5
        dust.emit(DUST, this.x[i] + side * (0.3 + Math.random() * 0.9), 0.1, z + (wheelDust ? 1.7 : -0.9), side * Math.random() * 1.6, 0.5 + Math.random() * 0.9, 4)
      }
    }
    for (let i = 0; i < this.all.length; i++) this.all[i].instanceMatrix.needsUpdate = true
  }
}

const identity = new Matrix4()
