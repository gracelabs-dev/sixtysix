import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { DAY_MS, DECOR, DECOR_MAX, decorBack, ROUND, type DecorId, type Materials, type PlotState } from '@sixtysix/shared'
import { usePlotStore } from '../../plot/plotStore'
import { useAccountStore } from '../../account/accountStore'
import { useGameStore } from '../../game/store'
import { playSfx } from '../../game/sfx'
import { fireConfetti, popIn } from '../../motion'
import { useLocale, useT } from '../../i18n'
import { verseRef } from '../../i18n/verseRef'
import type { Placing, PlotSceneProps } from '../../world/plotProps'
import { Sheet } from './parts'
import { Earned, RoundBar } from './YardPlay'
import { listMaterials } from './plotText'

/**
 * Play in the yard (shared/src/homeFun.ts): the day's harvest round and
 * decorating. `useYardPlay` holds what is going on, gives the scene its props
 * and draws the bar at the bottom; HomeScreen hides its buttons meanwhile.
 */

interface Round {
  places: [number, number][]
  taken: number[]
  /** By this device's clock. */
  endsAt: number
}
/** Where there is room in the yard: with the scene's own chunk, so three.js stays out of the main bundle. */
type Room = typeof import('../../world/city3d/decor')
type Result = { n: number; coins: number; goods: Materials }

const SMALL = 250
const seedOf = (name: string, now: number) => [...name].reduce((h, c) => (h * 31 + c.charCodeAt(0)) | 0, Math.floor(now / DAY_MS)) >>> 0

export function useYardPlay(plot: PlotState, now: number) {
  const { startRound, finishRound, buyDecor, moveDecor, sellDecor, busy } = usePlotStore()
  const username = useAccountStore((s) => s.account?.username ?? '')
  const coins = useGameStore((s) => s.player.coins)
  const [round, setRound] = useState<Round | null>(null)
  const [result, setResult] = useState<Result | null>(null)
  const [placing, setPlacing] = useState<Placing | null>(null)
  const [picked, setPicked] = useState<number | null>(null)
  const list = plot.decor ?? []
  const house = plot.levels.house
  const t = useT()
  const locale = useLocale((s) => s.locale)
  const [room, setRoom] = useState<Room | null>(null)
  useEffect(() => {
    void import('../../world/city3d/decor').then(setRoom, () => {})
  }, [])

  const begin = async () => {
    if (!room || !(await startRound())) return
    playSfx('go')
    setRound({ places: room.basketPlaces(seedOf(username, now), ROUND.baskets), taken: [], endsAt: Date.now() + ROUND.ms })
  }

  // The round ends when every basket is found or the time is up, once.
  const ending = useRef(false)
  const end = useCallback(
    async (n: number) => {
      if (ending.current) return
      ending.current = true
      const got = await finishRound(n)
      ending.current = false
      setRound(null)
      if (!got) return
      setResult({ n, coins: got.earned, goods: got.collected })
      if (n) {
        playSfx(n >= ROUND.baskets ? 'fanfare' : 'finish')
        fireConfetti({ y: 0.4, count: 40 + n * 12 })
      }
    },
    [finishRound],
  )
  const found = round?.taken.length ?? 0
  const all = !!round && found >= round.places.length
  const endsAt = round?.endsAt
  useEffect(() => {
    if (!endsAt) return
    // Found them all: a moment to see the last one go.
    const id = window.setTimeout(() => void end(found), all ? 600 : Math.max(0, endsAt - Date.now()))
    return () => window.clearTimeout(id)
  }, [endsAt, all, found, end])

  const put = (p: Omit<Placing, 'ok'>): Placing => ({ ...p, ok: !!room?.freeFor(p.kind, p.x, p.z, house, list, p.id) })
  const choose = (kind: DecorId, x = 0, z = -6) => {
    if (!room) return
    const [px, pz] = room.nearestFree(kind, x, z, house, list)
    setPlacing(put({ kind, x: px, z: pz, turn: 0 }))
  }
  const place = async () => {
    if (!placing?.ok) return
    const { id, kind, x, z, turn } = placing
    if (id) {
      if (await moveDecor(id, x, z, turn)) setPlacing(null)
      return
    }
    if (!(await buyDecor(kind, x, z, turn))) return
    playSfx('runShekel')
    const next = usePlotStore.getState().plot?.decor ?? []
    // The small things are often wanted in a row, the big ones once.
    if (!room || DECOR[kind].price > SMALL || next.length >= DECOR_MAX || useGameStore.getState().player.coins < DECOR[kind].price) return setPlacing(null)
    // Ready for another one beside it.
    const [nx, nz] = room.nearestFree(kind, x, z, house, next)
    setPlacing({ kind, x: nx, z: nz, turn, ok: true })
  }

  const targets = useMemo(() => round && { kind: 'basket' as const, places: round.places, taken: round.taken }, [round])
  const scene: Partial<PlotSceneProps> = {
    decor: list,
    placing,
    targets,
    onGround: (x, z) => setPlacing((p) => p && put({ ...p, x: Math.round(x * 2) / 2, z: Math.round(z * 2) / 2 })),
    onDecor: setPicked,
    onTarget: (i) => {
      playSfx('runLight')
      setRound((r) => (r && !r.taken.includes(i) ? { ...r, taken: [...r.taken, i] } : r))
    },
  }

  const chosen = list.find((d) => d.id === picked)
  const bar = (
    <AnimatePresence mode="wait">
      {round && <RoundBar key="round" found={found} total={round.places.length} endsAt={round.endsAt} />}
      {placing && (
        <motion.div key="place" className="yp-bar" {...popIn}>
          <span className="yp-what">
            <b>
              {DECOR[placing.kind].icon} {t(`home.fun.decor.${placing.kind}`)}
            </b>
            <small className={placing.ok ? '' : 'no'}>{t(placing.ok ? 'home.fun.tapPlace' : 'home.fun.noRoom')}</small>
          </span>
          <span className="yp-btns">
            <button className="hp-btn" onClick={() => setPlacing(null)}>
              {t('home.fun.stop')}
            </button>
            <button className="hp-btn" onClick={() => setPlacing((p) => p && { ...p, turn: (p.turn + 1) % 8 })}>
              ↻ {t('home.fun.turn')}
            </button>
            <button className="hp-btn gold" disabled={busy || !placing.ok} onClick={() => void place()}>
              {placing.id ? t('home.fun.put') : t('home.fun.buy', { n: DECOR[placing.kind].price })}
            </button>
          </span>
        </motion.div>
      )}
      {chosen && !placing && !round && (
        <motion.div key="picked" className="yp-bar" {...popIn}>
          <span className="yp-what">
            <b>
              {DECOR[chosen.kind].icon} {t(`home.fun.decor.${chosen.kind}`)}
            </b>
            <small>{verseRef(DECOR[chosen.kind].verse, locale)}</small>
          </span>
          <span className="yp-btns">
            <button className="hp-btn" onClick={() => setPicked(null)}>
              {t('home.close')}
            </button>
            <button
              className="hp-btn"
              disabled={busy}
              onClick={async () => {
                if (await sellDecor(chosen.id)) setPicked(null)
              }}
            >
              {t('home.fun.sell', { n: decorBack(chosen.kind) })}
            </button>
            <button
              className="hp-btn gold"
              onClick={() => {
                setPlacing(put(chosen))
                setPicked(null)
              }}
            >
              {t('home.fun.move')}
            </button>
          </span>
        </motion.div>
      )}
    </AnimatePresence>
  )

  const card = result && (
    <Sheet key="round-result" closeTitle={t('home.close')} onClose={() => setResult(null)}>
      <div className="hp-sheet-body yp-result">
        <h3>{t(result.n >= ROUND.baskets ? 'home.fun.roundAll' : 'home.fun.roundOver')}</h3>
        <p className="hp-what">{t('home.fun.roundFound', { n: result.n, total: ROUND.baskets })}</p>
        <Earned n={result.coins} />
        {listMaterials(result.goods) && <p className="hp-what">{t('home.fun.roundGoods', { list: listMaterials(result.goods) })}</p>}
        <p className="yp-verse">{t('home.fun.roundVerse')}</p>
        <button className="hp-btn gold big" onClick={() => setResult(null)}>
          {t('home.scroll.done')}
        </button>
      </div>
    </Sheet>
  )
  return { scene, bar, card, begin, choose, active: !!round || !!placing || !!chosen, coins }
}
