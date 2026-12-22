import { useEffect, useLayoutEffect, useMemo, useRef } from 'react'
import { useFrame, useThree } from '@react-three/fiber'
import { AdditiveBlending, type Camera, Color, CylinderGeometry, DoubleSide, type Group, InstancedMesh, type Material, MeshBasicMaterial, Object3D, Plane, PlaneGeometry, Raycaster, RingGeometry, Vector2, Vector3 } from 'three'
import { DECOR, type Decor } from '@sixtysix/shared'
import type { Placing } from '../plotProps'
import type { Bridge } from './bridge'
import { basketGeometry, decorGeometry, ghostGeometry, plantGeometry } from './decor'
import { glowTexture } from './textures'

/**
 * Play in the yard (shared/src/homeFun.ts), inside the <Canvas>: what the
 * family has put up, the one being placed (a ring says whether there is
 * room), and things to tap: the round's baskets under a beam of light, or a
 * neighbour's thirsty plants. Frames are asked for only while there is
 * something to tap.
 */

interface Props {
  bridge: Bridge
  still: boolean
  plain: Material
  /** Decor[] as JSON, so the scene only hears of real changes. */
  decor: string
  bloom: boolean
  /** How bright lamps burn now (0 by day). */
  lamps: number
  placing: Placing | null
  /** 'basket' or 'plant', then x,z of each: "basket|3,4|-5,6". */
  targets: string
  /** The ones already tapped, comma separated. */
  taken: string
}

const MAX = 12
/** A thumb's reach round a target on screen (px). */
const REACH = 40
const GONE_S = 0.45

export function YardToys({ bridge, still, plain, decor, bloom, lamps, placing, targets, taken }: Props) {
  const { gl, camera, size, invalidate } = useThree()
  const list = useMemo(() => JSON.parse(decor) as Decor[], [decor])
  const moving = placing?.id
  const geo = useMemo(() => (list.length || bloom ? decorGeometry(list.filter((d) => d.id !== moving), bloom) : null), [list, bloom, moving])
  useEffect(() => {
    gl.shadowMap.needsUpdate = true
    invalidate()
    return () => geo?.dispose()
  }, [geo, gl, invalidate])

  // ── Things to tap ──
  const { kind, places } = useMemo(() => {
    const [k, ...rest] = targets.split('|')
    return { kind: k, places: rest.map((p) => p.split(',').map(Number) as [number, number]) }
  }, [targets])
  const gone = useMemo(() => new Set(taken ? taken.split(',').map(Number) : []), [taken])
  const goneAt = useRef(new Map<number, number>())
  useEffect(() => {
    if (!gone.size) goneAt.current.clear()
    for (const i of gone) if (!goneAt.current.has(i)) goneAt.current.set(i, performance.now() / 1000)
    invalidate()
  }, [gone, invalidate])
  const toy = useMemo(() => ({ basket: basketGeometry(), dry: plantGeometry(false), green: plantGeometry(true) }), [])
  const beamGeo = useMemo(() => new CylinderGeometry(0.5, 1.1, 9, 12, 1, true).translate(0, 4.5, 0), [])
  const beamMat = useMemo(() => new MeshBasicMaterial({ color: '#ffd76a', transparent: true, opacity: 0.2, depthWrite: false, side: DoubleSide, blending: AdditiveBlending }), [])
  const main = useRef<InstancedMesh>(null)
  const green = useRef<InstancedMesh>(null)
  const beams = useRef<InstancedMesh>(null)
  const o = useMemo(() => new Object3D(), [])

  // ── Picking: a target by its distance on screen, the ground by a ray ──
  useEffect(() => {
    const v = new Vector3()
    const ray = new Raycaster()
    const floor = new Plane(new Vector3(0, 1, 0), 0)
    const px = (cam: Camera, x: number, y: number, z: number): [number, number] => {
      v.set(x, y, z).project(cam)
      return [(v.x * 0.5 + 0.5) * size.width, (-v.y * 0.5 + 0.5) * size.height]
    }
    bridge.pickTarget = (x, y) => {
      let best = -1
      let d = REACH
      places.forEach(([tx, tz], i) => {
        if (gone.has(i)) return
        const [sx, sy] = px(camera, tx, 0.9, tz)
        const dd = Math.hypot(sx - x, sy - y)
        if (dd < d) [best, d] = [i, dd]
      })
      return best
    }
    bridge.pickGround = (x, y) => {
      ray.setFromCamera(new Vector2((x / size.width) * 2 - 1, -(y / size.height) * 2 + 1), camera)
      const hit = ray.ray.intersectPlane(floor, v)
      return hit ? [hit.x, hit.z] : null
    }
    return () => {
      bridge.pickTarget = undefined
      bridge.pickGround = undefined
    }
  }, [bridge, camera, size, places, gone])

  const tmp = useMemo(() => new Vector3(), [])
  useFrame(() => {
    const m = main.current
    if (!m || !places.length) return
    const now = performance.now() / 1000
    let leaving = false
    let near: [number, number] | null = null
    let nearD = 1e9
    let anyOn = false
    places.forEach(([x, z], i) => {
      const t0 = goneAt.current.get(i)
      const k = gone.has(i) ? Math.min(1, (now - (t0 ?? now)) / GONE_S) : 0
      if (gone.has(i) && k < 1) leaving = true
      const bob = still ? 0 : Math.abs(Math.sin(now * 3 + i)) * 0.35
      // Tapped: a basket hops up and shrinks away; a plant springs into flower.
      o.position.set(x, kind === 'basket' ? bob + k * 3 : 0, z)
      o.rotation.set(0, i + (kind === 'basket' && !still ? now * 0.7 : 0), 0)
      o.scale.setScalar(k >= 1 || (k > 0 && kind === 'plant') ? 0 : 1.45 * (1 + Math.sin(k * Math.PI) * 0.35) * (1 - k * k))
      o.updateMatrix()
      m.setMatrixAt(i, o.matrix)
      if (green.current) {
        o.position.y = 0
        o.rotation.y = i
        o.scale.setScalar(kind === 'plant' && gone.has(i) ? 1.45 * (1 + Math.sin(Math.min(1, k * 1.4) * Math.PI) * 0.3) : 0)
        o.updateMatrix()
        green.current.setMatrixAt(i, o.matrix)
      }
      o.position.set(x, 0, z)
      o.scale.setScalar(gone.has(i) ? 0 : 1)
      o.updateMatrix()
      beams.current?.setMatrixAt(i, o.matrix)
      if (gone.has(i)) return
      tmp.set(x, 1, z).project(camera)
      const on = Math.abs(tmp.x) < 0.95 && tmp.y > -0.62 && tmp.y < 0.9 && tmp.z < 1
      if (on) anyOn = true
      const d = Math.hypot(tmp.x, tmp.y)
      if (d < nearD) [near, nearD] = [[tmp.x * size.width, -tmp.y * size.height], d]
    })
    for (const mesh of [m, green.current, beams.current]) if (mesh) mesh.instanceMatrix.needsUpdate = true
    // Nothing left in view: an arrow points to the nearest one.
    const arrow = bridge.arrow
    if (arrow) {
      arrow.style.opacity = near && !anyOn ? '1' : '0'
      if (near) arrow.style.rotate = `${Math.atan2(near[1], near[0])}rad`
    }
    beamMat.opacity = still ? 0.2 : 0.17 + Math.sin(now * 4) * 0.05
    if (leaving || (!still && gone.size < places.length)) invalidate()
  })
  useLayoutEffect(() => {
    for (const mesh of [main.current, green.current, beams.current]) if (mesh) mesh.count = places.length
    invalidate()
  }, [places, invalidate])

  // ── The one being placed ──
  const ghost = useRef<Group>(null)
  const ringGeo = useMemo(() => new RingGeometry(0.88, 1, 40).rotateX(-Math.PI / 2), [])
  const ringMat = useMemo(() => new MeshBasicMaterial({ transparent: true, opacity: 0.95, depthTest: false, side: DoubleSide }), [])
  const colors = useMemo(() => ({ ok: new Color('#7fe04a'), no: new Color('#ff4a34') }), [])
  useLayoutEffect(() => {
    if (placing) ringMat.color.copy(placing.ok ? colors.ok : colors.no)
    invalidate()
  }, [placing, ringMat, colors, invalidate])

  // ── Lamps burning at dusk and at night ──
  const flat = useMemo(() => new PlaneGeometry(9, 9).rotateX(-Math.PI / 2), [])
  const glowMat = useMemo(() => new MeshBasicMaterial({ map: glowTexture(), transparent: true, depthWrite: false, blending: AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }), [])
  useEffect(() => {
    glowMat.opacity = lamps * 0.6
    invalidate()
  }, [lamps, glowMat, invalidate])

  return (
    <>
      {geo && <mesh geometry={geo} material={plain} castShadow receiveShadow />}
      {lamps > 0 && list.filter((d) => d.kind === 'lamp').map((d) => <mesh key={d.id} geometry={flat} material={glowMat} position={[d.x, 0.1, d.z]} renderOrder={2} />)}
      {places.length > 0 && (
        <>
          <instancedMesh key={kind} ref={main} args={[kind === 'basket' ? toy.basket : toy.dry, plain, MAX]} frustumCulled={false} />
          {kind === 'plant' && <instancedMesh ref={green} args={[toy.green, plain, MAX]} frustumCulled={false} />}
          <instancedMesh ref={beams} args={[beamGeo, beamMat, MAX]} frustumCulled={false} renderOrder={5} />
        </>
      )}
      {placing && (
        <group ref={ghost} position={[placing.x, 0, placing.z]}>
          <mesh geometry={ghostGeometry(placing.kind)} material={plain} rotation-y={(placing.turn * Math.PI) / 4} />
          <mesh geometry={ringGeo} material={ringMat} position-y={0.15} scale={DECOR[placing.kind].r + 0.3} renderOrder={6} />
        </group>
      )}
    </>
  )
}
