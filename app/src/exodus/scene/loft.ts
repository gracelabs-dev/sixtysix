import { BufferAttribute, BufferGeometry, Vector3, type ColorRepresentation, type Matrix4 } from 'three'
import type { Geo } from '../../world/city3d/geo'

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
