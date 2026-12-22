import { motion } from 'motion/react'
import { popIn } from '../../motion'

/** The top of a party game's start page: its painting with the pitch over it (the same picture as its card on Together). */
export function GameHero({ art, intro, meta }: { art: string; intro: string; meta?: string }) {
  return (
    <motion.div className="gh" {...popIn}>
      <img src={art} alt="" draggable={false} />
      <div className="gh-text">
        <p>{intro}</p>
        {meta && <small>{meta}</small>}
      </div>
    </motion.div>
  )
}
