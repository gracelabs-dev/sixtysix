import { BackSide, type Bone, Color, DoubleSide, Group, MeshBasicMaterial, MeshDepthMaterial, MeshToonMaterial, SkinnedMesh, type Texture } from 'three'
import { ROLL_S, type Run } from '../sim'
import { BONES, runnerGeometry, runnerSkeleton, type BoneName, type RunnerColors } from './body'

export { DEFAULT_COLORS, type RunnerColors } from './body'

/**
 * The runner (body.ts) and how they move. There are no recorded clips: every
 * frame a pose is worked out from the run itself (the stride from the
 * distance covered, so the feet keep the ground's pace at any speed; the
 * jump from the speed upwards) and the bones ease towards it, so any move
 * flows into any other. The cloak and veil hang from bones that lag and
 * flutter with the wind of the run.
 */

/** The dark line round the runner: how far the hull stands out from the body, and its colour. */
const OUTLINE = 0.02
const OUTLINE_COLOR = '#2a1610'
/** The double jump's somersault and the duck's roll turn round a point this high. */
const FLIP_S = 0.52
const FLIP_PIVOT = 1.05
const ROLL_PIVOT = 0.5
/** Seconds a stumble and a cheer last, and a fall takes. */
const STUMBLE_S = 0.6
const CHEER_S = 1
const FALL_S = 0.75

const clamp01 = (v: number) => Math.min(1, Math.max(0, v))
const smooth = (v: number) => v * v * (3 - 2 * v)

export class Runner {
  readonly root = new Group()
  /** Turns the whole body over (somersault, roll, fall) round its own height. */
  private spin = new Group()
  private rig = new Group()
  private mesh: SkinnedMesh
  private outline: SkinnedMesh
  private bones = {} as Record<BoneName, Bone>
  /** The pose the bones are easing to, x y z per bone. */
  private want = new Float32Array(BONES.length * 3)
  private now = new Float32Array(BONES.length * 3)
  /** The hips' height over standing. */
  private lift = 0
  private wantLift = 0
  private stride = 0
  private time = 0
  private flip = -1
  private twirl = -1
  private rollT = -1
  private stumbleT = 99
  private cheerT = 99
  private overT = 0
  private wasRoll = false
  /** Squash and stretch: a damped spring round 1. */
  private squash = 1
  private squashV = 0
  /** The cloth's own swing, lagging behind the body. */
  private sway = 0
  private swayV = 0
  private billow = 0.5
  readonly rim = { color: { value: new Color('#ffe2a8') }, strength: { value: 0.55 } }

  constructor(colors: RunnerColors, ramp: Texture) {
    const geo = runnerGeometry(colors)
    const { root: hips, bones, skeleton } = runnerSkeleton()
    BONES.forEach((name, i) => (this.bones[name] = bones[i]))
    const skin = new MeshToonMaterial({ vertexColors: true, gradientMap: ramp, side: DoubleSide, fog: false })
    // The place's light along the runner's edge, so they stand out from any ground, by night too.
    skin.onBeforeCompile = (s) => {
      s.uniforms.uRim = this.rim.color
      s.uniforms.uRimK = this.rim.strength
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uRim;\nuniform float uRimK;').replace(
        '#include <opaque_fragment>',
        `float edge = 1.0 - abs( dot( normalize( normal ), normalize( vViewPosition ) ) );
  outgoingLight += uRim * smoothstep( 0.62, 0.86, edge ) * uRimK * ( 0.45 + 0.55 * clamp( normal.y + 0.35, 0.0, 1.0 ) );
#include <opaque_fragment>`,
      )
    }
    skin.customProgramCacheKey = () => 'runner'
    this.mesh = new SkinnedMesh(geo, skin)
    this.mesh.castShadow = true
    // Its own material in the shadow pass (see the scene's `plainDepth`).
    this.mesh.customDepthMaterial = new MeshDepthMaterial({ side: DoubleSide })
    this.mesh.frustumCulled = false
    this.rig.add(hips, this.mesh)
    this.mesh.bind(skeleton)

    // The outline: the body once more, inside out, pushed out along its normals before the skinning, in one dark colour.
    const ink = new MeshBasicMaterial({ color: OUTLINE_COLOR, side: BackSide, fog: false })
    ink.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\n  transformed += normalize( normal ) * ${OUTLINE.toFixed(4)};`)
    }
    ink.customProgramCacheKey = () => 'outline'
    this.outline = new SkinnedMesh(geo, ink)
    this.outline.frustumCulled = false
    this.outline.bind(skeleton, this.mesh.bindMatrix)
    this.rig.add(this.outline)
    this.spin.add(this.rig)
    this.root.add(this.spin)
  }

  /** Shows or drops the outline (dropped on the lowest quality step). */
  setOutline(on: boolean) {
    this.outline.visible = on
  }

  private set(bone: number, x: number, y = 0, z = 0) {
    const i = bone * 3
    this.want[i] = x
    this.want[i + 1] = y
    this.want[i + 2] = z
  }

  /** Follows the run. `dt` is world time (slow motion slows it too). */
  update(run: Run, dt: number) {
    this.time += dt
    const p = run.player
    const over = run.phase === 'over'
    // A run started anew: up on the feet again.
    if (!over && this.overT > 0) this.reset()
    for (let i = 0; i < run.events.length; i++) {
      const e = run.events[i]
      if (e.type === 'jump') this.squashV += 2.6
      else if (e.type === 'jump2') {
        this.flip = 0
        this.squashV += 1.6
      } else if (e.type === 'spring') {
        this.squashV += 4.5
        this.twirl = 0
        this.flip = -1
      } else if (e.type === 'land') this.squashV -= 3
      else if (e.type === 'stumble') this.stumbleT = 0
      else if (e.type === 'gate' && e.right) this.cheerT = 0
      else if (e.type === 'verse') this.cheerT = 0
    }
    this.stumbleT += dt
    this.cheerT += dt
    const rolling = p.roll > 0 && !p.airborne && !over
    if (rolling && !this.wasRoll) this.rollT = 0
    this.wasRoll = rolling
    if (this.rollT >= 0) this.rollT = rolling ? this.rollT + dt : -1

    // Which pose, and how quickly the bones take it up.
    let rate = 26
    if (over) {
      this.overT += dt
      if (run.endedBy === 'quit') this.rest()
      else this.fall()
      rate = 14
    } else if (run.flying) {
      this.ride()
      rate = 9
    } else if (rolling) {
      this.tuck(1)
      rate = 30
    } else if (this.flip >= 0) {
      this.tuck(0.85)
      rate = 24
    } else if (p.airborne) {
      this.jump(p.vy)
      rate = 15
    } else this.run(run, dt)
    if (!over && !rolling && !run.flying) this.extras(run)
    const k = 1 - Math.exp(-rate * dt)
    for (let i = 0; i < this.now.length; i++) this.now[i] += (this.want[i] - this.now[i]) * k
    this.lift += (this.wantLift - this.lift) * k
    this.cloth(run, dt)
    for (let i = 0; i < BONES.length; i++) this.bones[BONES[i]].rotation.set(this.now[i * 3], this.now[i * 3 + 1], this.now[i * 3 + 2])
    this.bones.hips.position.y = 1 + this.lift

    // The whole body: where it is, how it leans into a change of lane, and any turning over.
    const r = this.root
    const dx = p.lane * 2.4 - p.x
    r.position.set(p.x, p.y, 0)
    r.rotation.set(0, over ? 0 : -dx * 0.2, over ? 0 : -dx * 0.11)
    let turn = 0
    let pivot = FLIP_PIVOT
    if (this.flip >= 0) {
      this.flip += dt
      const f = clamp01(this.flip / FLIP_S)
      turn = -Math.PI * 2 * (1 - (1 - f) * (1 - f))
      if (f >= 1 || !p.airborne) this.flip = -1
    } else if (rolling) {
      pivot = ROLL_PIVOT
      turn = -Math.PI * 2 * smooth(clamp01(this.rollT / (ROLL_S * 0.92)))
    } else if (over && run.endedBy !== 'quit') {
      pivot = 0.3
      const f = clamp01(this.overT / FALL_S)
      turn = -(Math.PI / 2) * smooth(f)
      r.position.y = p.y * (1 - f) + Math.sin(f * Math.PI) * 0.5
      r.position.z = -f * 1.1
    }
    this.spin.position.y = pivot
    this.rig.position.y = -pivot
    this.spin.rotation.x = turn
    // Off a spring: once round on the way up.
    if (this.twirl >= 0) {
      this.twirl += dt
      const f = clamp01(this.twirl / 0.75)
      r.rotation.y += Math.PI * 2 * (1 - (1 - f) ** 2)
      if (f >= 1 || !p.airborne) this.twirl = -1
    }

    const h = dt > 0 ? Math.min(dt, 1 / 30) : 0
    this.squashV += ((1 - this.squash) * 260 - this.squashV * 19) * h
    this.squash = Math.min(1.2, Math.max(0.72, this.squash + this.squashV * h))
    const wide = 1 / Math.sqrt(this.squash)
    r.scale.set(wide, this.squash, wide)
  }

  // ── Poses. A hanging limb swings forward (−z) with a positive x; the trunk leans forward with a negative one.

  private run(run: Run, dt: number) {
    const pace = run.pace * (run.timeScale > 0 ? 1 : 0)
    // Longer strides rather than ever quicker ones: 15 → 42 units/s is about 2.3 → 3.3 strides a second.
    this.stride += dt * (9.2 + pace * 0.27)
    const fast = clamp01((pace - 15) / 27)
    const sprint = run.boost
    const a = this.stride
    const reach = 0.86 + 0.24 * fast
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      const t = a + i * Math.PI
      const swing = Math.sin(t)
      const through = Math.max(0, Math.cos(t))
      const back = Math.max(0, -swing)
      // Leg: thigh, knee folding as it comes through, the foot pushing off.
      this.set(L[i].leg, 0.34 + reach * swing, 0, s * 0.03)
      this.set(L[i].shin, -(0.24 + (1.35 + 0.45 * fast) * through * through + 0.35 * back))
      this.set(L[i].foot, 0.12 * swing - 0.6 * back + 0.15)
      // The arm on the other side's time, elbow bent, hands coming up towards the chin.
      this.set(L[i].arm, -0.12 - (0.92 + 0.3 * sprint) * swing, s * 0.1, s * (0.2 - 0.08 * swing))
      this.set(L[i].fore, 1.42 - 0.42 * swing, 0, -s * 0.18)
      this.set(L[i].hand, 0.1)
    }
    const lean = 0.17 + 0.1 * fast + 0.2 * sprint
    this.set(B.hips, -lean * 0.5, -0.2 * Math.sin(a), 0.05 * Math.cos(a))
    this.set(B.spine, -lean * 0.4, 0.14 * Math.sin(a))
    this.set(B.chest, -lean * 0.3, 0.3 * Math.sin(a), -0.05 * Math.cos(a))
    this.set(B.head, lean * 0.95, -0.22 * Math.sin(a), 0.02 * Math.cos(a))
    this.wantLift = 0.03 - 0.055 * Math.cos(2 * a) - 0.02 * sprint
  }

  private jump(vy: number) {
    // Going up: one knee high, arms thrown up; coming down: legs reaching for the ground.
    const up = clamp01(vy / 9)
    const down = clamp01(-vy / 9)
    const s = Math.sin(this.stride) >= 0 ? 0 : 1
    const lead = L[s]
    const rear = L[1 - s]
    this.set(lead.leg, 1.25 - 0.55 * down)
    this.set(lead.shin, -1.35 + 0.95 * down)
    this.set(lead.foot, -0.35 + 0.3 * down)
    this.set(rear.leg, -0.45 + 0.75 * down)
    this.set(rear.shin, -0.95 + 0.35 * down)
    this.set(rear.foot, -0.6 + 0.6 * down)
    for (let i = 0; i < 2; i++) {
      const side = i ? 1 : -1
      const front = i === s ? -1 : 1
      this.set(L[i].arm, 0.5 + 0.75 * up * front + 0.25 * down, 0, side * (0.5 + 0.7 * down + 0.4 * up))
      this.set(L[i].fore, 0.7 - 0.3 * down)
      this.set(L[i].hand, 0)
    }
    this.set(B.hips, -0.12)
    this.set(B.spine, -0.08 + 0.12 * up)
    this.set(B.chest, -0.05 + 0.16 * up, 0.1 * (s ? 1 : -1))
    this.set(B.head, 0.12 + 0.1 * up)
    this.wantLift = 0.02
  }

  /** Curled up: the roll under things and the somersault. */
  private tuck(k: number) {
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      this.set(L[i].leg, 2.15 * k, 0, s * 0.08)
      this.set(L[i].shin, -2.3 * k)
      this.set(L[i].foot, -0.4)
      this.set(L[i].arm, 1.15 * k, 0, s * 0.12)
      this.set(L[i].fore, 1.5 * k, 0, -s * 0.5)
      this.set(L[i].hand, 0.3)
    }
    this.set(B.hips, -0.35 * k)
    this.set(B.spine, -0.65 * k)
    this.set(B.chest, -0.55 * k)
    this.set(B.head, -0.65 * k)
    this.wantLift = k === 1 ? -0.52 : 0
  }

  /** Kneeling on the eagle's back, arms out into the wind. */
  private ride() {
    const t = this.time
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      this.set(L[i].leg, 0.75, 0, s * 0.22)
      this.set(L[i].shin, -2.15)
      this.set(L[i].foot, -0.8)
      this.set(L[i].arm, 0.25 + Math.sin(t * 2.2 + i * 2) * 0.1, 0, s * (1.42 + Math.sin(t * 2.6 + i) * 0.14))
      this.set(L[i].fore, 0.15, 0, s * 0.18)
      this.set(L[i].hand, 0, 0, s * 0.2)
    }
    this.set(B.hips, -0.12)
    this.set(B.spine, 0.02)
    this.set(B.chest, 0.12, Math.sin(t * 1.4) * 0.08)
    this.set(B.head, 0.12, Math.sin(t * 0.9) * 0.3)
    this.wantLift = -0.42
  }

  /** Down on the ground, face forward, arms ahead. */
  private fall() {
    const late = clamp01((this.overT - 0.25) / 0.6)
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      this.set(L[i].leg, i ? 0.5 * (1 - late) + 0.15 : -0.2, 0, s * 0.16)
      this.set(L[i].shin, i ? -0.75 : -0.25)
      this.set(L[i].foot, -0.7)
      this.set(L[i].arm, 2.3 + 0.2 * i, 0, s * 0.45)
      this.set(L[i].fore, 0.7 - 0.2 * i)
      this.set(L[i].hand, 0)
    }
    this.set(B.hips, 0)
    this.set(B.spine, 0.1)
    this.set(B.chest, 0.15)
    this.set(B.head, 0.25, 0.45 * late)
    this.wantLift = 0
  }

  /** Catching breath, hands on the knees (the run was ended). */
  private rest() {
    const b = Math.sin(this.time * 7) * 0.05
    for (let i = 0; i < 2; i++) {
      const s = i ? 1 : -1
      this.set(L[i].leg, 0.75, 0, s * 0.12)
      this.set(L[i].shin, -0.75)
      this.set(L[i].foot, 0.05)
      this.set(L[i].arm, 0.85, 0, s * 0.18)
      this.set(L[i].fore, 0.25)
      this.set(L[i].hand, 0)
    }
    this.set(B.hips, -0.3)
    this.set(B.spine, -0.3 + b)
    this.set(B.chest, -0.25 + b)
    this.set(B.head, 0.35 - b)
    this.wantLift = -0.13
  }

  /** On top of the run and the jump: a stumble, a cheer, a look back at the chariots. */
  private extras(run: Run) {
    const w = this.want
    if (this.stumbleT < STUMBLE_S) {
      const k = Math.sin((this.stumbleT / STUMBLE_S) * Math.PI)
      w[B.spine * 3] -= 0.5 * k
      w[B.chest * 3] -= 0.35 * k
      w[B.head * 3] += 0.6 * k
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1
        w[L[i].arm * 3] = w[L[i].arm * 3] * (1 - k) + (1.3 + Math.sin(this.time * 26 + i * 3) * 1.1) * k
        w[L[i].arm * 3 + 2] += s * 1.0 * k
        w[L[i].fore * 3] *= 1 - 0.7 * k
      }
      this.wantLift -= 0.06 * k
    } else if (this.cheerT < CHEER_S) {
      const k = smooth(clamp01(Math.min(this.cheerT * 7, (CHEER_S - this.cheerT) * 5)))
      for (let i = 0; i < 2; i++) {
        const s = i ? 1 : -1
        w[L[i].arm * 3] = w[L[i].arm * 3] * (1 - k) + (2.75 + Math.sin(this.time * 18) * 0.16) * k
        w[L[i].arm * 3 + 2] = w[L[i].arm * 3 + 2] * (1 - k) + s * 0.4 * k
        w[L[i].fore * 3] = w[L[i].fore * 3] * (1 - k) + 0.3 * k
      }
      w[B.head * 3] += 0.25 * k
    } else if (run.chase > 0.55 && Math.sin(this.time * 2.1) > 0.35) {
      // Over the shoulder: how close are they?
      w[B.head * 3 + 1] += 1.15
      w[B.chest * 3 + 1] += 0.3
    }
  }

  /** Cloak and veil: they stream out with speed, lift in a fall, swing after a change of lane, and ripple. */
  private cloth(run: Run, dt: number) {
    const p = run.player
    const t = this.time
    const h = Math.min(dt, 1 / 30)
    const over = run.phase === 'over'
    const wind = over ? 0.1 : clamp01((run.pace * run.timeScale - 4) / 36)
    const rise = p.airborne && !run.flying ? Math.max(-0.35, Math.min(1.1, -p.vy * 0.085)) : 0
    this.billow += (0.22 + wind * 0.95 + rise - this.billow) * Math.min(1, dt * 7)
    // A swing to the side, springing back.
    const side = (p.lane * 2.4 - p.x) * 0.22
    this.swayV += ((side - this.sway) * 60 - this.swayV * 7) * h
    this.sway += this.swayV * h
    const curled = this.rollT >= 0 || this.flip >= 0
    const out = curled ? 0.1 : this.billow
    const flap = curled ? 0.02 : 0.05 + 0.13 * wind
    const speed = 8 + 9 * wind
    if (curled) {
      // Curled up, the cloak lies along the rounded back.
      this.set(B.cape1, 0.25)
      this.set(B.cape2, 0.55)
      this.set(B.cape3, 0.5)
    } else {
    this.set(B.cape1, -(out * 0.62) + Math.sin(t * speed) * flap * 0.6, 0, -this.sway * 0.7)
    this.set(B.cape2, -(out * 0.34) + Math.sin(t * speed - 1.1) * flap, Math.sin(t * speed * 0.6) * flap * 0.5, -this.sway * 0.8)
    this.set(B.cape3, -(out * 0.1) + Math.sin(t * speed - 2.3) * flap * 1.7, 0, -this.sway * 0.6)
    }
    this.set(B.veil1, -(out * 0.55) + Math.sin(t * speed * 1.1 - 0.6) * flap * 0.8, 0, -this.sway * 0.6)
    this.set(B.veil2, -(out * 0.4) + Math.sin(t * speed * 1.1 - 2) * flap * 1.5, 0, -this.sway * 0.7)
    // (The cloth is stiffer in time than the limbs: it follows its own spring above.)
    const k = 1 - Math.exp(-16 * dt)
    for (let b = B.cape1; b <= B.veil2; b++) for (let c = 0; c < 3; c++) this.now[b * 3 + c] += (this.want[b * 3 + c] - this.now[b * 3 + c]) * k
  }

  private reset() {
    this.overT = 0
    this.flip = this.twirl = this.rollT = -1
    this.stumbleT = this.cheerT = 99
    this.squash = 1
    this.squashV = 0
    this.wasRoll = false
  }

  dispose() {
    this.mesh.geometry.dispose()
    this.mesh.skeleton.dispose()
    ;(this.mesh.material as MeshToonMaterial).dispose()
    ;(this.outline.material as MeshBasicMaterial).dispose()
    this.mesh.customDepthMaterial?.dispose()
  }
}

/** Bone numbers by name, and the limbs left (0) and right (1). */
const B = Object.fromEntries(BONES.map((n, i) => [n, i])) as Record<BoneName, number>
const L = [
  { leg: B.legL, shin: B.shinL, foot: B.footL, arm: B.armL, fore: B.foreL, hand: B.handL },
  { leg: B.legR, shin: B.shinR, foot: B.footR, arm: B.armR, fore: B.foreR, hand: B.handR },
] as const
