import { useFrame, useThree } from '@react-three/fiber'
import { useEffect, useRef, useState } from 'react'
import {
  Color,
  DirectionalLight,
  Fog,
  Group,
  HemisphereLight,
  InstancedMesh,
  Matrix4,
  Mesh,
  MeshBasicMaterial,
  MeshDepthMaterial,
  PerspectiveCamera,
  PlaneGeometry,
  Quaternion,
  Scene,
  ShaderMaterial,
  Vector3,
  type BufferGeometry,
  type Camera,
  type Material,
  type Texture,
  type WebGLRenderer,
} from 'three'
import { playSfx } from '../../game/sfx'
import { bakeAo } from '../../world/city3d/ao'
import { Geo } from '../../world/city3d/geo'
import { rng } from '../../world/city3d/space'
import { maxDpr } from '../../world/city3d/rig'
import { plasterTexture } from '../../world/city3d/textures'
import { EAGLE_Y, lapAt, LANE_W, POWER_SECONDS, TILE, type Biome, type PowerKind, type Run, type RunEvent, type Thing } from '../sim'
import { air, bend, bright, curved, FLAT_Z, toon, toonRamp } from './curve'
import { Halos, Particles, type Puff } from './fx'
import { blend, moodOf, newMood } from './moods'
import * as L from './places'
import * as P from './props'
import { Runner, type RunnerColors } from './runner'
import { flatWaterMaterial, seaUniforms, WALL_H, waterMaterial } from './sea'
import { horizon, skyDome, skyMaterial, type Horizon } from './sky'
import { dotTexture, landTexture, pathTexture, roadTexture, sandTexture, scrollTexture, signTexture } from './textures'

/**
 * The run drawn with three.js (inside the Canvas): the sky, tiles of ground,
 * every model instanced by kind, the parted sea's walls, lights and shekels, the answer
 * gates and the runner, with dust and sparks. It steps `run` every frame it
 * draws and reports each frame back through `lab.frame` for the HTML on top.
 *
 * Frames: the canvas draws on demand (`frameloop="demand"`) and the scene asks
 * for the next frame itself: at once while the run is on, fewer while the
 * question is read or the end card is up, and one a second while it is paused
 * (the start and pause cards: nothing moves). `frame` allocates nothing.
 */

export interface SceneProps {
  /** The run to step (read every frame, so it may be swapped for a new one), and what to call after each step. */
  lab: {
    readonly run: Run
    readonly paused: boolean
    /** `events` and `runnerAt` are only good during the call (both are reused). `lean`: the device is on the lowest quality step. */
    frame: (run: Run, events: RunEvent[], runnerAt: { x: number; y: number }, lean: boolean) => void
    /** Hands over what asks for a frame now (the run was started, paused or resumed). */
    onWake: (wake: () => void) => void
    /** The words on the scroll `n` places ahead (0 = the next one to gather). */
    word: (n: number) => string
  }
  colors: RunnerColors
}

/** Model name (as `Thing.model`) → geometry and how many may be out at once. */
function buildModels(): Record<string, { geo: BufferGeometry; cap: number }> {
  const m: Record<string, { geo: BufferGeometry; cap: number }> = {}
  const add = (name: string, geo: BufferGeometry, cap = 30) => (m[name] = { geo, cap })
  for (let i = 0; i < 5; i++) add('house' + i, P.house(100 + i), 40)
  for (let i = 0; i < 3; i++) add('palm' + i, P.palm(200 + i), 40)
  for (let i = 0; i < 2; i++) add('obelisk' + i, P.obelisk(300 + i), 12)
  for (let i = 0; i < 2; i++) add('dune' + i, P.dune(400 + i), 30)
  add('pylon', P.pylon(500), 6)
  add('bricks', P.brickRows(510), 20)
  add('papyrus', P.papyrus(520), 20)
  add('jars', P.jars(530), 20)
  add('kerb', P.kerb(TILE), 30)
  for (let i = 0; i < 3; i++) add('rock' + i, P.seaRock(600 + i), 30)
  for (let i = 0; i < 3; i++) add('coral' + i, P.coral(610 + i), 30)
  for (let i = 0; i < 2; i++) add('kelp' + i, P.kelp(620 + i), 30)
  add('shells', P.shells(630), 20)
  add('wheel', P.wheel(640), 8)
  add('pile', P.brickPile(700), 30)
  add('beam', P.linenBeam(710), 30)
  add('cart', P.strawCart(720), 30)
  add('sledge', P.stoneSledge(730), 30)
  add('reef', P.reef(740), 30)
  add('arch', P.coralArch(750), 30)
  add('boulder', P.boulder(760), 30)
  // The wilderness.
  add('stones', P.stoneRow(770), 30)
  add('awning', P.awning(780), 30)
  add('rockBlock', P.desertBoulder(790), 30)
  for (let i = 0; i < 3; i++) add('outcrop' + i, P.outcrop(900 + i), 30)
  for (let i = 0; i < 2; i++) add('acacia' + i, P.acacia(910 + i), 30)
  for (let i = 0; i < 3; i++) add('tent' + i, P.tent(920 + i), 30)
  add('fire', P.campfire(930), 12)
  add('tabernacle', P.tabernacle(940), 3)
  add('serpent', P.bronzeSerpent(950), 3)
  // The Jordan.
  add('riverStones', P.stoneRow(960, [P.J.stone, P.J.stoneDark]), 30)
  add('trunk', P.fallenTrunk(965), 30)
  add('riverBoulder', P.desertBoulder(970, [P.J.stone, P.J.stoneDark]), 30)
  for (let i = 0; i < 2; i++) add('riverRock' + i, P.desertBoulder(975 + i, [P.J.stone, '#7d8a5a']), 20)
  for (let i = 0; i < 2; i++) add('willow' + i, P.willow(980 + i), 30)
  add('memorial', P.memorial(985), 3)
  add('ark', P.arkBearers(990), 3)
  // Jericho.
  add('wall', P.cityWall(995, TILE, false), 16)
  add('wallRahab', P.cityWall(996, TILE, true), 6)
  // Platforms to run along (and their ramped ends), and the quail flying at you.
  for (const ramp of [false, true]) {
    const k = ramp ? 'Ramp' : ''
    add('hauled' + k, P.hauledStone(1000, ramp), 6)
    add('shelf' + k, P.rockShelf(1010, ramp, [P.S.rock, P.S.rockDark, P.S.moss], true), 6)
    add('ledge' + k, P.rockShelf(1020, ramp, [P.W.rockPale, P.W.rock, P.W.rockDark]), 6)
    add('riverLedge' + k, P.rockShelf(1030, ramp, [P.J.stone, P.J.stoneDark, '#7d8a5a']), 6)
  }
  add('quailA', P.quail(1040, true), 12)
  add('quailB', P.quail(1040, false), 12)
  // The people and animals on the way, and what grows along the path.
  for (let i = 0; i < 4; i++) add('folk' + i, L.folk(i), 24)
  add('trumpeter', L.trumpeter(1210), 12)
  add('donkey', L.donkey(1211), 16)
  add('sheepOne', L.sheepOne(1212), 40)
  add('sheep', L.sheepFlock(1213), 8)
  add('camel', L.camel(1214, true), 20)
  add('camelRest', L.camel(1215, false), 16)
  add('tuft', L.tuft(1220, ['#6faa3e', '#86c04c', '#5b9436']), 120)
  add('fern', L.tuft(1221, ['#3f8f4a', '#56a858', '#2f7a40'], undefined, 0.95), 60)
  add('scrub', L.tuft(1222, ['#a8954e', '#8f8a48', '#c0a45c'], undefined, 0.5), 70)
  add('flowers', L.tuft(1223, ['#6faa3e', '#86c04c'], ['#ffffff', '#f7a3c0', '#b48be8'], 0.6), 110)
  add('poppies', L.tuft(1224, ['#6faa3e', '#9ac04c'], ['#f0452e', '#ff6a3a'], 0.65), 60)
  add('pebbles', L.pebbles(1225, ['#a08a74', '#7d6a5c']), 70)
  // The Nile.
  add('lotus', L.lotus(1230), 30)
  add('felucca0', L.felucca(1231, '#d9583a'), 8)
  add('felucca1', L.felucca(1232, '#3a78b8'), 8)
  add('basket', L.basket(1233), 3)
  add('skiff', L.skiff(1234), 30)
  add('nets', L.nets(1235), 30)
  add('hippo', L.hippo(1236), 24)
  // Elim.
  for (let i = 0; i < 2; i++) add('pool' + i, L.pool(1240 + i), 12)
  add('trough', L.trough(1242), 30)
  add('palmTrunk', L.palmTrunk(1243), 30)
  // Sinai.
  for (let i = 0; i < 3; i++) add('crag' + i, L.crag(1250 + i), 24)
  add('deadTree', L.deadTree(1253), 20)
  add('torch', L.torch(1254), 24)
  add('altar12', L.altar12(1255), 3)
  add('burningBush', L.burningBush(1256), 3)
  add('rockArch', L.rockArch(1257), 30)
  add('darkStones', P.stoneRow(1258, [L.N.pale, L.N.dark]), 30)
  add('darkRock', P.desertBoulder(1259, [L.N.rock, L.N.dark]), 30)
  add('roller', L.roller(1260, [P.W.rock, P.W.rockDark]), 10)
  add('rollerDark', L.roller(1261, [L.N.pale, L.N.dark]), 10)
  // The camp by night.
  for (let i = 0; i < 2; i++) add('tentLit' + i, L.tentLit(1270 + i), 24)
  add('embers', L.embers(1272), 30)
  add('baggage', L.baggage(1273), 24)
  // Jericho, Canaan.
  add('rubble', L.rubble(1280), 30)
  add('vines', L.vines(1281), 30)
  add('wheat', L.wheat(1282), 24)
  add('stoneHouse', L.stoneHouse(1283), 10)
  add('hives', L.hives(1284), 12)
  for (let i = 0; i < 2; i++) add('olive' + i, L.olive(1285 + i), 30)
  add('cypress', L.cypress(1287), 30)
  add('greenHill', L.greenHill(1288), 24)
  add('fieldWall', L.fieldWall(1289), 30)
  add('grapes', L.grapes(1290), 30)
  add('hay', L.hay(1291), 24)
  add('winepress', L.winepress(1292), 24)
  for (const ramp of [false, true]) {
    const k = ramp ? 'Ramp' : ''
    add('quay' + k, L.quay(1295, ramp), 6)
    add('terrace' + k, L.terrace(1296, ramp), 6)
    add('darkLedge' + k, P.rockShelf(1297, ramp, [L.N.pale, L.N.rock, L.N.dark]), 6)
  }
  add('spring', L.spring(1299), 8)
  return m
}

/** Models without baked shade: they fly, roll, shine, or are too small for it to show. */
const NO_SHADE = /^(grapes|embers|fire|spring|torch|burningBush|quail|roller|tuft|fern|scrub|flowers|poppies|pebbles|shells|kelp|lotus|dune|greenHill)/

/** What shines, how high up, how wide and in which colour. */
const FIRE = new Color('#ff8a2e')
const WATER = new Color('#7fe6f4')
const GLOWS: Record<string, { y: number; size: number; color: Color; k: number }> = {
  fire: { y: 0.6, size: 6, color: FIRE, k: 0.7 },
  torch: { y: 2.5, size: 4.6, color: FIRE, k: 0.7 },
  tentLit0: { y: 0.9, size: 5, color: FIRE, k: 0.5 },
  tentLit1: { y: 0.9, size: 5, color: FIRE, k: 0.5 },
  altar12: { y: 2, size: 9, color: FIRE, k: 0.8 },
  burningBush: { y: 1.8, size: 9, color: FIRE, k: 0.9 },
  embers: { y: 0.5, size: 4.5, color: FIRE, k: 0.6 },
  baggage: { y: 2, size: 2.4, color: FIRE, k: 0.5 },
  spring: { y: 0.9, size: 3.6, color: WATER, k: 0.5 },
}

/** Road and ground materials per place (the beach before the sea has its own). */
const GROUND: Record<Biome | 'shore', [road: GroundName, land: GroundName]> = {
  egypt: ['egyptRoad', 'sand'],
  nile: ['nilePath', 'bank'],
  shore: ['seaPath', 'sand'],
  sea: ['seaPath', 'seaBed'],
  elim: ['elimPath', 'oasis'],
  sinai: ['sinaiPath', 'crags'],
  night: ['nightPath', 'camp'],
  wilderness: ['track', 'wild'],
  jordan: ['riverbed', 'meadow'],
  jericho: ['jerichoPath', 'sand'],
  canaan: ['canaanPath', 'fields'],
}

/** The ground's pictures, painted at load. */
function groundTextures() {
  return {
    egyptRoad: roadTexture(),
    sand: sandTexture(false),
    seaBed: sandTexture(true),
    seaPath: pathTexture(29, { base: '#d9c394', dark: '#9a7f56', light: '#fbf0cf', puddles: 'rgba(110,190,206,0.6)', pebbles: ['#b9a27c', 60] }),
    nilePath: pathTexture(31, { base: '#c79d68', dark: '#8a6238', light: '#efd3a0', prints: true, pebbles: ['#b08a60', 70], petals: ['#7fae48', '#9ac45a'] }),
    bank: landTexture(32, { base: '#7fa446', dark: '#4f7a30', light: '#b6cf6c', grass: ['#5f9434', '#8fbe4c', '#a8cf60'] }),
    elimPath: pathTexture(33, { base: '#e3c58c', dark: '#b08a50', light: '#fff0c8', slabs: '#efdcb2', petals: ['#6fae48', '#8cc45a'] }),
    oasis: landTexture(34, { base: '#86b850', dark: '#4e8a3a', light: '#c6de7c', grass: ['#5fa03a', '#92c850', '#b4dc68'], flowers: ['#ffffff', '#ffd85a'] }),
    sinaiPath: pathTexture(35, { base: '#82605e', dark: '#4a3038', light: '#b08a7c', cracks: '#ff7a30', pebbles: ['#7a5c60', 170] }),
    crags: landTexture(36, { base: '#69484e', dark: '#3c2630', light: '#94706c' }),
    nightPath: pathTexture(37, { base: '#b08e78', dark: '#6a4e50', light: '#e0c2a0', prints: true, pebbles: ['#8a7068', 80] }),
    camp: landTexture(38, { base: '#94725e', dark: '#5c4244', light: '#c09c7c', ripples: true }),
    track: pathTexture(41, { base: '#dba671', dark: '#9a5c34', light: '#fbdcae', prints: true, pebbles: ['#b87c52', 120] }),
    wild: landTexture(43, { base: '#cd8a58', dark: '#97502e', light: '#f0bf88', ripples: true }),
    riverbed: pathTexture(47, { base: '#a89c84', dark: '#6e6858', light: '#d9d0b8', pebbles: ['#b4ab98', 420], puddles: 'rgba(90,150,166,0.55)' }),
    meadow: landTexture(53, { base: '#87a04c', dark: '#566f30', light: '#c0cd78', grass: ['#6f9438', '#9cb850', '#b8cc68'] }),
    jerichoPath: pathTexture(55, { base: '#d9ab72', dark: '#a06c3c', light: '#fbe0ae', slabs: '#e8c690', prints: true, pebbles: ['#b98656', 60] }),
    canaanPath: pathTexture(57, { base: '#dcb67c', dark: '#a87c46', light: '#fff0c8', slabs: '#eed8ac', petals: ['#f7a3c0', '#ffffff', '#f0607a', '#8cc45a'] }),
    fields: landTexture(58, { base: '#8fc254', dark: '#5c9438', light: '#cbe47e', grass: ['#6aa83c', '#9ad052', '#c0e070'], flowers: ['#ffffff', '#f7a3c0', '#ffd85a', '#f0523a'] }),
  }
}
type GroundName = keyof ReturnType<typeof groundTextures>

const m4 = new Matrix4()
const q = new Quaternion()
const turn = new Quaternion()
const up = new Vector3(0, 1, 0)
const along = new Vector3(0, 0, 1)
const across = new Vector3(1, 0, 0)
const v = new Vector3()
const sc = new Vector3()

/** `t`: the scene's clock, for what walks or rolls. */
function thingMatrix(o: Thing, dist: number, t: number, out: Matrix4): Matrix4 {
  q.setFromAxisAngle(up, o.ry)
  // Sinking things go down into the sand and shrink; a flock flies off upwards.
  const k = 1 - o.sink * 0.6
  sc.set(o.scale * k, o.scale * k, o.scale * k)
  let y = o.y + o.sink * (o.model === 'quail' ? 6 : -2.5)
  if (o.walk) {
    // A step up and down, rocking from side to side.
    const a = t * 7 + o.s * 0.13 + o.x
    y += Math.abs(Math.sin(a)) * 0.09
    q.multiply(turn.setFromAxisAngle(along, Math.sin(a) * 0.07))
  } else if (o.model.startsWith('roller')) q.multiply(turn.setFromAxisAngle(across, (o.s - dist) * -0.1 + t * 6))
  v.set(o.x, y, dist - o.s)
  return out.compose(v, q, sc)
}

/** One model's instances, and what decides which of them are drawn. */
interface Model {
  mesh: InstancedMesh
  /** The model's height, and how far it reaches from where it stands (at scale 1). */
  top: number
  reach: number
  /** It throws a shadow. */
  casts: boolean
  /** This frame: how many are drawn, and how many of those (the first ones) stand where a shadow can fall into view. */
  n: number
  near: number
  glow: (typeof GLOWS)[string] | undefined
}

/** The camera's height over the track, and how much of the runner's height it follows. */
const EYE = 6.4
const EYE_RISE = 0.35
/** … and on the eagle, where it goes up with them. */
const EYE_RISE_FLYING = 0.92
/** The camera's height may be this much off what the horizon is worked out from (its shake). */
const EYE_SLACK = 0.5
/** Something has to be this far under the horizon before it is left out (the ground is drawn in flat pieces, not as a true curve). */
const HIDDEN_SLACK = 0.5
/**
 * The sun's shadow map reaches 45 ahead of the runner on the ground (its
 * camera, in the constructor), and shadows fall forwards, so nothing further
 * ahead than this can throw one into view.
 */
const SHADOW_AHEAD = 48
/** More than the tallest pickup stands over its `y` (the pillar of cloud, bobbing), and more than any reaches along the track. */
const PICKUP_TOP = 2.4
const PICKUP_REACH = 1

/** Everything drawn, built once; `frame` steps the run and moves it all. */
class ExodusWorld {
  readonly root = new Group()
  readonly fog = new Fog('#f7d3a0', 45, 215)
  /** The light now, gliding towards the place's. */
  private mood = newMood('egypt')
  private clock = { value: 0 }
  private flash = { value: 0 }
  private nextFlash = 2
  private models = new Map<string, Model>()
  private modelList: Model[] = []
  /** A flock's two wing poses, by its model name. */
  private flocks = new Map<string, [up: Model, down: Model]>()
  private tiles: { group: Group; road: Mesh; sand: Mesh; walls: Mesh[]; caps: Mesh[]; river: Mesh }[] = []
  private groundMat: Record<GroundName, Material>
  private shekels: InstancedMesh
  private lights: InstancedMesh
  private powerMeshes: Record<PowerKind, InstancedMesh>
  private pickupMeshes: InstancedMesh[]
  /** The next scrolls of the verse, facing the runner, and the words painted on each. */
  private scrolls: { mesh: Mesh; text: string }[] = []
  private halos: Halos
  private eagle = new Group()
  private wings: Mesh[] = []
  /** Seconds since the eagle set the runner down (it flies on); large: gone. */
  private eagleAway = 99
  private bolt: Mesh
  private rise = EYE_RISE
  private sprinting = false
  /** How strongly fires and lamps glow in this light. */
  private lamps = 0.3
  private gate = new Group()
  private signs: Mesh[] = []
  private signFor = ''
  private sky: Mesh
  private far: Horizon
  private hemi: HemisphereLight
  private dust: Particles
  private sparks: Particles
  private drift: Particles
  private materials: Material[]
  private textures: Texture[]
  private runner: Runner
  private disposed = false
  private shake = 0
  /** The track distance of the horizon (see `frame`). */
  private crest = Infinity
  /** Dev (`window.__exodusWorld.cull = false`): draw what is under the horizon too, to check that leaving it out changes no pixel. */
  cull = true
  /** Shaders, buffers and textures readied behind the start card: 0 not yet, 1 compiled (one frame with everything in it is still to be drawn), 2 done. */
  private warm: 0 | 1 | 2 = 0
  private compiling = 0
  private gl: WebGLRenderer | null = null
  private scene: Scene | null = null
  private camera: Camera | null = null
  private wake: () => void = () => {}
  /** The resolution the run is drawn at (lowered step by step on a slow device). */
  private dpr = maxDpr()
  /** How far quality has been stepped down: 0 full, 1 resolution 1, 2 no shadows, 3 resolution 0.75. */
  private quality = 0
  private slow = { frames: 0, time: 0 }
  private sun: DirectionalLight
  private time = 0
  /** The run the light was last set for. */
  private lit: Run | null = null
  private chariots: { group: Group; wheels: Mesh[] }[] = []

  constructor(colors: RunnerColors) {
    const root = this.root
    const far = horizon(this.clock)
    const tiles = this.tiles
    const gate = this.gate
    const signs = this.signs
    const paint = plasterTexture()
    const propMat = toon({ map: paint })
    // The few models that are not instanced (the gates, the chariots) have a material of their own, and their own
    // one in the shadow pass: three keeps one shader per material and works it out again every time the same
    // material goes from an instanced mesh to a plain one, which would be several times a frame.
    const plainMat = toon({ map: paint })
    const plainDepth = new MeshDepthMaterial()
    const models = buildModels()
    for (const [name, { geo, cap }] of Object.entries(models)) {
      const mesh = new InstancedMesh(geo, propMat, cap)
      const casts = !name.startsWith('dune') && !name.startsWith('shells')
      mesh.castShadow = casts
      mesh.receiveShadow = true
      mesh.count = 0
      mesh.visible = false
      // No frustum test: one model's instances line the whole track, so together they are always in view,
      // and the shader bends them away from where three thinks they are. `place` leaves out what can't be seen.
      mesh.frustumCulled = false
      geo.computeBoundingBox()
      geo.computeBoundingSphere()
      const sphere = geo.boundingSphere!
      const model: Model = { mesh, top: geo.boundingBox!.max.y, reach: Math.hypot(sphere.center.x, sphere.center.z) + sphere.radius, casts, n: 0, near: 0, glow: GLOWS[name] }
      // The shadow pass draws only the instances near enough to throw a shadow into view.
      mesh.onBeforeShadow = () => void (mesh.count = model.near)
      mesh.onAfterShadow = () => void (mesh.count = model.n)
      this.models.set(name, model)
      this.modelList.push(model)
      root.add(mesh)
    }
    // A flock's models come in pairs: wings up (`…A`) and down (`…B`).
    for (const [name, up] of this.models) {
      const down = name.endsWith('A') ? this.models.get(name.slice(0, -1) + 'B') : undefined
      if (down) this.flocks.set(name.slice(0, -1), [up, down])
    }

    // Ground: a road and the sand round it per tile, a pool reused as the run goes on.
    const road = new PlaneGeometry(9.4, TILE, 1, 8).rotateX(-Math.PI / 2)
    const sand = new PlaneGeometry(170, TILE, 12, 8).rotateX(-Math.PI / 2)
    const tex = groundTextures()
    const groundMat = {} as Record<GroundName, Material>
    const lands = new Set<GroundName>(Object.values(GROUND).map(([, land]) => land))
    for (const name of Object.keys(tex) as GroundName[]) {
      if (lands.has(name)) tex[name].repeat.set(16, 2)
      // (Paths are see-through at their ragged edges. `depthWrite` off: they lie on the land, 1 cm up.)
      groundMat[name] = toon({ map: tex[name], vertexColors: false, transparent: !lands.has(name), depthWrite: lands.has(name) })
    }
    const water = waterMaterial()
    const wallGeo = new PlaneGeometry(TILE, WALL_H, 12, 1).rotateY(Math.PI / 2)
    const capGeo = new PlaneGeometry(60, WALL_H, 10, 1)
    const riverMat = flatWaterMaterial()
    const riverGeo = new PlaneGeometry(60, TILE, 10, 8).rotateX(-Math.PI / 2)
    for (let i = 0; i < Math.ceil(260 / TILE) + 2; i++) {
      const group = new Group()
      const r = new Mesh(road, groundMat.egyptRoad)
      r.receiveShadow = true
      r.position.y = 0.01
      const s = new Mesh(sand, groundMat.sand)
      s.receiveShadow = true
      // The walls of water: no frustum test either (bent by their shader); `frame` hides them by tile.
      const walls = [-1, 1].map((side) => {
        const w = new Mesh(wallGeo, water)
        w.position.set(side * 7.6, WALL_H / 2, 0)
        w.frustumCulled = false
        return w
      })
      // Their end faces stand at the near end of the tile.
      const caps = [-1, 1].map((side) => {
        const c = new Mesh(capGeo, water)
        c.position.set(side * (7.6 + 30), WALL_H / 2, TILE / 2)
        c.frustumCulled = false
        return c
      })
      // The Nile, flat beside the path on the right.
      const river = new Mesh(riverGeo, riverMat)
      river.position.set(6.6 + 30, 0.06, 0)
      // (See-through at its edges, so it must come before the dust and the glows, not over them.)
      r.renderOrder = -0.5
      group.add(r, s, ...walls, ...caps, river)
      root.add(group)
      tiles.push({ group, road: r, sand: s, walls, caps, river })
    }

    // Pickups: small glowing lights (XP) and, now and then, a gold shekel (a coin).
    const coinMat = toon({ emissive: new Color('#7a4a00'), emissiveIntensity: 0.6 })
    const shekels = new InstancedMesh(P.coin(), coinMat, 16)
    shekels.castShadow = true
    const lights = new InstancedMesh(L.light(), coinMat, 260)
    const powerMat = toon({ emissive: new Color('#5a4a20'), emissiveIntensity: 0.35 })
    const powerMeshes: Record<PowerKind, InstancedMesh> = {
      manna: new InstancedMesh(P.mannaJar(), powerMat, 4),
      cloud: new InstancedMesh(P.cloudPillar(), powerMat, 4),
      staff: new InstancedMesh(P.staff(), powerMat, 4),
      eagle: new InstancedMesh(eagleIcon(), powerMat, 4),
      sandals: new InstancedMesh(L.sandals(), powerMat, 4),
      timbrel: new InstancedMesh(L.timbrel(), powerMat, 4),
    }
    const pickupMeshes = [shekels, lights, ...Object.values(powerMeshes)]
    for (const m of pickupMeshes) {
      m.count = 0
      m.visible = false
      m.frustumCulled = false
      root.add(m)
    }

    // The scrolls of the verse.
    const scrollGeo = new PlaneGeometry(2.1, 1.05)
    const scrolls = [0, 1].map(() => {
      const mesh = new Mesh(scrollGeo, curved(new MeshBasicMaterial({ fog: false, map: scrollTexture('') })))
      mesh.frustumCulled = false
      mesh.visible = false
      root.add(mesh)
      return { mesh, text: '' }
    })

    // The eagle that carries the runner.
    const eagle = this.eagle
    const eagleParts = [L.eagleBody(), L.eagleWing(false), L.eagleWing(true)].map((geo) => {
      const m = new Mesh(geo, plainMat)
      m.castShadow = true
      m.customDepthMaterial = plainDepth
      m.frustumCulled = false
      eagle.add(m)
      return m
    })
    eagleParts[1].position.set(0.35, -0.2, -0.3)
    eagleParts[2].position.set(-0.35, -0.2, -0.3)
    this.wings = eagleParts.slice(1)
    eagle.visible = false
    root.add(eagle)

    // Answer gates: three frames and their signs.
    const frameGeo = P.gateFrame()
    const signGeo = new PlaneGeometry(2.3, 1.3)
    for (let i = 0; i < 3; i++) {
      const f = new Mesh(frameGeo, plainMat)
      f.castShadow = true
      f.customDepthMaterial = plainDepth
      f.position.x = (i - 1) * LANE_W
      // An empty sign from the start, so the shader with a picture is compiled before the first question.
      const s = new Mesh(signGeo, curved(new MeshBasicMaterial({ fog: false, map: signTexture('') })))
      s.position.set((i - 1) * LANE_W, 4.05, 0.4)
      signs.push(s)
      gate.add(f, s)
    }
    gate.visible = false
    root.add(gate)

    // The sky and what stands on the horizon follow the camera.
    const sky = new Mesh(skyDome(), skyMaterial(this.mood, this.clock, this.flash))
    // Round the camera, so always in view.
    sky.frustumCulled = false
    sky.renderOrder = -1
    for (const f of far.groups) root.add(f.group)
    root.add(sky)
    const bolt = lightning(far.materials[0])
    bolt.visible = false
    root.add(bolt)

    // Pharaoh's chariots, one each side, out of sight behind the camera until you stumble.
    const wheelGeo = P.chariotWheel()
    for (const seed of [800, 801]) {
      const group = new Group()
      const body = new Mesh(P.chariot(seed), plainMat)
      body.castShadow = true
      body.customDepthMaterial = plainDepth
      group.add(body)
      const wheels = P.CHARIOT_WHEELS.map(([x, y, z]) => {
        const w = new Mesh(wheelGeo, plainMat)
        w.position.set(x, y, z)
        w.castShadow = true
        w.customDepthMaterial = plainDepth
        group.add(w)
        return w
      })
      group.visible = false
      root.add(group)
      this.chariots.push({ group, wheels })
    }

    // Light: a warm sun from behind the runner's shoulder, sky and sand bounce.
    const hemi = new HemisphereLight('#d6ecff', '#c99460', 1.1)
    const sun = new DirectionalLight('#fff0d4', 2.4)
    sun.position.set(-7, 18, 12)
    sun.target.position.set(0, 0, -8)
    sun.castShadow = true
    sun.shadow.mapSize.set(1024, 1024)
    const cam = sun.shadow.camera
    cam.left = -14
    cam.right = 14
    cam.top = 22
    cam.bottom = -14
    cam.near = 1
    cam.far = 70
    sun.shadow.bias = -0.0015
    sun.shadow.normalBias = 0.03
    root.add(hemi, sun, sun.target)

    const dust = new Particles(dotTexture(), 160)
    const sparks = new Particles(dotTexture(), 220, true)
    const drift = new Particles(dotTexture(), 180)
    // (Halos: the lights ahead, the fires of the place, the pickups.)
    const halos = new Halos(dotTexture(), 340)
    root.add(dust.points, sparks.points, drift.points, halos.points)

    const materials: Material[] = [propMat, plainMat, plainDepth, coinMat, powerMat, water, riverMat, ...far.materials, ...scrolls.map((s) => s.mesh.material as Material), ...Object.values(groundMat), ...signs.map((s) => s.material as Material), sky.material as Material]
    const textures: Texture[] = [paint, ...Object.values(tex)]
    this.groundMat = groundMat
    this.shekels = shekels
    this.lights = lights
    this.powerMeshes = powerMeshes
    this.pickupMeshes = pickupMeshes
    this.sky = sky
    this.far = far
    this.scrolls = scrolls
    this.halos = halos
    this.bolt = bolt
    this.hemi = hemi
    this.sun = sun
    this.dust = dust
    this.sparks = sparks
    this.drift = drift
    this.materials = materials
    this.textures = textures
    this.runner = new Runner(colors, toonRamp())
    root.add(this.runner.root)
    this.shadeModels()
  }

  /**
   * Soft shade in the corners and at the foot of things, worked out once and
   * painted into their colours: a few milliseconds at a time while the start
   * card is up (all at once it would hold up a phone for a second or two).
   */
  private shadeModels() {
    const todo = [...this.models].filter(([name]) => !NO_SHADE.test(name))
    const slice = () => {
      // Never during a run (Run was tapped at once): the rest waits for the next card.
      if (this.running) return void (this.shading = setTimeout(slice, 500))
      const until = performance.now() + 6
      do {
        const next = todo.shift()
        if (!next) return
        const geo = next[1].mesh.geometry
        bakeAo(geo, { ground: () => 0, reach: 1.8, samples: 5, strength: 0.5 })
        geo.getAttribute('color').needsUpdate = true
      } while (performance.now() < until)
      this.shading = setTimeout(slice, 12)
    }
    this.shading = setTimeout(slice, 60)
  }
  private running = false
  private shading: ReturnType<typeof setTimeout> | undefined

  /** `wake` asks the canvas for a frame. */
  attach(scene: Scene, gl: WebGLRenderer, camera: Camera, wake: () => void) {
    scene.add(this.root)
    scene.fog = this.fog
    scene.background = this.mood.horizon
    this.gl = gl
    this.scene = scene
    this.camera = camera
    this.wake = wake
    this.compile()
  }

  detach(scene: Scene) {
    scene.remove(this.root)
    scene.fog = null
    this.gl = this.scene = this.camera = null
    this.wake = () => {}
  }

  /**
   * Compiles every shader in the scene, shown or not (obstacles, the walls of
   * water, the gates, the chariots, power-ups), while the start card is up, so
   * none is compiled in the middle of a run; off the main thread where the
   * browser can. Called when the scene is attached; when it is through,
   * `warmUp` does the rest.
   */
  private compile() {
    const { gl, scene, camera } = this
    if (!gl || !scene || !camera || this.disposed) return
    const turn = ++this.compiling
    void gl.compileAsync(scene, camera).then(() => {
      if (this.disposed || turn !== this.compiling || this.warm) return
      this.warm = 1
      this.wake()
    })
  }

  /**
   * Once, when the shaders are compiled: a frame with everything in it, which
   * nobody sees (the real frame is drawn over it in the same step). It sends
   * every model, the ground textures of every place and the shadow pass's
   * shaders to the graphics card now instead of when each first shows up
   * mid-run. `frame` puts everything back.
   */
  private warmUp() {
    const { gl, scene, camera } = this
    if (this.warm !== 1 || !gl || !scene || !camera) return
    this.warm = 2
    for (const m of this.modelList) {
      m.mesh.visible = true
      m.mesh.castShadow = m.casts
      m.mesh.count = m.n = m.near = 1
    }
    for (const mesh of this.pickupMeshes) {
      mesh.visible = true
      mesh.count = 1
    }
    const grounds = Object.values(this.groundMat)
    this.tiles.forEach((slot, i) => {
      slot.group.visible = slot.road.visible = slot.sand.visible = true
      slot.road.material = grounds[i % grounds.length]
      for (const w of slot.walls) w.visible = true
      for (const c of slot.caps) c.visible = true
      slot.river.visible = true
    })
    this.gate.visible = true
    for (const c of this.chariots) c.group.visible = true
    for (const f of this.far.groups) f.group.visible = true
    this.eagle.visible = this.bolt.visible = true
    for (const s of this.scrolls) s.mesh.visible = true
    for (const p of [this.dust, this.sparks, this.drift, this.halos]) p.points.visible = true
    gl.render(scene, camera)
  }

  /** Point sizes are in world units: they scale with the canvas height. */
  resize(heightPx: number, dpr: number) {
    for (const p of [this.dust, this.sparks, this.drift, this.halos]) p.setScale(heightPx * Math.min(dpr, 2) * 0.9)
  }

  frame(r: Run, real: number, camera: PerspectiveCamera, setDpr: (dpr: number) => void, word: (n: number) => string) {
    this.running = real > 0 && r.phase !== 'over'
    this.warmUp()
    // The first frame after a wait (the pause card, a hidden tab) is not a slow frame.
    real = Math.min(real, 0.1)
    r.step(real)
    const dt = Math.min(real, 0.05) * r.timeScale
    this.time += Math.min(real, 0.05)
    const t = this.time
    const events = r.events

    this.runner.update(r, dt)

    // Events → effects and sounds.
    const p = r.player
    for (const e of events) {
      if (e.type === 'jump') playSfx('runJump')
      if (e.type === 'jump2') {
        playSfx('runJump2')
        // A puff of air under the feet.
        for (let i = 0; i < 10; i++) {
          const a = (i / 10) * Math.PI * 2
          this.dust.emit(PUFF.air, p.x + Math.cos(a) * 0.3, p.y, Math.sin(a) * 0.3, Math.cos(a) * 3, -0.5, Math.sin(a) * 3)
        }
      }
      if (e.type === 'lane') playSfx('runLane')
      if (e.type === 'roll') {
        playSfx('runRoll')
        // A spray of sand out to both sides as the runner drops into the duck.
        for (let i = 0; i < 12; i++) {
          const side = i % 2 ? 1 : -1
          this.dust.emit(PUFF.spray, p.x + side * (0.3 + Math.random() * 0.3), 0.15, (Math.random() - 0.5) * 0.6, side * (1.5 + Math.random() * 2.5), 0.8 + Math.random() * 1.5, 1.5)
        }
      }
      if (e.type === 'light') {
        playSfx('runLight')
        for (let i = 0; i < 3; i++) this.sparks.emit(PUFF.light, p.x + (Math.random() - 0.5) * 0.6, p.y + 1 + Math.random() * 0.4, -0.3, (Math.random() - 0.5) * 3, 1 + Math.random() * 2, 1)
      }
      if (e.type === 'spring') {
        playSfx('runSpring')
        this.shake = Math.max(this.shake, 0.2)
        for (let i = 0; i < 34; i++) this.dust.emit(i % 3 ? PUFF.splash : PUFF.air, p.x + (Math.random() - 0.5) * 1.1, 0.2 + Math.random() * 0.6, (Math.random() - 0.5) * 1.1, (Math.random() - 0.5) * 5, 5 + Math.random() * 9, (Math.random() - 0.5) * 4 + 3)
      }
      if (e.type === 'word' || e.type === 'verse') {
        if (e.type === 'word') playSfx('runWord')
        else playSfx('runVerse')
        const many = e.type === 'verse' ? 80 : 24
        for (let i = 0; i < many; i++) this.sparks.emit(i % 4 ? PUFF.gateGold : PUFF.gateWhite, p.x + (Math.random() - 0.5) * 1.6, p.y + 1 + Math.random() * 1.4, -0.6, (Math.random() - 0.5) * (many > 50 ? 11 : 6), Math.random() * (many > 50 ? 9 : 5), (Math.random() - 0.5) * 4)
      }
      if (e.type === 'eagleDown') this.eagleAway = 0
      if (e.type === 'land') {
        playSfx('runLand')
        this.shake = Math.max(this.shake, 0.12)
        for (let i = 0; i < 8; i++) this.dust.emit(PUFF.land, p.x + (Math.random() - 0.5) * 0.8, 0.15, (Math.random() - 0.5) * 0.6, (Math.random() - 0.5) * 3, Math.random() * 1.5)
      }
      // The chariots come thundering up behind you.
      if (e.type === 'stumble' || e.type === 'crash') {
        playSfx('runHooves')
        this.shake = 0.5
        for (let i = 0; i < 18; i++) this.dust.emit(PUFF.stumble, p.x, 0.8, -0.8, (Math.random() - 0.5) * 6, Math.random() * 4, (Math.random() - 0.5) * 3)
      }
      if (e.type === 'shekel') {
        for (let i = 0; i < 14; i++) this.sparks.emit(PUFF.shekel, p.x, p.y + 1.2, -0.4, (Math.random() - 0.5) * 5, Math.random() * 4 + 1, (Math.random() - 0.5) * 3)
        playSfx('runShekel')
      }
      if (e.type === 'gate') {
        if (e.right) {
          for (let i = 0; i < 70; i++) this.sparks.emit(Math.random() < 0.7 ? PUFF.gateGold : PUFF.gateWhite, p.x + (Math.random() - 0.5) * 2, 1 + Math.random() * 3, -1 - Math.random() * 2, (Math.random() - 0.5) * 9, Math.random() * 7, (Math.random() - 0.5) * 6)
          playSfx('runGateRight')
        } else playSfx('wrong')
      }
      if (e.type === 'phase' && e.phase === 'warn') playSfx('horn')
      if (e.type === 'power') {
        for (let i = 0; i < 40; i++) this.sparks.emit(e.kind === 'cloud' ? PUFF.powerWhite : PUFF.powerGold, p.x + (Math.random() - 0.5) * 1.5, p.y + 0.5 + Math.random() * 2, -0.5 + (Math.random() - 0.5), (Math.random() - 0.5) * 6, Math.random() * 5, (Math.random() - 0.5) * 4)
        if (e.kind === 'staff') this.shake = Math.max(this.shake, 0.35)
        playSfx(e.kind === 'staff' ? 'runStaff' : e.kind === 'eagle' ? 'runEagle' : e.kind === 'timbrel' ? 'runTimbrel' : 'runPower')
      }
      if (e.type === 'shielded') {
        playSfx('runShield')
        this.shake = Math.max(this.shake, 0.3)
        for (let i = 0; i < 30; i++) this.dust.emit(PUFF.shield, p.x + (Math.random() - 0.5) * 2, 0.5 + Math.random() * 2, -1, (Math.random() - 0.5) * 5, Math.random() * 3)
      }
    }

    // Feet kick up a little sand while running, more while sliding under something.
    // (Once the sprint is well under way: a slow swipe is not a sprint.)
    if (r.boost > 0.45 && !this.sprinting) {
      this.sprinting = true
      if (r.phase === 'run') playSfx('runSprint')
    } else if (r.boost < 0.05) this.sprinting = false
    const kick = p.roll > 0 ? 1.6 : 0.5 + r.boost * 0.9
    if (real > 0 && !p.airborne && r.phase !== 'over' && Math.random() < kick * r.timeScale + 0.05)
      this.dust.emit(PUFF.kick, p.x + (Math.random() - 0.5) * 0.5, 0.1, 0.3, (Math.random() - 0.5) * 1.2, 0.6 + Math.random(), 2)

    // Sprinting: sparks of light fly off behind. The sandals and the timbrel leave a trail too.
    if (real > 0 && r.phase !== 'over') {
      if (r.boost > 0.3 && Math.random() < 0.7) this.sparks.emit(PUFF.trail, p.x + (Math.random() - 0.5) * 0.7, p.y + 0.3 + Math.random() * 1.5, 0.4, (Math.random() - 0.5) * 0.8, 0.2, 9 + Math.random() * 6)
      if (r.powers.sandals && Math.random() < 0.6) this.sparks.emit(PUFF.sandals, p.x + (Math.random() - 0.5) * 0.4, p.y + 0.12, 0.2, (Math.random() - 0.5) * 0.6, 0.5, 5)
      if (r.powers.timbrel && Math.random() < 0.5) this.sparks.emit(TIMBREL[Math.floor(Math.random() * 3)], p.x + (Math.random() - 0.5) * 1.6, p.y + 0.6 + Math.random() * 1.7, 0.2, (Math.random() - 0.5) * 1.5, 1.4, 3)
      if (r.flying && Math.random() < 0.7) this.dust.emit(PUFF.wind, p.x + (Math.random() < 0.5 ? -1 : 1) * (2 + Math.random() * 2), p.y - 0.5 + Math.random(), -2, 0, 0, 16)
    }

    const moved = r.pace * dt
    this.dust.step(dt, moved * 0.2)
    this.sparks.step(Math.min(real, 0.05), 0)

    // Sand (Egypt) or bubbles (the sea) drifting past.
    let biome: Biome = 'egypt'
    for (let i = 0; i < r.tiles.length; i++) {
      const tile = r.tiles[i]
      if (r.dist < tile.s || r.dist >= tile.s + TILE) continue
      biome = tile.biome
      break
    }
    if (real > 0 && Math.random() < 0.7) {
      const d = DRIFT[biome]
      const wide = biome === 'sea' ? (Math.random() < 0.5 ? -1 : 1) * (5.5 + Math.random() * 2) : (Math.random() - 0.5) * 18
      this.drift.emit(d.puffs[Math.floor(Math.random() * d.puffs.length)], wide, d.low + Math.random() * d.high, -12 - Math.random() * 42, d.vx + (Math.random() - 0.5), d.vy + (Math.random() - 0.5) * 0.5)
    }
    this.drift.step(dt, moved * 1.1)

    // The horizon. The curved world drops by `bend.down` × (distance ahead)², so the line of sight
    // from the camera's height touches the ground at a crest about 58 ahead; past it the ground is
    // out of sight, and something `top` high standing `d` past it shows above it only while
    // bend.down × d² < top. What is under the horizon is not drawn (`hidden`). The camera's height
    // here is the most it can be once it has moved this frame.
    const eye = Math.max(camera.position.y, EYE + p.y * this.rise) + EYE_SLACK
    const back = FLAT_Z - camera.position.z
    this.crest = r.dist - FLAT_Z + back + Math.sqrt(back * back + eye / bend.down.value)

    // Tiles.
    for (let i = 0; i < this.tiles.length; i++) {
      const slot = this.tiles[i]
      const tile = r.tiles[i]
      slot.group.visible = !!tile
      if (!tile) continue
      slot.group.position.z = r.dist - tile.s - TILE / 2
      const ground = GROUND[tile.shore ? 'shore' : tile.biome]
      slot.road.material = this.groundMat[ground[0]]
      slot.sand.material = this.groundMat[ground[1]]
      slot.road.visible = slot.sand.visible = !this.hidden(tile.s, 0)
      // The Red Sea stands on both sides; the Jordan heaped up on the left only (upstream).
      const sea = tile.biome === 'sea'
      const river = tile.biome === 'jordan'
      slot.river.visible = tile.biome === 'nile' && !tile.shore && !this.hidden(tile.s, 0)
      // (The crest of the water rolls half a unit higher.)
      const water = !this.hidden(tile.s, WALL_H + 0.5)
      slot.walls[0].visible = water && (sea || river)
      slot.walls[1].visible = water && sea
      // The walls' end faces: at the near end of the first tile in the water, and of the first one after it.
      slot.caps[0].visible = water && (tile.seaStart || tile.seaEnd || tile.riverStart || tile.riverEnd)
      slot.caps[1].visible = water && (tile.seaStart || tile.seaEnd)
    }

    // Instanced models. (Plain loops over the long lists: `for … of` makes an object per step until the engine has optimised it.)
    const { modelList, pickupMeshes } = this
    const { scenery, obstacles, pickups } = r
    for (let i = 0; i < modelList.length; i++) modelList[i].n = modelList[i].near = 0
    // Fires and lamps: faint by day, wide and warm in the dark.
    const mood = this.mood
    const gloom = 1 - Math.min(1, Math.max(0, (mood.power - 1.5) / 1.1))
    this.lamps = 0.3 + 0.7 * gloom
    const halos = this.halos
    halos.begin()
    for (let i = 0; i < r.springs.length; i++) this.place(this.models.get('spring'), r.springs[i], r.dist)
    for (let i = 0; i < scenery.length; i++) this.place(this.models.get(scenery[i].model), scenery[i], r.dist)
    for (let i = 0; i < obstacles.length; i++) {
      const o = obstacles[i]
      // A flock flaps: each one flips between its wings-up and wings-down model.
      const flock = o.model === 'quail' ? this.flocks.get(o.model) : undefined
      this.place(flock ? flock[Math.sin(t * 22 + o.x * 3) > 0 ? 0 : 1] : this.models.get(o.model), o, r.dist)
    }
    for (let i = 0; i < modelList.length; i++) {
      const m = modelList[i]
      const mesh = m.mesh
      mesh.count = m.n
      // A model with nothing out is skipped altogether, and one with nothing near throws no shadow.
      mesh.visible = m.n > 0
      mesh.castShadow = m.casts && m.near > 0
      if (m.n > 0) mesh.instanceMatrix.needsUpdate = true
    }

    // Pickups spin and bob; taken ones pop up and vanish. A shekel is bigger, so it stands out.
    for (let i = 0; i < pickupMeshes.length; i++) pickupMeshes[i].count = 0
    let scroll = 0
    for (let j = 0; j < pickups.length; j++) {
      const c = pickups[j]
      const z = r.dist - c.s
      if (z < -170 || this.hidden(c.s - PICKUP_REACH, c.y + PICKUP_TOP)) continue
      if (c.kind === 'word') {
        if (c.taken >= 0 || scroll >= this.scrolls.length || z > 3) continue
        const at = this.scrolls[scroll]
        const text = word(scroll++)
        if (at.text !== text) {
          at.text = text
          const mat = at.mesh.material as MeshBasicMaterial
          mat.map?.dispose()
          mat.map = scrollTexture(text)
        }
        at.mesh.position.set(c.x, c.y + 0.35 + Math.sin(t * 2.6 + c.s) * 0.12, z)
        at.mesh.rotation.set(-0.12, Math.sin(t * 1.7 + c.s) * 0.16, 0)
        halos.add(c.x, c.y + 0.35, z - 0.7, 5, GOLD, 0.42)
        continue
      }
      const mesh = c.kind === 'shekel' ? this.shekels : c.kind === 'light' ? this.lights : this.powerMeshes[c.kind]
      const i = mesh.count
      if (i >= mesh.instanceMatrix.count) continue
      const power = c.kind !== 'light' && c.kind !== 'shekel'
      const k = c.taken >= 0 ? Math.max(0, 1 - c.taken / 0.18) : 1
      q.setFromAxisAngle(up, t * (c.kind === 'shekel' ? 4 : power ? 1.5 : 2.5) + c.s * 0.3)
      v.set(c.x, c.y + (c.taken >= 0 ? c.taken * 4 : Math.sin(t * 3 + c.s) * (power ? 0.2 : 0.08)), z)
      sc.setScalar(k * (c.kind === 'shekel' ? 1.2 : power ? 1.45 : 1.15))
      if (c.taken < 0) halos.add(c.x, v.y, z, power ? 4.6 : c.kind === 'shekel' ? 2.4 : 1.7, c.kind === 'cloud' ? WHITE : GOLD, power ? 0.5 : 0.13 + 0.05 * Math.sin(t * 5 + c.s))
      mesh.setMatrixAt(i, m4.compose(v, q, sc))
      mesh.count = i + 1
      // A power-up glows: sparks rise round it as it comes near.
      if (power && c.taken < 0 && z > -60 && real > 0 && Math.random() < 0.25) this.sparks.emit(c.kind === 'cloud' ? PUFF.glowWhite : PUFF.glowGold, c.x + (Math.random() - 0.5), c.y - 0.4, z + (Math.random() - 0.5), 0, 1.5)
    }
    for (let i = 0; i < pickupMeshes.length; i++) {
      const mesh = pickupMeshes[i]
      mesh.visible = mesh.count > 0
      if (mesh.count > 0) mesh.instanceMatrix.needsUpdate = true
    }

    for (let i = 0; i < this.scrolls.length; i++) this.scrolls[i].mesh.visible = i < scroll
    halos.end()

    // The eagle: in from behind, under the runner, wings beating; afterwards up and away ahead.
    const eagle = this.eagle
    const aloft = r.powers.eagle
    if (aloft !== undefined) this.eagleAway = 0
    else this.eagleAway += dt
    eagle.visible = (aloft !== undefined || this.eagleAway < 2.2) && r.phase !== 'over'
    if (eagle.visible) {
      const inn = aloft !== undefined ? Math.min(1, (POWER_SECONDS.eagle - aloft) * 2.2) : 1
      const away = aloft === undefined ? this.eagleAway : 0
      if (away === 0) eagle.position.set(p.x, p.y + 0.12 - (1 - inn) * 0.6, (1 - inn) ** 2 * 7)
      else eagle.position.set(eagle.position.x + dt * 2, EAGLE_Y + away * away * 3.5, -away * away * 13)
      const beat = Math.sin(t * (away > 0 ? 11 : 6.5))
      eagle.rotation.set(0.05 + beat * 0.03, -(p.lane * LANE_W - p.x) * 0.12, away > 0 ? -0.2 : -(p.lane * LANE_W - p.x) * 0.16)
      this.wings[0].rotation.z = 0.12 + beat * 0.42
      this.wings[1].rotation.z = -this.wings[0].rotation.z
    }

    // While a power lasts: the cloud wreathes you in white, the manna in gold.
    if (real > 0 && r.powers.cloud && Math.random() < 0.6) this.dust.emit(PUFF.cloud, p.x + (Math.random() - 0.5) * 1.8, p.y + Math.random() * 2.4, (Math.random() - 0.5) * 1.2, 0, 0.4)
    if (real > 0 && r.powers.manna && Math.random() < 0.5) this.sparks.emit(PUFF.manna, p.x + (Math.random() - 0.5) * 1.4, p.y + 0.4 + Math.random() * 1.8, Math.random() - 0.5, 0, 1)

    // The chariots: closer the higher `chase`; past you once you are caught.
    for (let i = 0; i < this.chariots.length; i++) {
      const c = this.chariots[i]
      const chase = r.chase
      c.group.visible = chase > 0.03
      if (!c.group.visible) continue
      const side = i === 0 ? -1 : 1
      // Right behind you, one each side of your back (a phone held upright sees little of the next lanes up close).
      const z = 2.7 + i * 0.6 + (1 - Math.min(chase, 1)) * 10 - Math.max(0, chase - 1) * 5
      c.group.position.set(Math.max(-3.9, Math.min(3.9, p.x + side * 1.35)), Math.abs(Math.sin(t * 9 + i * 1.7)) * 0.08, z)
      c.group.rotation.z = Math.sin(t * 9 + i) * 0.015
      for (const w of c.wheels) w.rotation.x -= (r.pace * dt) / 0.62
    }

    // The answer gates.
    const g = r.gate ?? r.lastGate
    this.gate.visible = !!g
    if (g) {
      this.gate.position.z = r.dist - g.s
      const key = g.q.id
      if (this.signFor !== key) {
        this.signFor = key
        this.signs.forEach((s, i) => {
          const mat = s.material as MeshBasicMaterial
          mat.map?.dispose()
          mat.map = signTexture(g.q.answers[i])
          mat.needsUpdate = true
        })
      }
    }

    // The light of the place, gliding from one to the next; at once when a run starts anew somewhere else.
    if (r !== this.lit) {
      this.lit = r
      this.eagleAway = 99
      blend(mood, moodOf(biome, lapAt(r.dist)), 1)
      for (const f of this.far.groups) f.up = f.for.includes(biome) ? 1 : 0
    } else blend(mood, moodOf(biome, lapAt(r.dist)), Math.min(1, real * 1.1))
    this.clock.value = t
    // Lightning on the mountain: a flash or two, now and then.
    if (mood.storm > 0.5 && t > this.nextFlash) {
      this.flash.value = 1
      this.nextFlash = t + (Math.random() < 0.35 ? 0.18 : 2.5 + Math.random() * 4)
      this.bolt.position.x = (Math.random() - 0.5) * 320
      this.bolt.scale.x = Math.random() < 0.5 ? -1 : 1
      if (real > 0 && Math.random() < 0.6) playSfx('runThunder')
    }
    if (real > 0) this.flash.value = Math.max(0, this.flash.value - real * 4.5)
    const flash = this.flash.value
    this.bolt.visible = flash > 0.25
    const skyU = (this.sky.material as ShaderMaterial).uniforms
    skyU.uClouds.value = mood.clouds
    skyU.uStars.value = mood.stars
    this.sun.color.copy(mood.light)
    this.sun.intensity = mood.power + flash * 1.6
    this.hemi.color.copy(mood.sky)
    this.hemi.groundColor.copy(mood.ground)
    this.hemi.intensity = mood.ambient + flash * 0.9
    const fog = this.fog
    fog.color.copy(mood.fog)
    fog.near = mood.near
    fog.far = mood.far
    this.runner.rim.color.value.copy(mood.rim)
    this.runner.rim.strength.value = 0.42 + gloom * 0.4
    this.far.tint.copy(mood.distant)
    this.far.haze.copy(mood.fog)

    // Water, the bend, the air.
    seaUniforms.uTime.value = t
    seaUniforms.uDist.value = r.dist
    seaUniforms.uFog.value.copy(mood.fog)
    seaUniforms.uLit.value.copy(mood.light).multiplyScalar(Math.min(1.05, 0.35 + mood.power * 0.27))
    bend.side.value = Math.sin(r.dist / 160) * 0.0008
    air.time.value = t
    air.dist.value = r.dist
    air.shade.value = mood.shade
    air.glow.value.copy(mood.fog).lerp(mood.sun, 0.75)

    // Camera: behind and above, following the lane loosely; wider when fast; a shake on impacts.
    const c = camera
    this.shake = Math.max(0, this.shake - real * 1.6)
    const sh = this.shake
    c.position.x += (p.x * 0.55 - c.position.x) * Math.min(1, real * 6)
    this.rise += ((r.flying ? EYE_RISE_FLYING : EYE_RISE) - this.rise) * Math.min(1, real * 3)
    c.position.y += (EYE + p.y * this.rise - c.position.y) * Math.min(1, real * 5)
    // A touch closer in the sprint, while the view widens: the ground rushes by.
    c.position.z = 9.6 - r.boost * 0.9
    c.position.x += (Math.random() - 0.5) * sh * 0.4
    c.position.y += (Math.random() - 0.5) * sh * 0.3
    const fov = 58 + (r.speed - 15) * 0.5 + r.boost * 9
    if (Math.abs(c.fov - fov) > 0.05) {
      c.fov += (fov - c.fov) * Math.min(1, real * 3.5)
      c.updateProjectionMatrix()
    }
    c.lookAt(p.x * 0.7, 0.4 + p.y * (0.2 + (this.rise - EYE_RISE) * 1.15), -14)
    // Banks a little into a change of lane.
    c.rotateZ((p.x - p.lane * LANE_W) * 0.012)
    // (The haze shines towards the sun, whose direction the shaders need in the camera's space.)
    c.updateMatrixWorld()
    air.sun.value.copy(mood.sunAt).transformDirection(c.matrixWorldInverse)
    this.sky.position.copy(c.position)
    // What stands on the horizon sinks away behind it as the place changes, and the next rises.
    const groups = this.far.groups
    for (let i = 0; i < groups.length; i++) {
      const f = groups[i]
      f.up += ((f.for.includes(biome) ? 1 : 0) - f.up) * Math.min(1, real * 1.6)
      f.group.visible = f.up > 0.02
      f.group.position.set(c.position.x * 0.9, (f.up - 1) * 200 + Math.max(0, c.position.y - EYE) * 0.9, 0)
    }

    // (While the question is read the world goes soft: a CSS blur on the canvas, `.is-reading` in exodus.css.)
    if (real > 0 && (r.phase === 'run' || r.phase === 'gates')) this.watchSpeed(real, setDpr)
  }

  /** Something `top` high whose nearest point is at track distance `s`: is it under the horizon (see `frame`)? */
  private hidden(s: number, top: number): boolean {
    const d = s - this.crest
    return this.cull && d > 0 && bend.down.value * d * d > top + HIDDEN_SLACK
  }

  /** Adds one thing to its model's instances, unless it is under the horizon. */
  private place(m: Model | undefined, t: Thing, dist: number) {
    if (!m || m.n >= m.mesh.instanceMatrix.count) return
    const nearest = t.s - m.reach * t.scale
    const shadows = !this.cull || nearest - dist < SHADOW_AHEAD
    // (A flock that was cleared flies up as it goes: `thingMatrix`.)
    if (!shadows && this.hidden(nearest, m.top * t.scale + t.y + (t.model === 'quail' ? t.sink * 6 : 0))) return
    m.mesh.setMatrixAt(m.n++, thingMatrix(t, dist, this.time, m4))
    if (shadows) m.near = m.n
    const g = m.glow
    if (g && t.sink === 0) this.halos.add(t.x, t.y + g.y * t.scale, dist - t.s, g.size * t.scale, g.color, g.k * this.lamps * (0.86 + 0.14 * Math.sin(this.time * 9 + t.s)))
  }

  /**
   * A phone that can't keep up: over 2 s of running, below ~40 frames a
   * second, step quality down (resolution 1, then no shadows, then 0.75).
   * Never back up within a run: changing it costs more than it saves.
   */
  private watchSpeed(real: number, setDpr: (dpr: number) => void) {
    const w = this.slow
    w.frames++
    w.time += real
    if (w.time < 2) return
    const fps = w.frames / w.time
    w.frames = 0
    w.time = 0
    if (fps >= 40 || this.quality >= 3) return
    this.quality++
    if (this.quality === 1 && this.dpr > 1) this.dpr = 1
    else if (this.quality <= 2) {
      this.quality = 2
      this.sun.castShadow = false
    } else {
      // The last step also drops the extras: the runner's outline here, the speed lines in the HUD.
      this.dpr = 0.75
      this.runner.setOutline(false)
    }
    setDpr(this.dpr)
  }

  /** The device is on the lowest quality step. */
  get lean(): boolean {
    return this.quality >= 3
  }

  dispose() {
    this.disposed = true
    this.runner.dispose()
    const geometries = new Set<BufferGeometry>()
    this.root.traverse((o) => {
      const g = (o as Mesh).geometry
      if (g) geometries.add(g)
    })
    for (const g of geometries) g.dispose()
    for (const m of this.materials) m.dispose()
    for (const t of this.textures) t.dispose()
    this.dust.dispose()
    this.sparks.dispose()
    this.drift.dispose()
    this.halos.dispose()
    clearTimeout(this.shading)
  }
}

const onScreen = new Vector3()
const runnerAt = { x: 0, y: 0 }

/**
 * Frames a second when fewer will do: while the question is read (slow
 * motion, behind the blur and the scroll), behind the end card once the fall
 * has played (drifting sand, the chariots, the water), and while paused (the
 * start and pause cards: nothing moves, so this only repairs a lost picture).
 */
const READ_FPS = 30
const OVER_FPS = 20
const PAUSED_FPS = 1
const OVER_FULL_S = 4

export function ExodusScene({ lab, colors }: SceneProps) {
  const scene = useThree((s) => s.scene)
  const gl = useThree((s) => s.gl)
  const camera = useThree((s) => s.camera)
  const invalidate = useThree((s) => s.invalidate)
  const size = useThree((s) => s.size)
  const dpr = useThree((s) => s.viewport.dpr)
  const [world] = useState(() => new ExodusWorld(colors))
  /** The timer for the next frame while fewer are drawn. */
  const next = useRef(0)

  useEffect(() => {
    const wake = () => invalidate()
    world.attach(scene, gl, camera, wake)
    lab.onWake(wake)
    if (import.meta.env.DEV) Object.assign(window, { __exodusWorld: world, __exodusGl: gl })
    return () => {
      window.clearTimeout(next.current)
      lab.onWake(() => {})
      world.detach(scene)
      world.dispose()
    }
  }, [scene, gl, camera, invalidate, world, lab])

  useEffect(() => world.resize(size.height, dpr), [world, size.height, dpr])

  useFrame((state, real) => {
    const r = lab.run
    // Paused: still drawn (the pause card sits on it), nothing moves.
    world.frame(r, lab.paused ? 0 : real, state.camera as PerspectiveCamera, state.setDpr, lab.word)
    // Where the runner is on screen (above the shoulders): what is picked up flies from there to the top bar.
    const p = r.player
    onScreen.set(p.x, p.y + 1.6, 0).project(state.camera)
    runnerAt.x = (onScreen.x * 0.5 + 0.5) * state.size.width
    runnerAt.y = (0.5 - onScreen.y * 0.5) * state.size.height
    lab.frame(r, r.takeEvents(), runnerAt, world.lean)
    // The next frame: at once while the run is on, else after a wait (a start, a pause or a resume wakes it at once).
    if (next.current) window.clearTimeout(next.current)
    next.current = 0
    const fps = lab.paused ? PAUSED_FPS : r.phase === 'read' ? READ_FPS : r.phase === 'over' && r.phaseT > OVER_FULL_S ? OVER_FPS : 0
    if (fps === 0) invalidate()
    // (The timer fires a little early: the frame is drawn at the screen's next refresh after it.)
    else next.current = window.setTimeout(invalidate, 1000 / fps - 8)
  })

  return null
}

const DUST = new Color('#e9d2a6')
const SAND = new Color('#f4dfb5')
const BUBBLE = new Color('#e8fbff')
const GOLD = new Color('#ffd257')
const WHITE = new Color('#ffffff')

/** The power-up that calls the eagle: a small one, wings out. */
function eagleIcon(): BufferGeometry {
  const g = new Geo()
  g.addColored(L.eagleBody(), new Matrix4().makeScale(0.42, 0.42, 0.42).setPosition(0, 0.2, 0), 1.25)
  for (const mirror of [false, true]) g.addColored(L.eagleWing(mirror), new Matrix4().makeRotationZ(mirror ? -0.5 : 0.5).scale(new Vector3(0.36, 0.42, 0.42)).setPosition(mirror ? -0.14 : 0.14, 0.12, -0.12), 1.25)
  return g.build(2)
}

/** A bolt of lightning, far off over the mountain. */
function lightning(mat: Material): Mesh {
  const g = new Geo()
  const glow = bright('#e8e0ff', 2.4)
  let x = 0
  let y = 250
  const r = rng(77)
  while (y > -60) {
    const nx = x + (r() - 0.5) * 46
    const ny = y - 22 - r() * 26
    const w = 2.6
    g.tris([x - w, y, 0, nx - w, ny, 0, nx + w, ny, 0, x - w, y, 0, nx + w, ny, 0, x + w, y, 0], glow, 0)
    if (r() < 0.3) g.tris([x, y, 0, x + 34, y - 60, 0, x + 37, y - 58, 0], glow, 0)
    x = nx
    y = ny
  }
  const m = new Mesh(g.build(1), mat)
  m.position.z = -650
  m.frustumCulled = false
  return m
}

/** Every kind of particle the scene emits, made once (`frame` allocates nothing). */
const PUFF = {
  /** The double jump's puff of air. */
  air: { size: 0.5, grow: 2, max: 0.5, color: WHITE, peak: 0.5, drag: 2 },
  /** Sand sprayed out by the duck. */
  spray: { size: 0.6, grow: 2.4, max: 0.7, color: DUST, peak: 0.6 },
  land: { size: 0.7, grow: 2.4, max: 0.7, color: DUST, peak: 0.6 },
  stumble: { size: 0.9, grow: 2.2, max: 0.9, color: DUST, peak: 0.7, gravity: 4 },
  shekel: { size: 0.4, max: 0.6, color: GOLD },
  gateGold: { size: 0.45, max: 1.1, color: GOLD, gravity: 5, drag: 1 },
  gateWhite: { size: 0.45, max: 1.1, color: WHITE, gravity: 5, drag: 1 },
  powerGold: { size: 0.4, max: 0.9, color: GOLD, gravity: 3 },
  powerWhite: { size: 0.4, max: 0.9, color: WHITE, gravity: 3 },
  shield: { size: 1.1, grow: 2, max: 0.9, color: WHITE, peak: 0.7 },
  /** Sand kicked up by the feet. */
  kick: { size: 0.45, grow: 2.2, max: 0.55, color: DUST, peak: 0.45 },
  sand: { size: 0.12, max: 3, color: SAND, peak: 0.55, drag: 0 },
  bubble: { size: 0.2, max: 3, color: BUBBLE, peak: 0.6, drag: 0 },
  /** Gathering a light; the sprint's trail; the sandals' and the timbrel's. */
  light: { size: 0.32, max: 0.45, color: GOLD, gravity: 4 },
  trail: { size: 0.42, max: 0.45, color: GOLD, peak: 0.8, drag: 0.5 },
  sandals: { size: 0.4, max: 0.4, color: WHITE, peak: 0.8, drag: 1 },
  timbrelRed: { size: 0.34, max: 0.8, color: new Color('#ff6a4a') },
  timbrelBlue: { size: 0.34, max: 0.8, color: new Color('#5ab4ff') },
  timbrelGold: { size: 0.34, max: 0.8, color: GOLD },
  splash: { size: 0.42, max: 0.9, color: new Color('#aef0fa'), peak: 0.9, gravity: 16, drag: 0.4 },
  wind: { size: 0.5, grow: 2, max: 0.5, color: WHITE, peak: 0.35, drag: 0 },
  /** Drifting through the air of each place. */
  pollen: { size: 0.13, max: 3, color: new Color('#fff6b8'), peak: 0.8, drag: 0 },
  ash: { size: 0.15, max: 3, color: new Color('#ff8a3c'), peak: 0.95, drag: 0 },
  soot: { size: 0.17, max: 3, color: new Color('#3a2a34'), peak: 0.6, drag: 0 },
  firefly: { size: 0.2, max: 2.4, color: new Color('#ffe58a'), peak: 1, drag: 0 },
  petalPink: { size: 0.19, max: 3, color: new Color('#ffb3cc'), peak: 0.95, drag: 0 },
  petalWhite: { size: 0.17, max: 3, color: WHITE, peak: 0.9, drag: 0 },
  leaf: { size: 0.18, max: 3, color: new Color('#a4cf5a'), peak: 0.9, drag: 0 },
  /** Round a power-up on the track. */
  glowGold: { size: 0.3, max: 0.7, color: GOLD },
  glowWhite: { size: 0.3, max: 0.7, color: WHITE },
  cloud: { size: 0.9, grow: 1.6, max: 0.9, color: WHITE, peak: 0.5, drag: 0.5 },
  manna: { size: 0.25, max: 0.6, color: GOLD },
} satisfies Record<string, Puff>

const TIMBREL = [PUFF.timbrelRed, PUFF.timbrelBlue, PUFF.timbrelGold]

/** What drifts through the air: which puffs, how high, which way. */
const DRIFT: Record<Biome, { puffs: readonly Puff[]; low: number; high: number; vx: number; vy: number }> = {
  egypt: { puffs: [PUFF.sand], low: 0.2, high: 2.5, vx: 1.5, vy: 0 },
  nile: { puffs: [PUFF.pollen, PUFF.pollen, PUFF.leaf], low: 0.6, high: 4, vx: 0.6, vy: 0.1 },
  sea: { puffs: [PUFF.bubble], low: 0, high: 3, vx: 0, vy: 1.6 },
  elim: { puffs: [PUFF.pollen, PUFF.leaf], low: 0.6, high: 4.5, vx: 0.7, vy: 0.1 },
  sinai: { puffs: [PUFF.ash, PUFF.ash, PUFF.soot], low: 0.2, high: 5, vx: 1.4, vy: 1 },
  night: { puffs: [PUFF.firefly], low: 0.4, high: 3, vx: 0.3, vy: 0.3 },
  wilderness: { puffs: [PUFF.sand], low: 0.2, high: 3, vx: 2.2, vy: 0 },
  jordan: { puffs: [PUFF.pollen, PUFF.leaf], low: 0.6, high: 4, vx: 0.6, vy: 0 },
  jericho: { puffs: [PUFF.sand, PUFF.pollen], low: 0.3, high: 3, vx: 1.2, vy: 0 },
  canaan: { puffs: [PUFF.petalPink, PUFF.petalWhite, PUFF.pollen], low: 1, high: 5, vx: 0.9, vy: -0.4 },
}
