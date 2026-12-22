import { Bone, BufferAttribute, BufferGeometry, Color, Float32BufferAttribute, Skeleton, Uint16BufferAttribute } from 'three'

/**
 * The runner's body, built in code: rings of points round the limbs, torso,
 * tunic and cloak, each point tied to one to three bones, so sleeves, knees
 * and the tunic's skirt bend softly. One mesh with a colour per point: one
 * draw call. About 2.2 tall, feet on y = 0, facing −z, the way the run goes;
 * `runner.ts` moves the bones.
 */

export interface RunnerColors {
  /** The cloak. */
  cloak: string
  /** Sash, hems and headband. */
  trim: string
  skin?: string
  hair?: string
  /** What is on the head: a headcloth with its cord, a long veil, or bare curls with a band. */
  head?: 'cloth' | 'veil' | 'curls'
  beard?: 'none' | 'short' | 'long'
}

export const DEFAULT_COLORS: RunnerColors = { cloak: '#3456a6', trim: '#c8452f' }

/** The bones: name → parent and where the joint sits (standing). */
const RIG = {
  hips: [null, 0, 1, 0],
  spine: ['hips', 0, 1.1, 0],
  chest: ['spine', 0, 1.36, 0],
  head: ['chest', 0, 1.7, 0],
  armL: ['chest', -0.27, 1.58, 0],
  foreL: ['armL', -0.3, 1.29, 0],
  handL: ['foreL', -0.31, 1.02, 0],
  armR: ['chest', 0.27, 1.58, 0],
  foreR: ['armR', 0.3, 1.29, 0],
  handR: ['foreR', 0.31, 1.02, 0],
  legL: ['hips', -0.125, 0.96, 0],
  shinL: ['legL', -0.13, 0.54, 0],
  footL: ['shinL', -0.13, 0.11, 0],
  legR: ['hips', 0.125, 0.96, 0],
  shinR: ['legR', 0.13, 0.54, 0],
  footR: ['shinR', 0.13, 0.11, 0],
  cape1: ['chest', 0, 1.58, 0.17],
  cape2: ['cape1', 0, 1.27, 0.22],
  cape3: ['cape2', 0, 0.98, 0.25],
  veil1: ['head', 0, 1.86, 0.22],
  veil2: ['veil1', 0, 1.58, 0.27],
} as const satisfies Record<string, readonly [string | null, number, number, number]>

export type BoneName = keyof typeof RIG
export const BONES = Object.keys(RIG) as BoneName[]
const INDEX = Object.fromEntries(BONES.map((b, i) => [b, i])) as Record<BoneName, number>

type Weights = readonly (readonly [BoneName, number])[]
type Bind = BoneName | ((x: number, y: number, z: number) => Weights)

const step = (a: number, b: number, v: number) => {
  const t = Math.min(1, Math.max(0, (v - a) / (b - a)))
  return t * t * (3 - 2 * t)
}
/** Two bones with a soft joint between them at height `y`. */
const joint =
  (above: BoneName, below: BoneName, at: number, soft = 0.07): Bind =>
  (_x, y) => {
    const k = step(at - soft, at + soft, y)
    return [
      [above, k],
      [below, 1 - k],
    ]
  }

class Body {
  pos: number[] = []
  nor: number[] = []
  col: number[] = []
  skinI: number[] = []
  skinW: number[] = []
  index: number[] = []

  point(x: number, y: number, z: number, nx: number, ny: number, nz: number, c: Color, bind: Bind): number {
    this.pos.push(x, y, z)
    const l = Math.hypot(nx, ny, nz) || 1
    this.nor.push(nx / l, ny / l, nz / l)
    this.col.push(c.r, c.g, c.b)
    const w = typeof bind === 'string' ? ([[bind, 1]] as Weights) : bind(x, y, z)
    for (let i = 0; i < 4; i++) {
      this.skinI.push(w[i] ? INDEX[w[i][0]] : 0)
      this.skinW.push(w[i]?.[1] ?? 0)
    }
    return this.pos.length / 3 - 1
  }

  /** Rings [x, y, z, radius x, radius z, colour], from the top down, joined into a tube; closed when the last radius is 0. */
  tube(rings: readonly (readonly [number, number, number, number, number, string])[], bind: Bind, sides = 12) {
    const first = this.pos.length / 3
    rings.forEach(([x, y, z, rx, rz, color], j) => {
      const c = new Color(color)
      const a = rings[Math.max(0, j - 1)]
      const b = rings[Math.min(rings.length - 1, j + 1)]
      const dy = a[1] - b[1] || 1e-4
      const slope = (a[3] + a[4] - b[3] - b[4]) / 2 / dy
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2
        const [s, k] = [Math.sin(t), Math.cos(t)]
        this.point(x + s * rx, y, z + k * rz, s * (rz || 0.01), -slope * Math.max(rx, rz, 0.01), k * (rx || 0.01), c, bind)
      }
    })
    const n = sides + 1
    for (let j = 0; j < rings.length - 1; j++)
      for (let i = 0; i < sides; i++) {
        const a = first + j * n + i
        this.index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1)
      }
  }

  /** An egg. */
  ball(x: number, y: number, z: number, rx: number, ry: number, rz: number, color: string, bind: Bind, sides = 14, rows = 9) {
    const c = new Color(color)
    const first = this.pos.length / 3
    for (let j = 0; j <= rows; j++) {
      const p = (j / rows) * Math.PI
      for (let i = 0; i <= sides; i++) {
        const t = (i / sides) * Math.PI * 2
        const [nx, ny, nz] = [Math.sin(p) * Math.sin(t), Math.cos(p), Math.sin(p) * Math.cos(t)]
        this.point(x + nx * rx, y + ny * ry, z + nz * rz, nx / rx, ny / ry, nz / rz, c, bind)
      }
    }
    const n = sides + 1
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < sides; i++) {
        const a = first + j * n + i
        this.index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1)
      }
  }

  /** A hanging cloth, two-layered and rounded at the edges (so it takes the outline too): rows [y, z, half width, colour] from the top; its sides curl forward by `curl`. */
  cloth(rows: readonly (readonly [number, number, number, string])[], bind: Bind, curl: number, cols = 8) {
    for (const back of [1, -1]) {
      const first = this.pos.length / 3
      for (const [y, z, w, color] of rows) {
        const c = new Color(color)
        if (back < 0) c.multiplyScalar(0.72)
        for (let i = 0; i <= cols; i++) {
          const u = (i / cols) * 2 - 1
          // Soft folds, deeper towards the hem.
          const fold = Math.sin(u * 8.5) * 0.014 * (1 + (rows[0][0] - y) * 2)
          this.point(u * w, y, z - u * u * curl + fold + back * 0.014, u * u * u * 0.9 + u * curl * 1.6 * back, 0, back * (1.05 - u * u * 0.6), c, bind)
        }
      }
      const n = cols + 1
      for (let j = 0; j < rows.length - 1; j++)
        for (let i = 0; i < cols; i++) {
          const a = first + j * n + i
          if (back > 0) this.index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1)
          else this.index.push(a, a + n + 1, a + n, a, a + 1, a + n + 1)
        }
    }
  }

  build(): BufferGeometry {
    const g = new BufferGeometry()
    g.setAttribute('position', new Float32BufferAttribute(this.pos, 3))
    g.setAttribute('normal', new Float32BufferAttribute(this.nor, 3))
    g.setAttribute('color', new Float32BufferAttribute(this.col, 3))
    g.setAttribute('skinIndex', new Uint16BufferAttribute(this.skinI, 4))
    g.setAttribute('skinWeight', new Float32BufferAttribute(this.skinW, 4))
    g.setIndex(new BufferAttribute(new Uint16Array(this.index), 1))
    return g
  }
}

const shade = (c: string, k: number) => `#${new Color(c).multiplyScalar(k).getHexString()}`
const mix = (a: string, b: string, k: number) => `#${new Color(a).lerp(new Color(b), k).getHexString()}`

export function runnerGeometry(o: RunnerColors): BufferGeometry {
  const b = new Body()
  const skin = o.skin ?? '#d9a074'
  const hair = o.hair ?? '#3a2418'
  const linen = '#f3e6c8'
  const linenShade = '#dcc79c'
  const leather = '#7a4726'
  const leatherDark = '#55301a'
  const { cloak, trim } = o

  // ── The tunic: chest and back, then its skirt, which follows both legs.
  b.tube(
    [
      [0, 1.72, 0, 0.075, 0.075, skin],
      [0, 1.66, 0, 0.09, 0.09, skin],
      [0, 1.65, 0, 0.13, 0.115, trim],
      [0, 1.625, 0, 0.18, 0.13, trim],
      [0, 1.62, 0, 0.2, 0.135, linen],
      [0, 1.55, 0, 0.262, 0.165, linen],
      [0, 1.42, 0, 0.255, 0.178, linen],
      [0, 1.28, 0, 0.222, 0.165, linen],
      [0, 1.15, 0, 0.2, 0.152, linenShade],
      [0, 1.05, 0, 0.205, 0.16, linenShade],
    ],
    (_x, y) => {
      const c = step(1.22, 1.46, y)
      const h = 1 - step(1.02, 1.2, y)
      return [
        ['chest', c],
        ['spine', Math.max(0, 1 - c - h)],
        ['hips', h],
      ]
    },
    16,
  )
  const skirt: Bind = (x, y) => {
    const k = step(0, 1, (1 - y) / 0.36) * 0.78
    const right = step(-0.16, 0.16, x)
    return [
      ['hips', 1 - k],
      ['legL', k * (1 - right)],
      ['legR', k * right],
    ]
  }
  b.tube(
    [
      [0, 1.08, 0, 0.206, 0.162, linen],
      [0, 0.98, 0, 0.232, 0.19, linen],
      [0, 0.86, 0, 0.272, 0.232, linen],
      [0, 0.74, 0, 0.308, 0.27, linen],
      [0, 0.735, 0, 0.312, 0.274, trim],
      [0, 0.655, 0, 0.332, 0.294, trim],
      [0, 0.65, 0, 0.32, 0.28, linenShade],
      [0, 0.72, 0, 0.27, 0.24, shade(linenShade, 0.6)],
    ],
    skirt,
    18,
  )
  // The sash, knotted at the side, its ends hanging.
  b.tube(
    [
      [0, 1.155, 0, 0.2, 0.152, trim],
      [0, 1.14, 0, 0.226, 0.178, trim],
      [0, 1.09, 0, 0.232, 0.184, shade(trim, 0.85)],
      [0, 1.045, 0, 0.226, 0.182, trim],
      [0, 1.03, 0, 0.2, 0.16, trim],
    ],
    'hips',
    16,
  )
  b.ball(-0.19, 1.09, -0.1, 0.05, 0.05, 0.05, trim, 'hips', 8, 5)
  b.tube([[-0.2, 1.08, -0.12, 0.03, 0.02, trim], [-0.23, 0.9, -0.16, 0.045, 0.016, trim], [-0.24, 0.8, -0.17, 0.05, 0.016, '#f0c95a'], [-0.24, 0.78, -0.17, 0, 0, '#f0c95a']], skirt, 6)

  for (const s of [-1, 1] as const) {
    const [leg, shin, foot, arm, fore, hand] = s < 0 ? (['legL', 'shinL', 'footL', 'armL', 'foreL', 'handL'] as const) : (['legR', 'shinR', 'footR', 'armR', 'foreR', 'handR'] as const)
    // ── Legs: bare, the sandals' straps wound up the calf.
    b.tube(
      [
        [s * 0.12, 1.0, 0, 0.11, 0.115, skin],
        [s * 0.125, 0.82, 0, 0.112, 0.118, skin],
        [s * 0.13, 0.64, 0, 0.088, 0.092, skin],
        [s * 0.13, 0.54, -0.008, 0.08, 0.085, skin],
        [s * 0.13, 0.46, 0.008, 0.078, 0.086, skin],
        [s * 0.13, 0.37, 0.016, 0.08, 0.092, skin],
        [s * 0.13, 0.36, 0.016, 0.088, 0.098, leather],
        [s * 0.13, 0.335, 0.014, 0.086, 0.096, leather],
        [s * 0.13, 0.33, 0.014, 0.076, 0.086, skin],
        [s * 0.13, 0.265, 0.008, 0.066, 0.074, skin],
        [s * 0.13, 0.26, 0.008, 0.074, 0.08, leather],
        [s * 0.13, 0.235, 0.006, 0.072, 0.078, leather],
        [s * 0.13, 0.23, 0.006, 0.06, 0.066, skin],
        [s * 0.13, 0.13, 0, 0.05, 0.056, skin],
        [s * 0.13, 0.05, 0, 0.048, 0.055, skin],
      ],
      (x, y, z) => (y > 0.3 ? (joint(leg, shin, 0.54, 0.08) as (x: number, y: number, z: number) => Weights)(x, y, z) : (joint(shin, foot, 0.11, 0.05) as (x: number, y: number, z: number) => Weights)(x, y, z)),
      12,
    )
    b.ball(s * 0.13, 0.068, -0.075, 0.068, 0.052, 0.155, skin, foot, 12, 6)
    b.ball(s * 0.13, 0.026, -0.07, 0.082, 0.028, 0.182, leatherDark, foot, 12, 5)
    b.ball(s * 0.13, 0.085, -0.1, 0.072, 0.042, 0.03, leather, foot, 10, 5)
    b.ball(s * 0.13, 0.1, 0.02, 0.062, 0.03, 0.06, leather, foot, 10, 5)

    // ── Arms: a wide linen sleeve, the bare forearm, a leather bracer.
    b.tube(
      [
        [s * 0.215, 1.645, 0, 0.02, 0.02, linen],
        [s * 0.25, 1.625, 0, 0.085, 0.09, linen],
        [s * 0.28, 1.55, 0, 0.098, 0.105, linen],
        [s * 0.295, 1.42, 0, 0.1, 0.106, linen],
        [s * 0.3, 1.335, 0, 0.114, 0.12, linen],
        [s * 0.3, 1.33, 0, 0.12, 0.126, trim],
        [s * 0.3, 1.29, 0, 0.122, 0.128, trim],
        [s * 0.3, 1.285, 0, 0.095, 0.1, linenShade],
      ],
      (x, y, z) => [
        ['chest', step(1.56, 1.66, y) * 0.55],
        [arm, 1 - step(1.56, 1.66, y) * 0.55 - (1 - step(1.27, 1.36, y)) * 0.3],
        [fore, (1 - step(1.27, 1.36, y)) * 0.3 + 0 * (x + z)],
      ],
      12,
    )
    b.tube(
      [
        [s * 0.3, 1.38, 0, 0.066, 0.07, skin],
        [s * 0.3, 1.29, 0, 0.064, 0.068, skin],
        [s * 0.303, 1.2, 0, 0.066, 0.068, skin],
        [s * 0.305, 1.17, 0, 0.064, 0.066, skin],
        [s * 0.305, 1.165, 0, 0.074, 0.076, leather],
        [s * 0.308, 1.06, 0, 0.062, 0.064, leather],
        [s * 0.308, 1.055, 0, 0.05, 0.05, skin],
        [s * 0.31, 1.0, 0, 0.044, 0.046, skin],
      ],
      joint(arm, fore, 1.29, 0.06),
      10,
    )
    b.ball(s * 0.31, 0.945, -0.005, 0.05, 0.075, 0.062, skin, hand, 10, 7)
    b.ball(s * 0.275, 0.965, -0.05, 0.022, 0.045, 0.026, skin, hand, 7, 5)
  }

  // ── The cloak: a mantle round the shoulders, then the cloth down the back.
  const lit = mix(cloak, '#ffffff', 0.12)
  b.tube(
    [
      [0, 1.7, 0.02, 0.12, 0.115, lit],
      [0, 1.685, 0.03, 0.17, 0.16, lit],
      [0, 1.64, 0.035, 0.27, 0.19, cloak],
      [0, 1.56, 0.04, 0.345, 0.205, cloak],
      [0, 1.47, 0.045, 0.36, 0.212, cloak],
      [0, 1.465, 0.045, 0.366, 0.218, trim],
      [0, 1.425, 0.045, 0.366, 0.218, trim],
      [0, 1.42, 0.045, 0.33, 0.19, shade(cloak, 0.6)],
    ],
    (x, y) => {
      const out = step(0.2, 0.36, Math.abs(x)) * (1 - step(1.6, 1.68, y)) * 0.45
      return [
        ['chest', 1 - out],
        [x < 0 ? 'armL' : 'armR', out],
      ]
    },
    20,
  )
  const cape: Bind = (_x, y) => {
    const c = step(1.42, 1.56, y)
    const k1 = step(1.12, 1.36, y)
    const k2 = step(0.84, 1.08, y)
    return [
      ['chest', c * 0.6],
      ['cape1', k1 - c * 0.6],
      ['cape2', k2 - k1],
      ['cape3', 1 - k2],
    ]
  }
  b.cloth(
    [
      [1.6, 0.205, 0.24, cloak],
      [1.5, 0.245, 0.29, cloak],
      [1.38, 0.265, 0.315, cloak],
      [1.25, 0.28, 0.335, cloak],
      [1.12, 0.29, 0.355, cloak],
      [1.0, 0.3, 0.375, cloak],
      [0.88, 0.31, 0.395, cloak],
      [0.79, 0.316, 0.41, cloak],
      [0.785, 0.317, 0.412, trim],
      [0.71, 0.322, 0.425, trim],
      [0.705, 0.322, 0.426, '#f0c95a'],
      [0.68, 0.323, 0.43, '#f0c95a'],
    ],
    cape,
    0.11,
    10,
  )
  // A clasp at the throat.
  b.ball(0, 1.62, -0.15, 0.04, 0.04, 0.025, '#f0c95a', 'chest', 8, 5)

  // ── A satchel on its strap, at the right hip.
  const strap = 18
  const ring: number[] = []
  for (let i = 0; i <= strap; i++) {
    const t = (i / strap) * Math.PI * 2
    // An oval round the body, from the left shoulder to the right hip.
    const u = Math.cos(t)
    const [x, y, z] = [-u * 0.245, 1.34 + u * 0.27, Math.sin(t) * 0.205]
    const n = [x * 1.4, 0, z * 2] as const
    for (const w of [-0.028, 0.028]) ring.push(b.point(x * 1.03, y + w, z * 1.03, ...n, new Color(leather), (_x, yy) => [['chest', step(1.15, 1.45, yy)], ['spine', 1 - step(1.15, 1.45, yy)]]))
  }
  for (let i = 0; i < strap; i++) {
    const [p, q, r, s] = [ring[i * 2], ring[i * 2 + 1], ring[i * 2 + 2], ring[i * 2 + 3]]
    b.index.push(p, r, s, p, s, q)
  }
  b.ball(0.285, 0.97, 0.05, 0.085, 0.135, 0.15, '#9a6236', 'hips', 10, 7)
  b.ball(0.3, 1.02, 0.05, 0.085, 0.09, 0.158, leather, 'hips', 10, 6)
  b.ball(0.385, 0.985, 0.05, 0.02, 0.025, 0.025, '#f0c95a', 'hips', 7, 5)

  // ── The head: the runner looks ahead, but the face shows in a somersault, a look back and a fall.
  b.ball(0, 1.93, -0.01, 0.2, 0.235, 0.215, skin, 'head', 18, 12)
  b.ball(0, 1.9, -0.225, 0.032, 0.045, 0.035, shade(skin, 0.94), 'head', 8, 6)
  for (const s of [-1, 1]) {
    b.ball(s * 0.2, 1.92, 0, 0.03, 0.055, 0.04, skin, 'head', 8, 6)
    b.ball(s * 0.078, 1.955, -0.196, 0.034, 0.034, 0.02, '#fffaf0', 'head', 9, 6)
    b.ball(s * 0.076, 1.953, -0.211, 0.024, 0.029, 0.012, '#23140c', 'head', 8, 5)
    b.ball(s * 0.08, 2.004, -0.192, 0.05, 0.014, 0.02, hair, 'head', 8, 4)
  }
  if (o.beard && o.beard !== 'none') {
    const long = o.beard === 'long'
    b.ball(0, 1.82, -0.095, 0.17, 0.12, 0.14, hair, 'head', 14, 8)
    if (long) b.tube([[0, 1.8, -0.13, 0.15, 0.1, hair], [0, 1.68, -0.17, 0.12, 0.085, hair], [0, 1.56, -0.17, 0.06, 0.05, hair], [0, 1.5, -0.16, 0, 0, hair]], 'head', 10)
    b.ball(0, 1.853, -0.215, 0.05, 0.014, 0.02, '#a5553f', 'head', 8, 4)
  } else b.ball(0, 1.838, -0.196, 0.045, 0.014, 0.02, '#b8604a', 'head', 8, 4)

  const head = o.head ?? 'cloth'
  const veil: Bind = (_x, y) => {
    const h = step(1.72, 1.92, y)
    const k = step(1.42, 1.64, y)
    return [
      ['head', h],
      ['veil1', Math.max(0, k - h)],
      ['veil2', 1 - Math.max(k, h)],
    ]
  }
  if (head === 'curls') {
    b.ball(0, 1.99, 0.03, 0.22, 0.2, 0.215, hair, 'head', 14, 9)
    // Curls all over, a little larger at the back.
    for (let i = 0; i < 34; i++) {
      const y = 1 - (i / 33) * 1.35
      const a = i * 2.39996
      const r = Math.sqrt(1 - Math.min(1, y * y))
      const [cx, cz] = [Math.sin(a) * r, Math.cos(a) * r]
      if (y < 0.45 && cz < -0.35) continue
      b.ball(cx * 0.21, 1.985 + y * 0.2, 0.03 + cz * 0.21, 0.075, 0.07, 0.075, i % 3 ? hair : mix(hair, '#b98a5a', 0.22), 'head', 7, 5)
    }
    b.tube([[0, 2.075, 0.01, 0.2, 0.2, trim], [0, 2.07, 0.01, 0.248, 0.262, trim], [0, 2.02, 0.01, 0.252, 0.266, trim], [0, 2.015, 0.01, 0.2, 0.2, trim]], 'head', 16)
    b.cloth([[2.04, 0.275, 0.05, trim], [1.86, 0.3, 0.06, trim], [1.68, 0.31, 0.07, trim], [1.55, 0.31, 0.075, '#f0c95a']], veil, 0, 2)
  } else {
    const cloth = head === 'veil' ? mix(cloak, '#fff3dc', 0.62) : mix(trim, '#fff3dc', 0.72)
    const edge = head === 'veil' ? '#f0c95a' : trim
    // Over the crown and round the back, open at the face.
    const first = b.pos.length / 3
    const cols = 16
    const rows = 9
    for (let j = 0; j <= rows; j++) {
      const p = (j / rows) * 2.05
      for (let i = 0; i <= cols; i++) {
        // The opening widens downwards: round the back only.
        const open = step(0.95, 1.35, p) * 1.02
        const t = -Math.PI + open + (i / cols) * (Math.PI * 2 - 2 * open)
        const [nx, ny, nz] = [Math.sin(p) * Math.sin(t), Math.cos(p), Math.sin(p) * Math.cos(t)]
        const rim = i === 0 || i === cols
        b.point(nx * 0.246, 1.955 + ny * 0.232, 0.018 + nz * 0.252, nx, ny, nz, new Color(rim && j > 4 ? edge : cloth), 'head')
      }
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const a = first + j * (cols + 1) + i
        const n = cols + 1
        b.index.push(a, a + n, a + n + 1, a, a + n + 1, a + 1)
      }
    // The cord (or a gold band) that holds it.
    const cord = head === 'veil' ? '#f0c95a' : shade(trim, 0.8)
    b.tube([[0, 2.092, 0.012, 0.18, 0.19, cord], [0, 2.09, 0.012, 0.225, 0.236, cord], [0, 2.06, 0.012, 0.246, 0.256, cord], [0, 2.03, 0.012, 0.25, 0.26, cord], [0, 2.028, 0.012, 0.2, 0.2, cord]], 'head', 18)
    // Its tail down the neck; a veil's reaches the small of the back.
    const long = head === 'veil'
    b.cloth(
      long
        ? [[1.94, 0.262, 0.2, cloth], [1.82, 0.285, 0.23, cloth], [1.66, 0.32, 0.25, cloth], [1.5, 0.345, 0.26, cloth], [1.35, 0.355, 0.27, cloth], [1.24, 0.36, 0.275, cloth], [1.235, 0.36, 0.276, edge], [1.19, 0.362, 0.28, edge]]
        : [[1.94, 0.262, 0.2, cloth], [1.84, 0.285, 0.225, cloth], [1.72, 0.315, 0.235, cloth], [1.6, 0.335, 0.235, cloth], [1.54, 0.34, 0.235, cloth], [1.535, 0.34, 0.236, edge], [1.49, 0.342, 0.238, edge]],
      veil,
      0.15,
      8,
    )
  }
  return b.build()
}

/** The bones, standing, in `BONES` order. */
export function runnerSkeleton(): { root: Bone; bones: Bone[]; skeleton: Skeleton } {
  const bones = BONES.map((name) => {
    const bone = new Bone()
    bone.name = name
    return bone
  })
  BONES.forEach((name, i) => {
    const [parent, x, y, z] = RIG[name]
    if (!parent) return void bones[i].position.set(x, y, z)
    const p = RIG[parent as BoneName]
    bones[i].position.set(x - p[1], y - p[2], z - p[3])
    bones[INDEX[parent as BoneName]].add(bones[i])
  })
  bones[0].updateMatrixWorld(true)
  return { root: bones[0], bones, skeleton: new Skeleton(bones) }
}
