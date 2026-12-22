/**
 * Play in the yard of My Home: the day's harvest round (baskets against the
 * clock), decorating, and watering a neighbour's garden. The rules the server
 * (server/src/plot.ts, the authority) and the app share.
 */
import { DAY_MS } from './city'
import type { DayCount } from './homeLife'
import type { Materials, PlotState } from './plot'

const day = (now: number) => Math.floor(now / DAY_MS)

// ── the harvest round (Ps 126:6) ──────────────────────────────────────

/** Once a UTC day: `baskets` stand about the yard for `ms`; coins for each one, more for all of them. */
export const ROUND = { baskets: 10, ms: 60_000, graceMs: 15_000, coins: 4, all: 20, house: 2, perBasketMs: 250 }

export interface HarvestRound {
  day: number
  /** Running since (absent: today's round is over). */
  startedAt?: number
}
export type RoundError = 'house' | 'done'
export function roundError(s: Pick<PlotState, 'levels' | 'round'>, now: number): RoundError | null {
  if (s.levels.house < ROUND.house) return 'house'
  if (s.round?.day === day(now)) return 'done'
  return null
}
export const startRound = (s: PlotState, now: number): void => {
  s.round = { day: day(now), startedAt: now }
}
export const roundPay = (n: number) => n * ROUND.coins + (n >= ROUND.baskets ? ROUND.all : 0)
/** The round is over: coins for `n` baskets, or null when none is running or the count can't be true. */
export function finishRound(s: PlotState, n: number, now: number): number | null {
  const at = s.round?.startedAt
  if (!at) return null
  const took = now - at
  s.round = { day: s.round!.day }
  if (took > ROUND.ms + ROUND.graceMs || n < 0 || n > ROUND.baskets || took < n * ROUND.perBasketMs) return null
  return roundPay(n)
}

// ── decorating the yard ───────────────────────────────────────────────

export const DECOR_IDS = ['pots', 'flowers', 'border', 'bench', 'jars', 'lamp', 'palm', 'olive', 'arch', 'stones', 'dovecote', 'shade', 'fountain', 'sundial'] as const
export type DecorId = (typeof DECOR_IDS)[number]
export const isDecor = (v: unknown): v is DecorId => (DECOR_IDS as readonly unknown[]).includes(v)
/** Price in coins, the house level it comes with, the room it takes (radius in yard units, as app plotSpace.ts), a verse. */
export const DECOR: Record<DecorId, { icon: string; price: number; house: number; r: number; verse: string }> = {
  pots: { icon: '🪴', price: 40, house: 1, r: 1.1, verse: 'Isa 61:11' },
  flowers: { icon: '🌷', price: 50, house: 1, r: 1.2, verse: 'Matt 6:28' },
  border: { icon: '🌼', price: 80, house: 2, r: 1.6, verse: 'Song 2:12' },
  jars: { icon: '🏺', price: 80, house: 2, r: 1.2, verse: 'John 2:6' },
  bench: { icon: '🌳', price: 100, house: 2, r: 2, verse: 'Mic 4:4' },
  lamp: { icon: '🪔', price: 150, house: 3, r: 0.8, verse: 'Matt 5:15' },
  palm: { icon: '🌴', price: 200, house: 3, r: 1.2, verse: 'Ps 92:12' },
  olive: { icon: '🫒', price: 220, house: 3, r: 1.7, verse: 'Ps 52:8' },
  arch: { icon: '🌿', price: 300, house: 4, r: 1.9, verse: 'John 15:5' },
  stones: { icon: '🪨', price: 350, house: 4, r: 1.7, verse: 'Josh 4:20' },
  dovecote: { icon: '🕊️', price: 450, house: 5, r: 1.6, verse: 'Isa 60:8' },
  shade: { icon: '🍇', price: 600, house: 5, r: 2.4, verse: 'Isa 4:6' },
  sundial: { icon: '🌞', price: 800, house: 6, r: 1.5, verse: '2 Kgs 20:11' },
  fountain: { icon: '⛲', price: 1200, house: 7, r: 2.2, verse: 'Joel 3:18' },
}
export const DECOR_MAX = 40
/** Half the yard's diagonal (R in app plotSpace.ts). */
export const YARD_HALF = 45
/** Selling gives back this share. */
export const DECOR_BACK = 0.5
export const decorBack = (k: DecorId) => Math.floor(DECOR[k].price * DECOR_BACK)

/** One decoration: where it stands (yard units) and its turn in eighths. */
export interface Decor {
  id: number
  kind: DecorId
  x: number
  z: number
  turn: number
}
/** A place cleaned up: tenths of a unit, whole eighths; null when it isn't in the yard. */
export function decorSpot(kind: DecorId, x: unknown, z: unknown, turn: unknown): Pick<Decor, 'x' | 'z' | 'turn'> | null {
  if (typeof x !== 'number' || typeof z !== 'number' || !Number.isFinite(x) || !Number.isFinite(z)) return null
  if (Math.abs(x) + Math.abs(z) > YARD_HALF - 1.5 - DECOR[kind].r) return null
  return { x: Math.round(x * 10) / 10, z: Math.round(z * 10) / 10, turn: typeof turn === 'number' && Number.isFinite(turn) ? ((Math.round(turn) % 8) + 8) % 8 : 0 }
}
/** Would it stand in another decoration? (Buildings and paths are the app's to check: they only spoil your own view.) */
export const decorClash = (list: Decor[], kind: DecorId, x: number, z: number, except?: number): boolean =>
  list.some((d) => d.id !== except && Math.hypot(d.x - x, d.z - z) < (DECOR[d.kind].r + DECOR[kind].r) * 0.9)

// ── watering a neighbour's garden (Prov 11:25) ────────────────────────

/** A visitor waters each garden once a day, this many gardens in all; a garden is watered this often a day. */
export const WATERING = { plants: 5, perVisitorDay: 3, perOwnerDay: 5, visitor: { oil: 2 } as Materials, owner: { oil: 2 } as Materials }
export interface Watering {
  day: number
  who: number[]
}
const wateredToday = (w: Watering | undefined, now: number) => (w && w.day === day(now) ? w.who : [])
export type WaterError = 'again' | 'visitorDone' | 'ownerFull'
export function waterError(visitor: Pick<PlotState, 'water'>, owner: Pick<PlotState, 'watered'>, ownerId: number, now: number): WaterError | null {
  const mine = wateredToday(visitor.water, now)
  if (mine.includes(ownerId)) return 'again'
  if (mine.length >= WATERING.perVisitorDay) return 'visitorDone'
  if (owner.watered && owner.watered.day === day(now) && owner.watered.n >= WATERING.perOwnerDay) return 'ownerFull'
  return null
}
/** Both families get their share (the caller checked `waterError`). */
export function waterGarden(visitor: PlotState, owner: PlotState, ownerId: number, name: string, now: number): void {
  const d = day(now)
  visitor.water = { day: d, who: [...wateredToday(visitor.water, now), ownerId] }
  owner.watered = { day: d, n: (owner.watered?.day === d ? owner.watered.n : 0) + 1 }
  owner.waterers = [{ name, at: now }, ...(owner.waterers ?? []).filter((h) => h.name !== name)].slice(0, 5)
  for (const [who, gift] of [[visitor, WATERING.visitor], [owner, WATERING.owner]] as const) for (const [m, n] of Object.entries(gift)) who.inventory[m as keyof Materials] += n ?? 0
}
/** A garden watered today is in bloom. */
export const inBloom = (s: { watered?: DayCount }, now: number): boolean => s.watered?.day === day(now) && s.watered.n > 0
