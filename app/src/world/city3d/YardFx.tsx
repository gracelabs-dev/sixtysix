import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { InstancedMesh, Matrix4, MeshBasicMaterial, MeshLambertMaterial, Object3D, SphereGeometry, Vector3 } from 'three'
import { SPOTS, type BuildingId } from '@sixtysix/shared'
import type { Bridge } from './bridge'
import { smokeOf } from './models'
import { SPOT_3D, YARD_PALMS } from './plotSpace'

/**
 * Small life in the yard. Smoke over the ovens, the kiln and the forge rides
 * on the frames the walkers ask for anyway and never asks for its own. A
 * tapped date palm sways and drops a few dates (this does ask for frames,
 * for a second and a half).
 */

const PUFFS = 6
const DATES = 6
const SHAKE_S = 1.5

interface Props {
  levels: Record<BuildingId, number>
  bridge: Bridge
  still: boolean
  /** The palms' instances; the yard's own are the last ones. */
  palms: { current: InstancedMesh | null }
  /** How bright the smoke is at this time of day. */
  light: number
}

export function YardFx({ levels, bridge, still, palms, light }: Props) {
  const invalidate = useThree((s) => s.invalidate)
  const smoke = useRef<InstancedMesh>(null)
  const dates = useRef<InstancedMesh>(null)
  const geo = useMemo(() => new SphereGeometry(1, 8, 6), [])
  const smokeMat = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.32, depthWrite: false }), [])
  const dateMat = useMemo(() => new MeshLambertMaterial({ color: '#b4551f' }), [])
  const o = useMemo(() => new Object3D(), [])
  const shake = useRef<{ i: number; t0: number; rest: Matrix4 } | null>(null)

  const sources = useMemo(() => {
    const out: [number, number, number, number][] = [[-4.6, 1, 15.2, 0.5]] // the cooking fire
    for (const s of SPOTS) {
      const at = smokeOf(s, levels[s])
      if (!at) continue
      const p = SPOT_3D[s]
      const [c, k] = [Math.cos(p.ry), Math.sin(p.ry)]
      out.push([p.x + at[0] * c + at[2] * k, at[1], p.z - at[0] * k + at[2] * c, 1])
    }
    return out
  }, [levels])

  useEffect(() => {
    smokeMat.color.setScalar(light)
  }, [smokeMat, light])

  useEffect(() => {
    bridge.shakePalm = (i) => {
      const mesh = palms.current
      if (!mesh || still || shake.current) return
      const rest = new Matrix4()
      mesh.getMatrixAt(mesh.count - YARD_PALMS.length + i, rest)
      shake.current = { i, t0: performance.now(), rest }
      invalidate()
    }
    return () => {
      bridge.shakePalm = undefined
    }
  }, [bridge, still, palms, invalidate])

  const up = useMemo(() => ({ m: new Matrix4(), at: new Vector3() }), [])
  useFrame(() => {
    const now = performance.now()
    const s = smoke.current
    if (s) {
      let n = 0
      for (const [k, [x, y, z, size]] of sources.entries()) {
        for (let i = 0; i < PUFFS; i++) {
          const f = still ? (i + 0.5) / PUFFS : (now / 5200 + i / PUFFS + k * 0.37) % 1
          // Small at the chimney, widest halfway, gone at the top.
          o.position.set(x + f * f * 1.8 + Math.sin(f * 7 + k + i) * 0.14, y + f * 3.6 * size, z - f * 0.5)
          o.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, f * 1.1) * Math.PI) * 0.62 * size))
          o.updateMatrix()
          s.setMatrixAt(n++, o.matrix)
        }
      }
      s.count = n
      s.instanceMatrix.needsUpdate = true
    }
    const sh = shake.current
    const mesh = palms.current
    const d = dates.current
    if (!sh || !mesh || !d) return
    const t = (now - sh.t0) / 1000
    const index = mesh.count - YARD_PALMS.length + sh.i
    if (t >= SHAKE_S) {
      mesh.setMatrixAt(index, sh.rest)
      d.visible = false
      shake.current = null
    } else {
      const a = Math.sin(t * 15) * 0.075 * (1 - t / SHAKE_S) ** 2
      mesh.setMatrixAt(index, up.m.copy(sh.rest).multiply(o.matrix.makeRotationZ(a)))
      const [x, z, size] = YARD_PALMS[sh.i]
      d.visible = true
      for (let i = 0; i < DATES; i++) {
        const b = i * 1.05 + sh.i
        const ft = Math.max(0, t - 0.08 - i * 0.05)
        const y = 5 * size - 11 * ft * ft
        const land = Math.sqrt((5 * size) / 11)
        const after = Math.max(0, ft - land)
        o.position.set(x + Math.cos(b) * (0.35 + Math.min(ft, land + 0.25) * 1.1), Math.max(0.14, y > 0 ? y : 0.14 + Math.max(0, after * 2.4 - after * after * 9)), z + Math.sin(b) * (0.35 + Math.min(ft, land + 0.25) * 1.1))
        o.scale.setScalar(ft > 0 ? 0.17 * Math.min(1, (SHAKE_S - t) * 5) : 0.001)
        o.updateMatrix()
        d.setMatrixAt(i, o.matrix)
      }
      d.instanceMatrix.needsUpdate = true
      invalidate()
    }
    mesh.instanceMatrix.needsUpdate = true
  })

  return (
    <>
      <instancedMesh ref={smoke} args={[geo, smokeMat, PUFFS * (SPOTS.length + 1)]} count={0} frustumCulled={false} renderOrder={5} />
      <instancedMesh ref={dates} args={[geo, dateMat, DATES]} visible={false} frustumCulled={false} />
    </>
  )
}
