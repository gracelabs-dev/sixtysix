// Lists what stands in the way in My Home's yard: things on a building, a path, the fence or each other.
// npx tsx scripts/yard-layout-check.mts
import * as P from '../src/world/city3d/plotSpace'
import { FOOTPRINT } from '../src/world/city3d/models'
import { basketPlaces, PLANT_PLACES, PROP_R } from '../src/world/city3d/decor'
import { SPOTS } from '@sixtysix/shared'
const rad = PROP_R
const things = [...P.YARD_PROPS.map((p) => ({ n: p.prop, x: p.x, z: p.z, r: rad[p.prop] ?? 1.5 })), ...P.YARD_PALMS.map(([x, z]) => ({ n: 'palm', x, z, r: 0.5 }))]
for (const [i, a] of things.entries()) {
  for (const s of SPOTS) { if (s === 'wall') continue; const p = P.SPOT_3D[s]; const c = Math.cos(p.ry), k = Math.sin(p.ry); const dx = a.x - p.x, dz = a.z - p.z; const lx = Math.abs(dx * c - dz * k), lz = Math.abs(dx * k + dz * c); const [w, d] = FOOTPRINT[s]; const gap = Math.hypot(Math.max(0, lx - w / 2), Math.max(0, lz - d / 2)); if (gap < a.r) console.log(a.n, a.x, a.z, 'on', s, gap.toFixed(1), '<', a.r) }
  for (const b of things.slice(i + 1)) if (Math.hypot(a.x - b.x, a.z - b.z) < a.r + b.r) console.log(a.n, a.x, a.z, 'on', b.n, b.x, b.z)
  const e = P.pathGap(a.x, a.z); if (e < a.r + 0.3) console.log(a.n, a.x, a.z, 'on path', e.toFixed(1))
  if (Math.abs(a.x) + Math.abs(a.z) > P.R - 1 - a.r) console.log(a.n, a.x, a.z, 'on fence')
}
console.log('plants', PLANT_PLACES.join(' '), '| baskets', basketPlaces(1, 10).length, basketPlaces(20444, 10).length)
