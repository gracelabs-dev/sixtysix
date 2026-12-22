import { useEffect, useState } from 'react'
import { motion } from 'motion/react'
import { DECOR, DECOR_IDS, DECOR_MAX, ROUND, roundPay, type DecorId, type PlotState } from '@sixtysix/shared'
import { useGameStore } from '../../game/store'
import { playSfx } from '../../game/sfx'
import { PaintedCoin } from '../../art/PaintedPortrait'
import { AnimatedNumber, popIn, spring } from '../../motion'
import { tServer, useLocale, useT } from '../../i18n'
import { verseRef } from '../../i18n/verseRef'

/** The pieces of play in the yard (useYardPlay.tsx): the round's intro and clock, the decorations for sale, coins just earned. */

/** Coins just earned, counting up. */
export function Earned({ n }: { n: number }) {
  return (
    <motion.p className="yp-earned" initial={{ scale: 0.6, opacity: 0 }} animate={{ scale: 1, opacity: 1 }} transition={spring.bouncy}>
      <PaintedCoin size={34} /> <AnimatedNumber value={n} from={0} prefix="+" />
    </motion.p>
  )
}

/** The running round: baskets found and the time left. */
export function RoundBar({ found, total, endsAt }: { found: number; total: number; endsAt: number }) {
  const t = useT()
  const [left, setLeft] = useState(() => Math.ceil((endsAt - Date.now()) / 1000))
  useEffect(() => {
    const id = window.setInterval(() => setLeft(Math.max(0, Math.ceil((endsAt - Date.now()) / 1000))), 200)
    return () => window.clearInterval(id)
  }, [endsAt])
  useEffect(() => {
    if (left > 0 && left <= 5) playSfx('clockUrgent')
  }, [left])
  return (
    <motion.div className={`yp-bar yp-round ${left <= 10 ? 'late' : ''}`} {...popIn} role="timer">
      <span className="yp-count">
        🧺 <b>{found}</b>/{total}
      </span>
      <span className="yp-time">
        <i style={{ width: `${(left / (ROUND.ms / 1000)) * 100}%` }} />
      </span>
      <b className="yp-left">{left}</b>
      <small>{t('home.fun.roundHint')}</small>
    </motion.div>
  )
}

/** What the round is, before the clock starts. */
export function RoundIntro({ onStart, busy }: { onStart: () => void; busy: boolean }) {
  const t = useT()
  return (
    <div className="hp-sheet-body yp-result">
      <h3>🧺 {t('home.fun.round')}</h3>
      <p className="hp-what">{t('home.fun.roundWhat', { n: ROUND.baskets, sec: ROUND.ms / 1000, coins: ROUND.coins, max: roundPay(ROUND.baskets) })}</p>
      <button className="hp-btn gold big" disabled={busy} onClick={onStart}>
        {t('home.fun.roundGo')}
      </button>
    </div>
  )
}

/** The decorations for sale. */
export function DecorShop({ plot, onChoose }: { plot: PlotState; onChoose: (k: DecorId) => void }) {
  const t = useT()
  const locale = useLocale((s) => s.locale)
  const coins = useGameStore((s) => s.player.coins)
  const n = plot.decor?.length ?? 0
  return (
    <div className="hp-sheet-body">
      <h3>🌿 {t('home.fun.decorate')}</h3>
      <p className="hp-what">{n >= DECOR_MAX ? tServer('Your yard is full') : t('home.fun.decorWhat')}</p>
      <ul className="yp-shop">
        {DECOR_IDS.map((k) => {
          const d = DECOR[k]
          const locked = plot.levels.house < d.house
          const short = coins < d.price
          return (
            <li key={k}>
              <button className={locked ? 'locked' : short ? 'short' : ''} disabled={locked || short || n >= DECOR_MAX} onClick={() => onChoose(k)}>
                <span className="yp-icon">{d.icon}</span>
                <strong>{t(`home.fun.decor.${k}`)}</strong>
                <em>{verseRef(d.verse, locale)}</em>
                <span className="yp-price">
                  {locked ? (
                    <>🔒 {t('home.fun.needsHouse', { n: d.house })}</>
                  ) : (
                    <>
                      <PaintedCoin size={14} /> {d.price}
                    </>
                  )}
                </span>
              </button>
            </li>
          )
        })}
      </ul>
    </div>
  )
}
