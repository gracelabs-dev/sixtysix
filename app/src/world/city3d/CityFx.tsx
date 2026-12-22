import { useEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { BufferAttribute, BufferGeometry, DoubleSide, InstancedMesh, MeshBasicMaterial, Object3D, SphereGeometry } from 'three'
import type { Bridge } from './bridge'
import { SANCTUARY } from './plan'
import { MOUNT_TOP } from './space'

/**
 * Life over the Temple: the smoke of the altar, and a flock of doves circling
 * the courts (Isaiah 60:8). Both ride on the frames the walkers ask for and
 * never ask for their own; only a tap on the Temple, which sends the doves
 * up in a rush, does so for a couple of seconds.
 */

const PUFFS = 9
const DOVES = 14
const RUSH_S = 2.4

/** One wing, hinged on the body's line (x = 0), and half the body; the other half is its mirror. */
function wing(): BufferGeometry {
  const g = new BufferGeometry()
  const p = [0, 0, 0.5, 0.85, 0.02, 0.08, 0, 0, -0.3, 0.85, 0.02, 0.08, 0.95, 0, -0.32, 0, 0, -0.3, 0, 0, 0.72, 0.13, -0.03, 0.2, 0, 0, -0.75]
  g.setAttribute('position', new BufferAttribute(new Float32Array(p), 3))
  return g
}

export function CityFx({ bridge, still, light }: { bridge: Bridge; still: boolean; light: number }) {
  const invalidate = useThree((s) => s.invalidate)
  const smoke = useRef<InstancedMesh>(null)
  const doves = useRef<InstancedMesh>(null)
  const puff = useMemo(() => new SphereGeometry(1, 9, 7), [])
  const wingGeo = useMemo(() => wing(), [])
  const smokeMat = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.26, depthWrite: false }), [])
  const doveMat = useMemo(() => new MeshBasicMaterial({ side: DoubleSide }), [])
  const o = useMemo(() => new Object3D(), [])
  const rush = useRef(-1e9)

  useEffect(() => {
    smokeMat.color.setScalar(light)
    doveMat.color.setScalar(light)
  }, [smokeMat, doveMat, light])

  useEffect(() => {
    bridge.rouse = () => {
      if (still) return
      rush.current = performance.now()
      invalidate()
    }
    return () => {
      bridge.rouse = undefined
    }
  }, [bridge, still, invalidate])

  useFrame(() => {
    const now = still ? 0 : performance.now()
    const k = SANCTUARY.scale
    const s = smoke.current
    if (s) {
      for (let i = 0; i < PUFFS; i++) {
        const f = (now / 9000 + i / PUFFS) % 1
        o.position.set(SANCTUARY.x + 2.4 * k + f * f * 5 + Math.sin(f * 8 + i) * 0.25, MOUNT_TOP + 3.4 * k + f * 12, SANCTUARY.z - f * 1.6)
        o.rotation.set(0, 0, 0)
        o.scale.setScalar(Math.max(0.001, Math.sin(Math.min(1, f * 1.08) * Math.PI) ** 0.7 * (0.5 + f * 1.3)))
        o.updateMatrix()
        s.setMatrixAt(i, o.matrix)
      }
      s.instanceMatrix.needsUpdate = true
    }
    const d = doves.current
    if (d) {
      const t = (now - rush.current) / 1000 / RUSH_S
      // Up and outwards in a rush, then drifting back.
      const lift = t >= 0 && t < 1 ? Math.sin(t * Math.PI) ** 1.2 : 0
      for (let i = 0; i < DOVES; i++) {
        const a = now / 5200 + i * 0.23 + Math.sin(i * 7) * 0.12
        const r = 13 + Math.sin(i * 2.4) * 3 + lift * 5
        const x = SANCTUARY.x - 2 + Math.cos(a) * r * 1.15
        const z = SANCTUARY.z + Math.sin(a) * r
        const y = MOUNT_TOP + 15.5 + Math.sin(i * 1.7 + now / 1900) * 1.3 + lift * 6
        // Long glides between bursts of wingbeats.
        const beat = lift > 0.05 || Math.sin(now / 900 + i * 1.3) > -0.2 ? Math.sin(now / 62 + i * 2) * 0.75 : 0.18
        for (const m of [0, 1]) {
          o.position.set(x, y, z)
          o.rotation.set(0, -a, (m ? -1 : 1) * (beat + 0.12), 'YXZ')
          o.scale.set(m ? -0.85 : 0.85, 0.85, 0.85)
          o.updateMatrix()
          d.setMatrixAt(i * 2 + m, o.matrix)
        }
      }
      d.instanceMatrix.needsUpdate = true
      if (t >= 0 && t < 1) invalidate()
    }
  })

  return (
    <>
      <instancedMesh ref={smoke} args={[puff, smokeMat, PUFFS]} frustumCulled={false} renderOrder={5} />
      <instancedMesh ref={doves} args={[wingGeo, doveMat, DOVES * 2]} frustumCulled={false} />
    </>
  )
}
