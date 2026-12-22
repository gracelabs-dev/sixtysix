import { useCallback, useEffect, useLayoutEffect, useRef } from 'react'
import { Box3, Vector3, type Material, type Object3D, type Texture } from 'three'
import type { CameraControls } from '@react-three/drei'
import type { Bridge } from './bridge'

/**
 * What the two 3D scenes (the city, My Home) share round the canvas: the
 * camera rig's gestures, the tap test, the
 * pixel-ratio cap and the hand-over to 2D when the GPU drops the context.
 * The turn / zoom / compass buttons are NavButtons.tsx.
 */

/** A tap is a press that moves less than this (px) and lasts less than TAP_MS. */
const TAP_PX = 9
const TAP_MS = 600

/** A phone-sized screen: the scenes spend less there (pixel ratio, shadow map). */
export const smallScreen = () => Math.min(window.innerWidth, window.innerHeight) < 600

/** Device pixels: sharp on desktops, capped on phones (3× screens) to keep the frame rate. */
export function maxDpr(): number {
  const dpr = window.devicePixelRatio || 1
  return Math.min(dpr, smallScreen() ? 1.75 : 2)
}

/**
 * The canvas's onCreated: WebGL context lost (GPU reset, too many contexts) →
 * `onLost`. R3F drops the context itself when a canvas unmounts
 * (`forceContextLoss`), which fires the same event: a canvas that has left
 * the page is not a loss.
 */
export function useContextLost(onLost?: () => void) {
  return useCallback(
    ({ gl }: { gl: { domElement: HTMLCanvasElement } }) => {
      gl.domElement.addEventListener('webglcontextlost', (e) => {
        e.preventDefault()
        if (gl.domElement.isConnected) onLost?.()
      })
    },
    [onLost],
  )
}

export interface RigLimits {
  minDist: number
  maxDist: number
  minPolar: number
  maxPolar: number
  /** Where the camera's target may go. */
  boundary: [Vector3, Vector3]
  /** A farm game's camera (My Home): the view never turns or tilts; one finger or the left button drags the land, two fingers pinch. */
  fixed?: { azimuth: number; polar: number }
}

/**
 * The camera gestures of both scenes. Phones: one finger pans like a map, two
 * pinch (zoom) and drag/twist (turn and tilt). Mouse: left turns, right pans,
 * wheel zooms. Clamped to `limits`.
 */
export function configureRig(c: CameraControls, limits: RigLimits) {
  const A = (c.constructor as unknown as { ACTION: Record<string, number> }).ACTION
  c.mouseButtons.left = A.ROTATE as never
  c.mouseButtons.right = A.SCREEN_PAN as never
  c.mouseButtons.middle = A.DOLLY as never
  c.mouseButtons.wheel = A.DOLLY as never
  // SCREEN_PAN slides along the ground, like dragging a map (TRUCK would climb with the tilted screen).
  c.touches.one = A.TOUCH_SCREEN_PAN as never
  c.touches.two = A.TOUCH_DOLLY_ROTATE as never
  c.touches.three = A.TOUCH_SCREEN_PAN as never
  // A tilted view foreshortens the ground: go further for the same finger travel, so the land stays under it.
  const proto = Object.getPrototypeOf(c) as CameraControls
  c.forward = (d, smooth) => proto.forward.call(c, d / Math.max(0.35, Math.cos(c.polarAngle)), smooth)
  c.minDistance = limits.minDist
  c.maxDistance = limits.maxDist
  c.minPolarAngle = limits.minPolar
  c.maxPolarAngle = limits.maxPolar
  c.dollyToCursor = true
  c.smoothTime = 0.45
  c.draggingSmoothTime = 0.1
  c.azimuthRotateSpeed = 0.8
  c.polarRotateSpeed = 0.8
  c.dollySpeed = 0.8
  c.setBoundary(new Box3(limits.boundary[0], limits.boundary[1]))
  if (limits.fixed) {
    c.mouseButtons.left = A.SCREEN_PAN as never
    c.touches.two = A.TOUCH_DOLLY_SCREEN_PAN as never
    c.minAzimuthAngle = c.maxAzimuthAngle = limits.fixed.azimuth
    c.minPolarAngle = c.maxPolarAngle = limits.fixed.polar
    // The land stays under the finger while dragging, then glides to a stop.
    c.draggingSmoothTime = 0.02
    c.smoothTime = 0.3
  }
}

/**
 * Zooming to a finger leaves the pivot above or below the ground. Once the camera rests, slide the pivot along the
 * line of sight back onto it: the picture doesn't change, and the next pinch or turn goes round what you look at.
 */
export function pivotSeat(groundAt: (x: number, z: number) => number, limits: Pick<RigLimits, 'minDist' | 'maxDist' | 'boundary'>) {
  const pos = new Vector3()
  const aim = new Vector3()
  const at = new Vector3()
  const box = new Box3(limits.boundary[0], limits.boundary[1])
  let tried = ''
  return (c: CameraControls) => {
    if (c.active) return
    c.getTarget(aim)
    if (Math.abs(groundAt(aim.x, aim.z) - aim.y) < 0.05) return
    c.getPosition(pos)
    const key = `${pos.x},${pos.y},${pos.z}`
    if (key === tried) return
    tried = key
    const was = aim.distanceTo(pos)
    const dir = aim.sub(pos).divideScalar(was)
    if (dir.y > -0.05) return
    const above = (s: number) => pos.y + dir.y * s - groundAt(pos.x + dir.x * s, pos.z + dir.z * s) > 0
    let hi = 0
    while (above(hi) && hi < limits.maxDist * 1.5) hi += 4
    let lo = Math.max(0, hi - 4)
    for (let i = 0; i < 8; i++) {
      const mid = (lo + hi) / 2
      if (above(mid)) lo = mid
      else hi = mid
    }
    let d = Math.min(limits.maxDist, Math.max(limits.minDist, hi))
    // Outside the boundary the next drag would jump back in.
    while (d > limits.minDist && !box.containsPoint(at.copy(dir).multiplyScalar(d).add(pos))) d -= 1
    if (Math.abs(d - was) < 0.05) return
    at.copy(dir).multiplyScalar(d).add(pos)
    void c.setLookAt(pos.x, pos.y, pos.z, at.x, at.y, at.z, false)
  }
}

/**
 * Pointer handlers for the scene's box: taps (a press that hardly moved) go
 * to `onTap` with the point in the box; two fingers twisting turn the view
 * (camera-controls does pinch and the two-finger drag). Presses on the
 * scene's own UI (`ui`, a selector) are left alone.
 */
export function useScenePointer(bridge: Bridge, box: React.RefObject<HTMLDivElement | null>, ui: string, onTap: (e: React.PointerEvent, x: number, y: number) => void) {
  const press = useRef<{ x: number; y: number; t: number; id: number; multi: boolean } | null>(null)
  const pointers = useRef(new Map<number, { x: number; y: number }>())
  const tapRef = useRef(onTap)
  tapRef.current = onTap
  const isUi = (e: React.PointerEvent) => !!(e.target as HTMLElement).closest(ui)
  return {
    onPointerDown: (e: React.PointerEvent) => {
      if (isUi(e)) return
      pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (pointers.current.size > 1 && press.current) press.current.multi = true
      else press.current = { x: e.clientX, y: e.clientY, t: performance.now(), id: e.pointerId, multi: false }
    },
    onPointerMove: (e: React.PointerEvent) => {
      const ps = pointers.current
      const prev = ps.get(e.pointerId)
      if (!prev) return
      if (ps.size === 2 && e.pointerType === 'touch' && !bridge.fixedView) {
        const [a, b] = [...ps.entries()]
        const other = a[0] === e.pointerId ? b[1] : a[1]
        const before = Math.atan2(prev.y - other.y, prev.x - other.x)
        const after = Math.atan2(e.clientY - other.y, e.clientX - other.x)
        let d = after - before
        if (d > Math.PI) d -= 2 * Math.PI
        if (d < -Math.PI) d += 2 * Math.PI
        if (Math.abs(d) < 0.3) {
          void bridge.controls?.rotate(d, 0, false)
          bridge.invalidate()
        }
      }
      ps.set(e.pointerId, { x: e.clientX, y: e.clientY })
    },
    onPointerUp: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId)
      const p = press.current
      if (!p || p.id !== e.pointerId) return
      press.current = null
      if (p.multi || Math.hypot(e.clientX - p.x, e.clientY - p.y) > TAP_PX || performance.now() - p.t > TAP_MS || isUi(e)) return
      const r = box.current!.getBoundingClientRect()
      tapRef.current(e, e.clientX - r.left, e.clientY - r.top)
    },
    onPointerCancel: (e: React.PointerEvent) => {
      pointers.current.delete(e.pointerId)
      press.current = null
    },
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  }
}

/** The name label (registered in bridge.labels) under a tap, if any. */
export function labelAt(bridge: Bridge, e: React.PointerEvent): string | null {
  for (const [id, el] of bridge.labels) {
    if (el.style.display === 'none') continue
    // A label is a zero-size anchor; its children are what you see.
    for (const c of el.querySelectorAll<HTMLElement>('*')) {
      // A name faded out (My Home zoomed out) is not there to tap.
      if (getComputedStyle(c).opacity === '0') continue
      const b = c.getBoundingClientRect()
      if (b.width && e.clientX >= b.left && e.clientX <= b.right && e.clientY >= b.top && e.clientY <= b.bottom) return id
    }
  }
  return null
}

/**
 * No frames while the scene can't be seen: scrolled out of view
 * (IntersectionObserver) or the tab hidden. `bridge.paused` stops the
 * townsfolk asking; showing again asks for a frame.
 */
export function usePauseWhenHidden(bridge: Bridge, box: React.RefObject<HTMLDivElement | null>) {
  useEffect(() => {
    const el = box.current
    if (!el) return
    let onScreen = true
    const update = () => {
      const paused = !onScreen || document.visibilityState === 'hidden'
      if (paused === bridge.paused) return
      bridge.paused = paused
      if (!paused) {
        bridge.onResume?.()
        bridge.invalidate()
      }
    }
    const io = typeof IntersectionObserver !== 'undefined' ? new IntersectionObserver((es) => {
      onScreen = es.some((e) => e.isIntersecting)
      update()
    }) : null
    io?.observe(el)
    document.addEventListener('visibilitychange', update)
    return () => {
      io?.disconnect()
      document.removeEventListener('visibilitychange', update)
    }
  }, [bridge, box])
}

/**
 * Frees everything a scene holds when it goes (geometries, materials, their
 * textures). A layout-effect cleanup: it runs before React detaches the
 * children, so the scene is still whole. (R3F then drops the WebGL context.)
 */
export function useDisposeOnUnmount(scene: Object3D) {
  useLayoutEffect(
    () => () => {
      const mats = new Set<Material>()
      scene.traverse((o) => {
        const m = o as Object3D & { geometry?: { dispose: () => void }; material?: Material | Material[]; dispose?: () => void }
        m.geometry?.dispose()
        if (m.material) for (const x of Array.isArray(m.material) ? m.material : [m.material]) mats.add(x)
        if ((o as { isInstancedMesh?: boolean }).isInstancedMesh) m.dispose?.()
      })
      for (const m of mats) {
        for (const v of Object.values(m)) if ((v as Texture | null)?.isTexture) (v as Texture).dispose()
        const u = (m as Material & { uniforms?: Record<string, { value: unknown }> }).uniforms
        if (u) for (const { value } of Object.values(u)) if ((value as Texture | null)?.isTexture) (value as Texture).dispose()
        m.dispose()
      }
      const bg = (scene as Object3D & { background?: unknown }).background as Texture | null
      if (bg?.isTexture) bg.dispose()
    },
    [scene],
  )
}
