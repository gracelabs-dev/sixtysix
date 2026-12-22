import { AdditiveBlending, BackSide, BufferAttribute, BufferGeometry, Color, DoubleSide, Group, Mesh, MeshBasicMaterial, PlaneGeometry, ShaderMaterial, SphereGeometry, type Material } from 'three'
import { rng } from '../../world/city3d/space'
import type { Biome } from '../sim'
import type { Mood } from './moods'

/** The sky dome: the mood's colours, its sun or moon, drifting clouds, stars, and lightning behind the clouds. */
export function skyMaterial(m: Mood, time: { value: number }, flash: { value: number }): ShaderMaterial {
  return new ShaderMaterial({
    side: BackSide,
    depthWrite: false,
    fog: false,
    // (The mood's own colours: the scene changes them in place.)
    uniforms: {
      uTop: { value: m.top },
      uMid: { value: m.mid },
      uHorizon: { value: m.horizon },
      uSun: { value: m.sun },
      uSunDir: { value: m.sunAt },
      uCloud: { value: m.cloud },
      uClouds: { value: 0 },
      uStars: { value: 0 },
      uTime: time,
      uFlash: flash,
    },
    vertexShader: /* glsl */ `
      varying vec3 vDir;
      void main() {
        vDir = position;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTop; uniform vec3 uMid; uniform vec3 uHorizon; uniform vec3 uSun; uniform vec3 uSunDir; uniform vec3 uCloud;
      uniform float uClouds; uniform float uStars; uniform float uTime; uniform float uFlash;
      varying vec3 vDir;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        vec3 d = normalize(vDir);
        float h = d.y;
        vec3 col = mix(uHorizon, uMid, smoothstep(-0.02, 0.2, h));
        col = mix(col, uTop, smoothstep(0.16, 0.62, h));
        float sun = max(dot(d, uSunDir), 0.0);
        // The disc, a bright ring round it, and a wide glow along the horizon.
        float disc = smoothstep(0.9982, 0.9988, sun);
        col += uSun * (pow(sun, 220.0) * 0.5 + pow(sun, 28.0) * 0.28 + pow(sun, 5.0) * 0.14);
        if (uStars > 0.01 && h > 0.0) {
          vec2 g = vec2(atan(d.x, -d.z) * 42.0, h * 52.0);
          vec2 c = floor(g);
          float r = hash(c);
          vec2 at = vec2(hash(c + 7.1), hash(c + 3.7)) * 0.7 + 0.15;
          float s = smoothstep(0.14, 0.0, length(fract(g) - at)) * step(0.62, r);
          col += vec3(0.85, 0.92, 1.0) * s * uStars * (0.55 + 0.45 * sin(uTime * (1.0 + r * 3.0) + r * 40.0)) * smoothstep(0.0, 0.15, h);
        }
        col = mix(col, uSun * 1.05, disc);
        if (h > 0.01 && uClouds > 0.01) {
          vec2 p = d.xz / (h + 0.22) * 1.7 + vec2(uTime * 0.012, uTime * 0.005);
          float n = noise(p) * 0.55 + noise(p * 2.3 + 4.0) * 0.3 + noise(p * 5.1 + 9.0) * 0.15;
          float edge = 0.74 - uClouds * 0.42;
          float c = smoothstep(edge, edge + 0.2, n) * smoothstep(0.01, 0.12, h);
          // Lit on the side towards the sun, a little darker underneath.
          vec3 lit = uCloud * (0.86 + 0.2 * smoothstep(edge + 0.05, edge + 0.3, n)) + uSun * pow(sun, 6.0) * 0.25;
          lit += vec3(0.75, 0.7, 1.0) * uFlash * smoothstep(0.4, 0.75, noise(p * 0.8 + 2.0));
          col = mix(col, lit, c * 0.85);
        }
        gl_FragColor = vec4(col + uFlash * 0.06, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
}

// ── What stands on the horizon ───────────────────────────────────────────

/** The far scenery's feet: under the crest of the curved world (it is not bent itself). */
const FOOT = -72

/** Triangles with a colour per corner, for the far scenery (one mesh per place). */
class Far {
  pos: number[] = []
  col: number[] = []
  tri(a: number[], b: number[], c: number[], ca: Color, cb = ca, cc = ca) {
    this.pos.push(...a, ...b, ...c)
    this.col.push(ca.r, ca.g, ca.b, cb.r, cb.g, cb.b, cc.r, cc.g, cc.b)
  }
  /** A pyramid with a lit and a shaded face to the runner. */
  pyramid(x: number, z: number, h: number, lit: string, shade: string, turn = 0.35) {
    const w = h * 0.82
    const top = [x, FOOT + h, z]
    const at = (a: number) => [x + Math.sin(a) * w, FOOT, z + Math.cos(a) * w]
    const L = new Color(lit)
    const S = new Color(shade)
    const hazy = (c: Color) => c.clone().lerp(new Color('#f3d6ae'), 0.45)
    const [l, m, r] = [at(turn - Math.PI / 2), at(turn), at(turn + Math.PI / 2)]
    this.tri(l, m, top, hazy(S), hazy(S), S)
    this.tri(m, r, top, hazy(L), hazy(L), L)
  }
  /** A range of hills or peaks: `jag` 0 round … 1 sharp, `mesa` flattens the tops; paler towards its foot. */
  ridge(seed: number, z: number, height: number, color: string, haze: string, jag: number, mesa = 0) {
    const r = rng(seed)
    const C = new Color(color)
    const H = new Color(haze)
    // Wide enough for a landscape screen in a sprint, when the view is at its widest.
    const n = 190
    const half = 1310
    const ph = [r() * 9, r() * 9, r() * 9]
    const y = (i: number) => {
      const u = (i / n) * 2.11 - 0.555
      let k = 0.5 + 0.28 * Math.sin(u * 14 + ph[0]) + 0.16 * Math.sin(u * 31 + ph[1])
      k += jag * (0.22 * (1 - 2 * Math.abs(((u * 13 + ph[2] + 20) % 1) - 0.5)) + 0.12 * (r() - 0.5))
      if (mesa) k = k > 0.55 ? 0.92 : k > 0.34 ? 0.5 : 0.24
      return FOOT + height * Math.max(0.12, k)
    }
    let px = -half
    let py = y(0)
    for (let i = 1; i <= n; i++) {
      const x = -half + (i / n) * 2 * half
      const ny = y(i)
      // Facets catch the light in turn.
      const k = 1 + (r() - 0.5) * 0.14 + (ny > py ? 0.05 : -0.05)
      const top = C.clone().multiplyScalar(k)
      this.tri([px, FOOT - 260, z], [x, FOOT - 260, z], [x, ny, z], H, H, top)
      this.tri([px, FOOT - 260, z], [x, ny, z], [px, py, z], H, top, top)
      px = x
      py = ny
    }
  }
  /** A great mountain with facets, `peak` its colour at the top. */
  mountain(seed: number, x: number, z: number, h: number, w: number, color: string, peak: string) {
    const r = rng(seed)
    const C = new Color(color)
    const T = new Color(peak)
    const rows = 6
    const cols = 12
    const p: number[][][] = []
    for (let j = 0; j <= rows; j++) {
      const t = j / rows
      const row: number[][] = []
      for (let i = 0; i <= cols; i++) {
        const u = (i / cols) * 2 - 1
        const width = w * (1 - t) ** 1.15 + w * 0.05
        row.push([x + u * width + (r() - 0.5) * w * 0.07, FOOT + h * t * (1 - 0.12 * u * u) + (r() - 0.5) * h * 0.07, z + (1 - u * u) * 26 + (r() - 0.5) * 14])
      }
      p.push(row)
    }
    for (let j = 0; j < rows; j++)
      for (let i = 0; i < cols; i++) {
        const side = 0.78 + 0.4 * (i / cols) + (r() - 0.5) * 0.22
        const a = C.clone().lerp(T, j / rows).multiplyScalar(side)
        const b = C.clone().lerp(T, (j + 1) / rows).multiplyScalar(side * (0.9 + r() * 0.2))
        this.tri(p[j][i], p[j][i + 1], p[j + 1][i + 1], a, a, b)
        this.tri(p[j][i], p[j + 1][i + 1], p[j + 1][i], a, b, b)
      }
  }
  /** A walled town on a hill. */
  town(seed: number, x: number, z: number, s: number, base: number, wall: string, roof: string) {
    const r = rng(seed)
    const box = (bx: number, by: number, w: number, h: number, c: Color, zz: number) => {
      const d = c.clone().multiplyScalar(0.8)
      const a = [bx - w / 2, by, zz]
      const e = [bx + w / 2, by, zz]
      const f = [bx + w / 2, by + h, zz]
      const g = [bx - w / 2, by + h, zz]
      this.tri(a, e, f, d, c, c)
      this.tri(a, f, g, d, c, d)
    }
    const W = new Color(wall)
    const R = new Color(roof)
    for (let i = 0; i < 14; i++) box(x + (i - 6.5) * s * 1.1 + r() * s, FOOT + base + r() * s, s * (0.9 + r() * 0.7), s * (1.6 + r() * 1.6), i % 3 ? W : R, z - 1)
    box(x, FOOT + base - s, s * 17, s * 2.4, W.clone().multiplyScalar(0.92), z)
    for (let i = 0; i < 5; i++) box(x + (i - 2) * s * 4, FOOT + base - s, s * 1.3, s * 3.6, W, z + 1)
  }
  mesh(mat: Material): Mesh {
    const g = new BufferGeometry()
    g.setAttribute('position', new BufferAttribute(new Float32Array(this.pos), 3))
    g.setAttribute('color', new BufferAttribute(new Float32Array(this.col), 3))
    const m = new Mesh(g, mat)
    m.frustumCulled = false
    return m
  }
}

/** The pillar of fire that went before them by night (Exodus 13:21), standing on the horizon. */
function fireMaterial(time: { value: number }): ShaderMaterial {
  return new ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: AdditiveBlending,
    side: DoubleSide,
    fog: false,
    uniforms: { uTime: time },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }
    `,
    fragmentShader: /* glsl */ `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
      float noise(vec2 p) {
        vec2 i = floor(p), f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
      }
      void main() {
        float y = vUv.y;
        float n = noise(vec2(vUv.x * 9.0, y * 7.0 - uTime * 1.5)) * 0.6 + noise(vec2(vUv.x * 21.0, y * 15.0 - uTime * 2.6)) * 0.4;
        float x = abs(vUv.x - 0.5 + (n - 0.5) * 0.12 + sin(y * 6.0 - uTime) * 0.012) * 2.0;
        float body = smoothstep(0.34 - y * 0.08, 0.02, x + (0.5 - n) * 0.22);
        float glow = pow(max(1.0 - x, 0.0), 2.6) * 0.42;
        float fade = smoothstep(1.0, 0.62, y) * smoothstep(0.0, 0.08, y);
        vec3 col = mix(vec3(1.0, 0.26, 0.03), vec3(1.0, 0.7, 0.24), body * (0.35 + n * 0.75));
        gl_FragColor = vec4(col * (body * 0.95 + glow) * fade, 1.0);
        #include <colorspace_fragment>
      }
    `,
  })
}

export interface Horizon {
  /** One group per place (some places share one); each rises into view and sinks away as the places change. */
  groups: { group: Group; up: number; for: readonly Biome[] }[]
  materials: Material[]
  tint: Color
  /** The haze their feet stand in: the fog's colour. */
  haze: Color
}

export function horizon(time: { value: number }): Horizon {
  const mat = new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide })
  const haze = { value: new Color('#f7d3a0') }
  mat.onBeforeCompile = (s) => {
    s.uniforms.uHaze = haze
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying float vUp;').replace('#include <begin_vertex>', '#include <begin_vertex>\n  vUp = position.y;')
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', '#include <common>\nvarying float vUp;\nuniform vec3 uHaze;')
      .replace('#include <opaque_fragment>', `outgoingLight = mix( uHaze, outgoingLight, smoothstep( ${FOOT.toFixed(1)}, ${(FOOT + 85).toFixed(1)}, vUp ) );\n#include <opaque_fragment>`)
  }
  mat.customProgramCacheKey = () => 'far'
  const fire = fireMaterial(time)
  const groups: Horizon['groups'] = []
  const add = (places: readonly Biome[], build: (f: Far, g: Group) => void) => {
    const far = new Far()
    const group = new Group()
    build(far, group)
    group.add(far.mesh(mat))
    groups.push({ group, up: 0, for: places })
  }
  add(['egypt', 'nile'], (f) => {
    f.ridge(11, -790, 92, '#e2b27e', '#f7dcae', 0.1)
    f.pyramid(-265, -700, 178, '#f0c487', '#b98a62')
    f.pyramid(-110, -660, 118, '#f3cb90', '#bf9068', 0.42)
    f.pyramid(215, -720, 150, '#eec084', '#b58760', 0.25)
    f.ridge(12, -600, 84, '#d9a873', '#f3d3a0', 0.05)
  })
  add(['elim', 'wilderness'], (f) => {
    f.ridge(21, -800, 150, '#c78a78', '#f0c4a4', 0.35, 1)
    f.ridge(22, -720, 118, '#b8705a', '#eab890', 0.3, 1)
    f.ridge(23, -640, 90, '#a55c44', '#e2a880', 0.6)
  })
  add(['sinai'], (f, g) => {
    f.ridge(31, -800, 140, '#6a4a5e', '#8a5a64', 1)
    f.mountain(32, 0, -720, 236, 250, '#5a3a48', '#7a3c34')
    f.ridge(33, -640, 96, '#4a3040', '#6a4452', 1)
    // "Its smoke went up like the smoke of a furnace": the fire on the top.
    const top = new Mesh(new PlaneGeometry(170, 190), fire)
    top.position.set(0, FOOT + 268, -700)
    g.add(top)
  })
  add(['night'], (f, g) => {
    f.ridge(41, -800, 128, '#2a3872', '#33437e', 0.7)
    f.ridge(42, -700, 96, '#1c2858', '#2a3a74', 0.6, 1)
    const pillar = new Mesh(new PlaneGeometry(190, 470), fire)
    pillar.position.set(18, FOOT + 226, -620)
    g.add(pillar)
  })
  add(['jordan', 'jericho'], (f) => {
    f.ridge(51, -800, 140, '#a9a2b4', '#d9d0c0', 0.5)
    f.ridge(52, -720, 108, '#a8a07c', '#dcd2aa', 0.2)
    f.ridge(53, -640, 84, '#93945e', '#cfc894', 0.05)
  })
  add(['canaan'], (f) => {
    f.ridge(61, -800, 142, '#93a9c0', '#cfe0d4', 0.25)
    f.ridge(62, -730, 116, '#86a978', '#c6dcae', 0.05)
    f.town(63, 34, -700, 7.4, 80, '#f2e2bc', '#d9b684')
    f.ridge(64, -640, 92, '#6c9a4a', '#b4d08c', 0.02)
  })
  // The walls of water leave little of the horizon to see.
  groups.push({ group: new Group(), up: 0, for: ['sea'] })
  return { groups, materials: [mat, fire], tint: mat.color, haze: haze.value }
}

export const skyDome = () => new SphereGeometry(900, 32, 20)
