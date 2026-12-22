import { CanvasTexture, RepeatWrapping, SRGBColorSpace, type Texture } from 'three'
import { rng } from '../../world/city3d/space'

/**
 * The run's ground and signs, painted on canvases at load (no image files).
 * Ground textures cover one track tile (`TILE` long) so they scroll with the
 * tiles; they carry their own colour (the ground meshes have white vertices).
 */

function canvas(w: number, h: number): [HTMLCanvasElement, CanvasRenderingContext2D] {
  const c = document.createElement('canvas')
  c.width = w
  c.height = h
  return [c, c.getContext('2d')!]
}

function tex(c: HTMLCanvasElement, repeat = true): Texture {
  const t = new CanvasTexture(c)
  t.colorSpace = SRGBColorSpace
  if (repeat) t.wrapS = t.wrapT = RepeatWrapping
  t.anisotropy = 8
  return t
}

function speckle(g: CanvasRenderingContext2D, w: number, h: number, n: number, r: () => number, dark: string, light: string, size: number) {
  for (let i = 0; i < n; i++) {
    g.fillStyle = r() < 0.6 ? dark : light
    g.globalAlpha = 0.08 + r() * 0.18
    const s = size * (0.3 + r())
    g.beginPath()
    g.ellipse(r() * w, r() * h, s, s * (0.4 + r() * 0.6), r() * Math.PI, 0, Math.PI * 2)
    g.fill()
  }
  g.globalAlpha = 1
}

/** The paved road through Egypt: sandstone slabs in courses, worn paler down the lanes. */
export function roadTexture(): Texture {
  const W = 512
  const H = 1024
  const [c, g] = canvas(W, H)
  const r = rng(11)
  g.fillStyle = '#d9b47c'
  g.fillRect(0, 0, W, H)
  const rows = 8
  const rh = H / rows
  for (let row = 0; row < rows; row++) {
    let x = row % 2 ? -60 : 0
    while (x < W) {
      const w = 90 + r() * 80
      const k = 0.92 + r() * 0.14
      g.fillStyle = `rgb(${226 * k | 0},${192 * k | 0},${138 * k | 0})`
      g.fillRect(x + 3, row * rh + 3, w - 6, rh - 6)
      // A highlight along each slab's top edge.
      g.fillStyle = 'rgba(255,240,210,0.35)'
      g.fillRect(x + 3, row * rh + 3, w - 6, 5)
      x += w
    }
  }
  speckle(g, W, H, 900, r, '#7a5532', '#fff3d6', 9)
  // Worn lanes: three soft pale strips.
  for (const lx of [W / 6, W / 2, (5 * W) / 6]) {
    const grad = g.createLinearGradient(lx - 70, 0, lx + 70, 0)
    grad.addColorStop(0, 'rgba(255,240,205,0)')
    grad.addColorStop(0.5, 'rgba(255,240,205,0.22)')
    grad.addColorStop(1, 'rgba(255,240,205,0)')
    g.fillStyle = grad
    g.fillRect(lx - 70, 0, 140, H)
  }
  return tex(c)
}

/** Sand with wind ripples. */
export function sandTexture(sea = false): Texture {
  const W = 512
  const H = 512
  const [c, g] = canvas(W, H)
  const r = rng(sea ? 23 : 17)
  g.fillStyle = sea ? '#b59a72' : '#eacb92'
  g.fillRect(0, 0, W, H)
  speckle(g, W, H, 500, r, sea ? '#5e4a34' : '#b98a55', sea ? '#e4d2b0' : '#fff1cf', 16)
  // Ripples: wavy lines across.
  g.lineWidth = 3
  for (let y = 0; y < H; y += 18 + r() * 10) {
    g.strokeStyle = sea ? 'rgba(70,55,40,0.22)' : 'rgba(170,120,70,0.22)'
    g.beginPath()
    const ph = r() * 6
    for (let x = 0; x <= W; x += 8) g.lineTo(x, y + Math.sin(x / 40 + ph) * 5)
    g.stroke()
    g.strokeStyle = sea ? 'rgba(235,220,195,0.25)' : 'rgba(255,245,220,0.3)'
    g.beginPath()
    for (let x = 0; x <= W; x += 8) g.lineTo(x, y + 3 + Math.sin(x / 40 + ph) * 5)
    g.stroke()
  }
  if (sea) {
    // Wet patches.
    for (let i = 0; i < 14; i++) {
      g.fillStyle = 'rgba(60,90,100,0.18)'
      g.beginPath()
      g.ellipse(r() * W, r() * H, 20 + r() * 50, 10 + r() * 25, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
  }
  return tex(c)
}

/** A soft round dot for particles (white, alpha falls off). */
export function dotTexture(): Texture {
  const [c, g] = canvas(64, 64)
  const grad = g.createRadialGradient(32, 32, 0, 32, 32, 32)
  grad.addColorStop(0, 'rgba(255,255,255,1)')
  grad.addColorStop(0.5, 'rgba(255,255,255,0.55)')
  grad.addColorStop(1, 'rgba(255,255,255,0)')
  g.fillStyle = grad
  g.fillRect(0, 0, 64, 64)
  return tex(c, false)
}

/** An answer sign: dark lettering on a painted papyrus panel, the text shrunk to fit. */
export function signTexture(text: string): Texture {
  const W = 512
  const H = 290
  const [c, g] = canvas(W, H)
  g.fillStyle = '#5c3a1e'
  g.fillRect(0, 0, W, H)
  g.fillStyle = '#f3e2b8'
  g.fillRect(10, 10, W - 20, H - 20)
  g.strokeStyle = '#c9902e'
  g.lineWidth = 6
  g.strokeRect(22, 22, W - 44, H - 44)
  g.fillStyle = '#3a210e'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  const words = text.split(' ')
  let size = 110
  let lines: string[] = [text]
  for (; size > 34; size -= 4) {
    g.font = `700 ${size}px Georgia, 'Times New Roman', serif`
    lines = []
    let line = ''
    for (const w of words) {
      const next = line ? `${line} ${w}` : w
      if (g.measureText(next).width > W - 70 && line) {
        lines.push(line)
        line = w
      } else line = next
    }
    lines.push(line)
    if (lines.length * size * 1.1 <= H - 70 && lines.every((l) => g.measureText(l).width <= W - 70)) break
  }
  lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.1))
  const t = tex(c, false)
  t.anisotropy = 4
  return t
}

/** A path's sides fade raggedly into the ground beside it (the picture's alpha; its left and right edges). */
function ragged(g: CanvasRenderingContext2D, W: number, H: number, r: () => number) {
  g.globalCompositeOperation = 'destination-out'
  for (const side of [0, 1]) {
    const x = side ? W : 0
    const dir = side ? -1 : 1
    const grad = g.createLinearGradient(x, 0, x + dir * 34, 0)
    grad.addColorStop(0, 'rgba(0,0,0,1)')
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.fillStyle = grad
    g.fillRect(side ? W - 34 : 0, 0, 34, H)
    // Bites out of the edge; the ones at the top and bottom come round again so tiles join.
    for (let i = 0; i < 34; i++) {
      const y = r() * H
      const rx = 10 + r() * 26
      const ry = 10 + r() * 24
      for (const yy of [y - H, y, y + H]) {
        const b = g.createRadialGradient(0, 0, 0, 0, 0, 1)
        b.addColorStop(0, 'rgba(0,0,0,0.95)')
        b.addColorStop(0.6, 'rgba(0,0,0,0.7)')
        b.addColorStop(1, 'rgba(0,0,0,0)')
        g.save()
        g.translate(x, yy)
        g.scale(rx, ry)
        g.fillStyle = b
        g.fillRect(-1, -1, 2, 2)
        g.restore()
      }
    }
  }
  g.globalCompositeOperation = 'source-over'
}

export interface PathPaint {
  base: string
  dark: string
  light: string
  /** Pebbles lying in it, and flat stepping stones set in it. */
  pebbles?: [color: string, n: number]
  slabs?: string
  /** Close-set small paving, worn and sunk in places. */
  cobbles?: readonly string[]
  /** Grass grown in between the trodden lanes. */
  verge?: readonly string[]
  /** Footprints of a people on the move. */
  prints?: boolean
  puddles?: string
  /** Glowing cracks (Sinai). */
  cracks?: string
  /** Fallen petals or leaves. */
  petals?: readonly string[]
}

/** A trodden path in a place's own earth: soft patches, wheel ruts, stones with a lit side, ragged edges. */
export function pathTexture(seed: number, p: PathPaint): Texture {
  const W = 512
  const H = 1024
  const [c, g] = canvas(W, H)
  const r = rng(seed)
  g.fillStyle = p.base
  g.fillRect(0, 0, W, H)
  // Broad soft patches first, so it doesn't read as one flat colour.
  for (let i = 0; i < 60; i++) {
    const x = r() * W
    const y = r() * H
    const s = 40 + r() * 90
    const tone = r() < 0.5 ? p.dark : p.light
    for (const yy of [y - H, y, y + H]) {
      const grad = g.createRadialGradient(x, yy, 0, x, yy, s)
      grad.addColorStop(0, tone)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.globalAlpha = 0.16
      g.fillStyle = grad
      g.fillRect(x - s, yy - s, s * 2, s * 2)
    }
  }
  g.globalAlpha = 1
  // Three lanes trodden paler.
  for (const lx of [W * 0.22, W / 2, W * 0.78]) {
    const grad = g.createLinearGradient(lx - 62, 0, lx + 62, 0)
    grad.addColorStop(0, 'rgba(0,0,0,0)')
    grad.addColorStop(0.5, p.light)
    grad.addColorStop(1, 'rgba(0,0,0,0)')
    g.globalAlpha = 0.34
    g.fillStyle = grad
    g.fillRect(lx - 62, 0, 124, H)
  }
  g.globalAlpha = 1
  if (p.slabs) {
    for (let y = 18; y < H - 30; y += 58) {
      for (let x = 46 + r() * 30; x < W - 80; x += 78 + r() * 40) {
        if (r() < 0.42) continue
        const w = 46 + r() * 30
        const h = 30 + r() * 16
        g.fillStyle = 'rgba(0,0,0,0.2)'
        blob(g, x + 3, y + 5, w, h, r)
        g.fillStyle = p.slabs
        blob(g, x, y, w, h, r)
        g.fillStyle = 'rgba(255,255,255,0.16)'
        blob(g, x, y - 4, w * 0.8, h * 0.5, r)
      }
    }
  }
  if (p.cobbles)
    for (let row = 0; row < 32; row++)
      for (let x = (row % 2) * 17 - 10 + r() * 6; x < W; x += 36 + r() * 8) {
        // Mostly in the middle; towards the sides the sand has them.
        if (r() < 0.1 + Math.abs(x / W - 0.5) * 0.9) continue
        const y = row * 32 + 16
        g.fillStyle = 'rgba(60,34,14,0.28)'
        blob(g, x + 2, y + 3, 34, 27, r)
        g.fillStyle = p.cobbles[Math.floor(r() * p.cobbles.length)]
        blob(g, x, y, 32, 25, r)
        g.fillStyle = 'rgba(255,255,255,0.15)'
        blob(g, x - 2, y - 4, 22, 11, r)
      }
  if (p.verge)
    for (const lx of [W * 0.36, W * 0.64, 40, W - 40])
      for (let i = 0; i < 420; i++) {
        const x = lx + (r() + r() - 1) * 34
        const y = r() * H
        const h = 7 + r() * 13
        g.globalAlpha = 0.75
        g.strokeStyle = p.verge[Math.floor(r() * p.verge.length)]
        g.lineWidth = 2.6
        for (const yy of [y, y + H]) {
          g.beginPath()
          g.moveTo(x, yy)
          g.lineTo(x + (r() - 0.5) * 9, yy - h)
          g.stroke()
        }
      }
  g.globalAlpha = 1
  speckle(g, W, H, 700, r, p.dark, p.light, 5)
  if (p.prints) {
    g.fillStyle = p.dark
    for (let i = 0; i < 90; i++) {
      const x = r() * W
      const y = r() * H
      g.globalAlpha = 0.22
      g.beginPath()
      g.ellipse(x, y, 6, 12, 0, 0, Math.PI * 2)
      g.ellipse(x + 17, y + 25, 6, 12, 0, 0, Math.PI * 2)
      g.fill()
    }
    g.globalAlpha = 1
  }
  if (p.puddles)
    for (let i = 0; i < 6; i++) {
      const x = 60 + r() * (W - 120)
      const y = 50 + r() * (H - 100)
      const w = 40 + r() * 50
      g.fillStyle = p.puddles
      blob(g, x, y, w * 2, w, r)
      g.fillStyle = 'rgba(255,255,255,0.55)'
      g.beginPath()
      g.ellipse(x - w * 0.3, y - w * 0.16, w * 0.4, w * 0.07, 0, 0, Math.PI * 2)
      g.fill()
    }
  if (p.cracks) {
    for (let i = 0; i < 9; i++) {
      let x = r() * W
      let y = r() * H
      g.beginPath()
      g.moveTo(x, y)
      for (let k = 0; k < 7; k++) g.lineTo((x += (r() - 0.5) * 90), (y += 10 + r() * 34))
      g.strokeStyle = 'rgba(30,10,14,0.55)'
      g.lineWidth = 9
      g.stroke()
      g.strokeStyle = p.cracks
      g.lineWidth = 3
      g.stroke()
    }
  }
  if (p.pebbles) {
    const [color, n] = p.pebbles
    for (let i = 0; i < n; i++) {
      const x = r() * W
      const y = r() * H
      const s = 3 + r() * r() * 11
      g.fillStyle = 'rgba(0,0,0,0.22)'
      g.beginPath()
      g.ellipse(x + 2, y + 3, s, s * 0.72, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = color
      g.beginPath()
      g.ellipse(x, y, s, s * 0.72, 0, 0, Math.PI * 2)
      g.fill()
      g.fillStyle = 'rgba(255,255,255,0.28)'
      g.beginPath()
      g.ellipse(x - s * 0.2, y - s * 0.25, s * 0.55, s * 0.28, 0, 0, Math.PI * 2)
      g.fill()
    }
  }
  if (p.petals)
    for (let i = 0; i < 130; i++) {
      g.fillStyle = p.petals[Math.floor(r() * p.petals.length)]
      // More of them towards the sides.
      const x = r() < 0.7 ? (r() < 0.5 ? r() * 110 : W - r() * 110) : r() * W
      g.beginPath()
      g.ellipse(x, r() * H, 5, 3, r() * 3, 0, Math.PI * 2)
      g.fill()
    }
  ragged(g, W, H, r)
  return tex(c)
}

function blob(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: () => number) {
  // A rounded, uneven stone: curves through the middles between its corners.
  g.beginPath()
  const n = 8
  const pts = Array.from({ length: n }, (_, i) => {
    const a = (i / n) * Math.PI * 2
    const k = 0.94 + r() * 0.24
    return [x + Math.cos(a) * (w / 2) * k, y + Math.sin(a) * (h / 2) * k]
  })
  const mid = (i: number) => [(pts[i % n][0] + pts[(i + 1) % n][0]) / 2, (pts[i % n][1] + pts[(i + 1) % n][1]) / 2]
  g.moveTo(mid(0)[0], mid(0)[1])
  for (let i = 1; i <= n; i++) g.quadraticCurveTo(pts[i % n][0], pts[i % n][1], mid(i)[0], mid(i)[1])
  g.fill()
}

export interface LandPaint {
  base: string
  dark: string
  light: string
  /** Grass blades, in these colours. */
  grass?: readonly string[]
  flowers?: readonly string[]
  /** Wind ripples (sand). */
  ripples?: boolean
}

/** The ground beside the path, repeating both ways without a seam. */
export function landTexture(seed: number, p: LandPaint): Texture {
  const S = 512
  const [c, g] = canvas(S, S)
  const r = rng(seed)
  g.fillStyle = p.base
  g.fillRect(0, 0, S, S)
  const wrap = (x: number, y: number, s: number, draw: (x: number, y: number) => void) => {
    for (const xx of [x - S, x, x + S]) for (const yy of [y - S, y, y + S]) if (xx > -s && xx < S + s && yy > -s && yy < S + s) draw(xx, yy)
  }
  for (let i = 0; i < 46; i++) {
    const s = 40 + r() * 90
    const col = r() < 0.5 ? p.dark : p.light
    wrap(r() * S, r() * S, s, (x, y) => {
      const grad = g.createRadialGradient(x, y, 0, x, y, s)
      grad.addColorStop(0, col)
      grad.addColorStop(1, 'rgba(0,0,0,0)')
      g.globalAlpha = 0.2
      g.fillStyle = grad
      g.fillRect(x - s, y - s, s * 2, s * 2)
    })
  }
  g.globalAlpha = 1
  if (p.ripples)
    for (let y = 8; y < S; y += 21) {
      const ph = r() * 6
      for (const [dy, col] of [
        [0, p.dark],
        [3, p.light],
      ] as const) {
        g.strokeStyle = col
        g.globalAlpha = 0.3
        g.lineWidth = 3
        g.beginPath()
        for (let x = 0; x <= S; x += 8) g.lineTo(x, y + dy + Math.sin((x / S) * Math.PI * 8 + ph) * 5)
        g.stroke()
      }
      g.globalAlpha = 1
    }
  speckle(g, S, S, 420, r, p.dark, p.light, 5)
  if (p.grass)
    for (let i = 0; i < 1500; i++) {
      const col = p.grass[Math.floor(r() * p.grass.length)]
      const lean = (r() - 0.5) * 8
      const h = 8 + r() * 12
      g.globalAlpha = 0.6
      g.strokeStyle = col
      g.lineWidth = 2.4
      const x = r() * S
      const y = r() * S
      g.beginPath()
      g.moveTo(x, y)
      g.lineTo(x + lean, y - h)
      g.stroke()
    }
  g.globalAlpha = 1
  if (p.flowers)
    for (let i = 0; i < 90; i++) {
      g.fillStyle = p.flowers[Math.floor(r() * p.flowers.length)]
      const x = r() * S
      const y = r() * S
      for (let k = 0; k < 4; k++) {
        g.beginPath()
        g.arc(x + Math.cos(k * 1.57) * 3, y + Math.sin(k * 1.57) * 3, 2.4, 0, Math.PI * 2)
        g.fill()
      }
    }
  return tex(c)
}

/** The scroll with the verse's next words: parchment between two rolled ends. */
export function scrollTexture(words: string): Texture {
  const W = 512
  const H = 256
  const [c, g] = canvas(W, H)
  const roll = (x: number) => {
    const grad = g.createLinearGradient(x, 0, x + 46, 0)
    grad.addColorStop(0, '#8a5a2a')
    grad.addColorStop(0.45, '#f0cf8a')
    grad.addColorStop(1, '#7a4a20')
    g.fillStyle = grad
    g.fillRect(x, 6, 46, H - 12)
    g.fillStyle = '#c9902e'
    g.fillRect(x + 8, 0, 30, H)
  }
  const grad = g.createLinearGradient(0, 0, 0, H)
  grad.addColorStop(0, '#fff6d8')
  grad.addColorStop(1, '#f2dba2')
  g.fillStyle = grad
  g.fillRect(0, 0, W, H)
  // (Darker along its edges: the picture has no see-through parts.)
  g.fillStyle = 'rgba(138,90,42,0.55)'
  g.fillRect(0, 0, W, 9)
  g.fillRect(0, H - 9, W, 9)
  roll(0)
  roll(W - 46)
  g.fillStyle = '#5a2408'
  g.textAlign = 'center'
  g.textBaseline = 'middle'
  // One line if it can be large, else two.
  const room = W - 124
  const width = (t: string, s: number) => ((g.font = `700 ${s}px Georgia, 'Times New Roman', serif`), g.measureText(t).width)
  const parts = words.split(' ')
  let lines = [words]
  if (width(words, 62) > room && parts.length > 1) {
    let best = Infinity
    for (let i = 1; i < parts.length; i++) {
      const two = [parts.slice(0, i).join(' '), parts.slice(i).join(' ')]
      const w = Math.max(width(two[0], 60), width(two[1], 60))
      if (w < best) {
        best = w
        lines = two
      }
    }
  }
  let size = lines.length > 1 ? 78 : 96
  while (size > 26 && lines.some((l) => width(l, size) > room)) size -= 4
  g.font = `700 ${size}px Georgia, 'Times New Roman', serif`
  lines.forEach((l, i) => g.fillText(l, W / 2, H / 2 + (i - (lines.length - 1) / 2) * size * 1.08))
  const t = tex(c, false)
  t.anisotropy = 4
  return t
}
