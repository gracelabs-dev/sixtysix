import { BufferGeometry } from 'three'
import { Geo } from './geo'
import { C } from './palette'
import { blob, drawHouse, HOUSE_YARD } from './models'
import { rng } from './space'

/**
 * The families' homes: the same house models as My Home (models.ts: tent →
 * mud-brick → stone house → courtyard house → … → house of cedar → … →
 * Solomon's house), each on a foundation that reaches into the slope. They are drawn
 * instanced: one draw call per level for the whole city. The front faces +z;
 * the city turns each house a quarter (or not) by lot.
 */

/** Baked shade (ao.ts) for a model on a foundation: the ground is the foundation's foot, so the walls take their shade from its top. */
const FOUNDED = { ground: () => -3 }

/** The foundation under a lot's yard: the part below 0 sinks into the hillside. */
function foundation(g: Geo, size: number) {
  g.box(0, -3, 0, size + 0.4, 3.0, size + 0.4, C.limeDark, { jitter: 0.03 })
}

/** One geometry per house level (1…12, as HOUSE_YARD): the shared house model (models.ts) on its foundation. */
export function houseGeometries(): BufferGeometry[] {
  const rand = rng(5)
  return HOUSE_YARD.map((size, i) => {
    const g = new Geo(rand)
    foundation(g, size)
    drawHouse(g, i + 1)
    return g.build(3, { ao: FOUNDED })
  })
}

/** Free land: a pegged-out plot with a low stone border and a heap of stones. */
export function freeLotGeometry(): BufferGeometry {
  const g = new Geo(rng(9))
  g.box(0, -3, 0, 7, 3.05, 7, C.limeDark, { jitter: 0.02 })
  // A small meadow gone wild: patches of grass and earth, flowers, a fig sapling.
  g.box(0, 0, 0, 6.8, 0.1, 6.8, '#a3b35c', { jitter: 0.02 })
  g.poly([[-2.6, -1.2], [-0.4, -2.4], [1.9, -1.9], [2.3, 0.4], [0.2, 1.3], [-2, 0.8]], 0, 0.14, '#cfae76')
  g.poly([[-2.9, 1.7], [-1.2, 1.4], [-0.6, 2.7], [-2.5, 2.9]], 0, 0.14, '#8ba348')
  g.poly([[1, 1.6], [2.8, 1.2], [2.7, 2.8], [1.3, 2.9]], 0, 0.14, '#8ba348')
  for (let i = 0; i < 3; i++) g.cone(-2.7 + ((i * 1.73) % 5.4), 0.1, 2.9 - ((i * 1.31) % 2) - (i % 3 === 0 ? 4 : 0), 0.13, 0.55 + (i % 3) * 0.15, i % 2 ? '#7f9a3c' : '#a8ad55', 3)
  for (let i = 0; i < 4; i++) g.cone(-2.6 + ((i * 2.17) % 5.2), 0.14, 2.7 - ((i * 0.83) % 1.7), 0.12, 0.2, ['#f4efe4', '#d65a8a', '#f0c03c', '#c9a3e0'][i % 4], 4, { jitter: 0 })
  g.cyl(-2, 0.1, -2, 0.07, 0.1, 0.9, C.trunk, 4)
  blob(g, -2, 1.25, -2, 0.62, 0.5, 0.6, '#6f9a3c')
  for (const [x, z, w, d] of [[0, -3.3, 6.8, 0.3], [0, 3.3, 6.8, 0.3], [-3.3, 0, 0.3, 6.8], [3.3, 0, 0.3, 6.8]]) g.box(x, 0, z, w, 0.32, d, C.lime)
  for (const [x, z] of [[-3.3, -3.3], [3.3, -3.3], [-3.3, 3.3], [3.3, 3.3]]) g.box(x, 0, z, 0.16, 1.1, 0.16, C.wood, { jitter: 0 })
  for (let i = 0; i < 5; i++) g.box(1.6 + (i % 3) * 0.45, 0.1 + (i > 2 ? 0.35 : 0), -1.6 + (i % 2) * 0.4, 0.45, 0.35, 0.4, C.lime, { ry: i })
  return g.build(3, { ao: FOUNDED })
}

/** A tuft of weeds: grass blades and a thistle. */
export function weedGeometry(): BufferGeometry {
  const g = new Geo(rng(13))
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2
    g.cone(Math.cos(a) * 0.25, 0, Math.sin(a) * 0.25, 0.14, 0.7 + (i % 3) * 0.25, i % 2 ? '#7d8f3a' : '#9aa448', 4, { rz: Math.cos(a) * 0.35, rx: Math.sin(a) * 0.35 })
  }
  g.cone(0, 0, 0, 0.2, 1.1, '#8a9a40', 4)
  return g.build(3)
}

/** The "For sale" sign's post; its board is a textured plane (see CityScene). */
export function signPostGeometry(): BufferGeometry {
  const g = new Geo(rng(17))
  g.box(0, 0, 0, 0.2, 3.2, 0.2, C.woodDark, { jitter: 0 })
  g.box(0, 3.0, 0, 3.3, 1.65, 0.1, C.wood, { jitter: 0 })
  return g.build(3)
}

/**
 * A duel winner's pennant: a tall pole at the yard's corner with a madder-red
 * swallow-tailed flag, standing higher than any house (its foot is the lot's
 * ground; the city scales it with the houses).
 */
export function pennantGeometry(): BufferGeometry {
  const g = new Geo(rng(23))
  g.box(0, 0, 0, 0.16, 10.4, 0.16, C.woodDark, { jitter: 0 })
  g.cone(0, 10.4, 0, 0.2, 0.45, C.gold, 5, { jitter: 0 })
  // The cloth narrows away from the pole in three steps, then forks.
  g.box(0.5, 8.6, 0, 0.9, 1.5, 0.06, C.madder, { jitter: 0 })
  g.box(1.3, 8.75, 0, 0.8, 1.2, 0.06, C.madder, { jitter: 0 })
  g.box(2.0, 9.45, 0, 0.7, 0.42, 0.06, C.madder, { jitter: 0 })
  g.box(2.0, 8.8, 0, 0.7, 0.42, 0.06, C.madder, { jitter: 0 })
  g.box(0.5, 9.2, 0, 0.9, 0.22, 0.07, C.saffron, { jitter: 0 })
  return g.build(3)
}
