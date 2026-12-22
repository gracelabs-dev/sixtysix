import type { Decor, DecorId, BuildingId, GiftFigure, PlotState } from '@sixtysix/shared'

/** What the homestead takes, whoever draws it (PlotView): My Home with taps, the Visit screen read-only. */
export interface PlotSceneProps {
  levels: Record<BuildingId, number>
  /** Your own plot: builds, waiting production. Absent when visiting. */
  plot?: PlotState
  now?: number
  seen?: Record<BuildingId, number> | null
  /** A yard spot, a field or the threshing floor. */
  onSelect?: (spot: BuildingId) => void
  /** Your own plot: a carrier in the yard hands over a gift. */
  onGift?: (figure: GiftFigure) => Promise<string>
  className?: string
  /** A sheet lies over the yard: what was collected flies up once it closes. */
  covered?: boolean
  /** Your own plot: where today's lost sheep hides (an index into sheepPlaces.ts), and what finding it does. */
  sheep?: number
  onSheep?: () => void
  /** Days since the family last played or built (weeds at 20 / 40 days, like the city's lots). */
  idleDays?: number
  /** What the family put in the yard, and whether it is in bloom (watered today). */
  decor?: Decor[]
  bloom?: boolean
  /** A decoration being placed; taps on the ground move it. */
  placing?: Placing | null
  onGround?: (x: number, z: number) => void
  /** A tap on something the family put up. */
  onDecor?: (id: number) => void
  /** Things to tap (the round's baskets, a neighbour's thirsty plants) and those already tapped; nothing else reacts meanwhile. */
  targets?: { kind: 'basket' | 'plant'; places: [number, number][]; taken: number[] } | null
  onTarget?: (i: number) => void
}

/** Something on its way into the yard: new, or (with an id) being moved. */
export interface Placing {
  id?: number
  kind: DecorId
  x: number
  z: number
  turn: number
  ok: boolean
}
