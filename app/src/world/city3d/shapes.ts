import { BufferAttribute, BufferGeometry, Color, IcosahedronGeometry, Matrix4, Vector3, type ColorRepresentation } from 'three'
import { type Geo, place } from './geo'

/** Rounded, softly shaded shapes for the low-poly models of every 3D scene (the city, My Home, Exodus). */

/** One ring of a loft: where its middle is, half its width (along x) and half its thickness. */
export type Ring = readonly [x: number, y: number, z: number, wide: number, thick: number]

const X = new Vector3(1, 0, 0)
const Z = new Vector3(0, 0, 1)

/**
 * A smooth, rounded shape: ovals strung along a path and closed at both ends
 * (bodies, necks, legs, cloth), added to `g` in one colour, or a colour per
 * stretch between two rings.
 */
export function loft(g: Geo, rings: readonly Ring[], color: ColorRepresentation | readonly ColorRepresentation[], o: { sides?: number; m?: Matrix4; jitter?: number } = {}) {
  const { sides = 8, jitter = 0.02 } = o
  const n = rings.length
  const pos: number[] = []
  const at = (i: number) => new Vector3(rings[i][0], rings[i][1], rings[i][2])
  for (let i = 0; i < n; i++) {
    const t = at(Math.min(n - 1, i + 1)).sub(at(Math.max(0, i - 1))).normalize()
    const ref = Math.abs(t.x) > 0.8 ? Z : X
    const a = ref.clone().addScaledVector(t, -ref.dot(t)).normalize()
    const b = t.clone().cross(a)
    const [x, y, z, w, h] = rings[i]
    for (let j = 0; j < sides; j++) {
      const c = Math.cos((j / sides) * Math.PI * 2) * w
      const s = Math.sin((j / sides) * Math.PI * 2) * h
      pos.push(x + a.x * c + b.x * s, y + a.y * c + b.y * s, z + a.z * c + b.z * s)
    }
  }
  const first = pos.length / 3
  pos.push(rings[0][0], rings[0][1], rings[0][2], rings[n - 1][0], rings[n - 1][1], rings[n - 1][2])
  // Smooth over the whole shape first, then cut into its colours.
  const parts: number[][] = []
  for (let i = 0; i < n - 1; i++) {
    const f: number[] = []
    for (let j = 0; j < sides; j++) {
      const k = (j + 1) % sides
      const [p, q, r, s] = [i * sides + j, i * sides + k, (i + 1) * sides + k, (i + 1) * sides + j]
      f.push(p, q, r, p, r, s)
      if (i === 0) f.push(first, k, j)
      if (i === n - 2) f.push(first + 1, s, r)
    }
    parts.push(f)
  }
  const whole = new BufferGeometry()
  whole.setAttribute('position', new BufferAttribute(new Float32Array(pos), 3))
  whole.setIndex(parts.flat())
  whole.computeVertexNormals()
  if (!Array.isArray(color)) g.add(whole, o.m, color as ColorRepresentation, jitter)
  else
    parts.forEach((f, i) => {
      whole.setIndex(f)
      g.add(whole, o.m, color[i % color.length], jitter)
    })
  whole.dispose()
}

const paint = new Color()

/** Painted light: `color` darker at the foot of a round shape, bleached by the sun at its top. */
export function lit(ico: BufferGeometry, color: string, low: number, high: number) {
  const p = ico.getAttribute('position')
  const c = new Float32Array(p.count * 3)
  paint.set(color)
  for (let i = 0; i < p.count; i++) {
    const k = low + (high - low) * Math.min(1, Math.max(0, p.getY(i) * 0.5 + 0.5))
    c[i * 3] = paint.r * (k > 1 ? 1 + (k - 1) * 1.2 : k)
    c[i * 3 + 1] = paint.g * k
    c[i * 3 + 2] = paint.b * (k < 1 ? k * 1.05 : k * 0.97)
  }
  ico.setAttribute('color', new BufferAttribute(c, 3))
}

/** A clump of leaves: rounded and soft, dark below, sunlit on top. */
export function leafy(g: Geo, x: number, y: number, z: number, sx: number, sy: number, sz: number, color: string, tint = 1, detail = 1) {
  const ico = new IcosahedronGeometry(1, detail)
  const p = ico.getAttribute('position')
  // A little uneven, the same way for corners that share a place; smooth all round.
  for (let i = 0; i < p.count; i++) {
    const [a, b, c] = [p.getX(i), p.getY(i), p.getZ(i)]
    const k = 1 + 0.09 * Math.sin(a * 5 + x * 7) * Math.cos(c * 5 + z * 7) + 0.05 * Math.sin(b * 7 + y)
    p.setXYZ(i, a * k, b * k, c * k)
  }
  lit(ico, color, 0.62, 1.2)
  g.addColored(ico, place(x, y, z).multiply(new Matrix4().makeScale(sx, sy, sz)), tint)
  ico.dispose()
}

/** A date palm `h` tall, standing at the frame's origin; `r`: its own random numbers. */
export function drawPalm(g: Geo, r: () => number, h: number) {
  const lean = (r() - 0.5) * 0.5
  const segs = 9
  let x = 0
  for (let i = 0; i < segs; i++) {
    const y = (i / segs) * h
    const nx = lean * ((i + 1) / segs) ** 2 * h * 0.3
    g.cyl(x, y, 0, 0.2 - i * 0.008, 0.25 - i * 0.008, h / segs + 0.05, i % 2 ? '#8a5a33' : '#9b6a3e', 6, { rz: -lean * 0.35 })
    x = nx
  }
  const top = h
  // Dates.
  g.cyl(x, top - 0.6, 0, 0.35, 0.2, 0.5, '#c0662c', 6)
  // Fronds: a drooping rib with leaflets down both sides; the lower ones are older and hang.
  const n = 11
  for (let i = 0; i < n; i++) {
    const old = i % 3 === 0
    const a = (i / n) * Math.PI * 2 + r() * 0.35
    const len = (old ? 2.3 : 2.9) + r() * 0.7
    const [ca, sa] = [Math.cos(a), Math.sin(a)]
    const rise = old ? 0.35 : 1.05 + r() * 0.4
    const at = (t: number, side: number, drop: number): [number, number, number] => [x + ca * len * t - sa * side, top + Math.sin(t * 2.2) * rise - t * t * (old ? 2 : 1.7) - drop, sa * len * t + ca * side]
    const tri: number[] = []
    const steps = 7
    for (let k = 0; k < steps; k++) {
      const t0 = 0.06 + (k / steps) * 0.9
      const wide = 0.78 * Math.sin(0.55 + (k / steps) * 2.3) + 0.08
      for (const s of [-1, 1]) {
        const [b0, b1, tip] = [at(t0, 0, 0), at(t0 + 0.125, 0, 0), at(t0 + 0.2, s * wide, 0.16 + wide * 0.42)]
        tri.push(...(s > 0 ? [...b0, ...tip, ...b1] : [...b0, ...b1, ...tip]))
      }
    }
    tri.push(...at(0, 0.05, 0), ...at(1.04, 0, 0.05), ...at(0, -0.05, 0))
    // Both faces, so a frond seen from below is not missing.
    const under: number[] = []
    for (let k = 0; k < tri.length; k += 9) under.push(...tri.slice(k, k + 3), ...tri.slice(k + 6, k + 9), ...tri.slice(k + 3, k + 6))
    const green = old ? '#8d9a3c' : i % 2 ? '#6cb044' : '#4c9238'
    g.tris(tri, green, 0.08)
    g.tris(under, old ? '#6d7a30' : '#38742f', 0.06)
  }
  leafy(g, x, top - 0.05, 0, 0.42, 0.4, 0.42, '#8a6a3a', 1, 0)
}
