import { useEffect, useMemo, useState } from 'react'
import { AnimatePresence } from 'motion/react'
import { BUILDING_IDS, IDLE_DAYS, WATERING, type BuildingId } from '@sixtysix/shared'
import { useGameStore } from '../game/store'
import { levelForXp } from '../game/persistence'
import { fetchPlayer, type PlayerPage } from '../account/publicApi'
import { PaintedPortrait } from '../art/PaintedPortrait'
import { t as tNow, tServer, useT } from '../i18n'
import { useAccountStore } from '../account/accountStore'
import { usePlotStore } from '../plot/plotStore'
import { PlotView } from '../world/PlotView'
import { Top } from './home/parts'
import { ChallengeSheet } from './home/LifeSheets'
import { houseName, listMaterials } from './home/plotText'
import { hasWebGL } from '../world/webgl'
import { playSfx } from '../game/sfx'
import { fireConfetti } from '../motion'

/** Before their first visit to My Home a player has no plot yet: show a tent on bare ground. */
const TENT_ONLY = Object.fromEntries(BUILDING_IDS.map((b) => [b, b === 'house' ? 1 : 0])) as Record<BuildingId, number>

/** Another player's homestead, read-only: walk around it, no actions. */
export function VisitScreen() {
  const username = useGameStore((s) => s.viewingPlayer)
  const visitFrom = useGameStore((s) => s.visitFrom)
  const goTo = useGameStore((s) => s.goTo)
  const viewPlayer = useGameStore((s) => s.viewPlayer)
  const t = useT()
  const challenge = usePlotStore((s) => s.challenge)
  const [player, setPlayer] = useState<PlayerPage | null>(null)
  const [failed, setFailed] = useState(false)
  const [can3D] = useState(hasWebGL)

  useEffect(() => {
    if (!username) return
    let live = true
    fetchPlayer(username)
      .then((p) => live && setPlayer(p))
      .catch(() => live && setFailed(true))
    return () => {
      live = false
    }
  }, [username])

  // Watering their garden (shared/src/homeFun.ts): tap the thirsty plants, then both families get a gift.
  const me = useAccountStore((s) => s.account?.username)
  const waterGarden = usePlotStore((s) => s.waterGarden)
  const [garden, setGarden] = useState<number[] | 'done' | null>(null)
  const [said, setSaid] = useState('')
  const taken = garden === 'done' ? null : garden
  const [plants, setPlants] = useState<[number, number][]>([])
  const targets = useMemo(() => taken && { kind: 'plant' as const, places: plants, taken }, [taken, plants])
  const water = (i: number) => {
    if (!taken || taken.includes(i) || !player) return
    playSfx('runLight')
    const next = [...taken, i]
    setGarden(next)
    if (next.length < WATERING.plants) return
    void waterGarden(player.username).then(async (res) => {
      // A moment to see the last one come into flower.
      await new Promise((r) => setTimeout(r, 700))
      setGarden('error' in res ? null : 'done')
      setSaid('error' in res ? tServer(res.error) : tNow('home.fun.watered', { name: player.name, list: listMaterials(res.got) }))
      if (!('error' in res)) fireConfetti({ y: 0.5, count: 60 })
    })
  }

  const levels = player?.levels ?? TENT_ONLY
  return (
    <div className="screen tab-screen hp emp">
      <div className="tab-bg" />
      <Top title={player ? t('city.visit.title', { name: player.name }) : t('city.visit.visiting')} onBack={() => goTo(visitFrom)} />
      {failed && <p className="tab-note">{t('city.visit.notFound')}</p>}
      {player && (
        <>
          <button className="vs-who" onClick={() => viewPlayer(player.username)} title={t('city.visit.profileTitle')}>
            <PaintedPortrait id={player.avatar} className="vs-portrait" />
            <span>
              <strong>{player.name}</strong>
              <small>
                {t(player.idleDays >= IDLE_DAYS.weeds ? 'city.visit.subAway' : 'city.visit.sub', {
                  house: houseName(levels.house),
                  where: player.lot ? t('city.visit.lot', { n: player.lot }) : t('city.visit.outside'),
                  level: levelForXp(player.xp),
                  days: player.idleDays,
                })}
              </small>
            </span>
            <span className="vs-go">{t('city.visit.profile')}</span>
          </button>
          <PlotView levels={levels} idleDays={player.idleDays} decor={player.decor} bloom={player.bloom || garden === 'done'} targets={targets} onTarget={water} />
          {levels.field1 > 0 && <Glean username={player.username} />}
          {player.levels && me && me !== player.username && can3D && (
            <div className="hp-actions vs-glean">
              <button className="hp-btn gold" disabled={!!garden} onClick={() => void import('../world/city3d/decor').then((m) => {
                setPlants(m.plantPlaces(player.decor ?? []))
                setGarden([])
              }, () => {})}>
                {t('home.fun.water')}
              </button>
              <small>{Array.isArray(garden) ? t('home.fun.waterLeft', { n: garden.length, total: WATERING.plants }) : said || t('home.fun.waterWhat', { list: listMaterials(WATERING.visitor) })}</small>
            </div>
          )}
          {player.levels && <Help username={player.username} />}
          <AnimatePresence>{challenge && <ChallengeSheet key="challenge" />}</AnimatePresence>
          <p className="tab-note">{player.levels ? t('city.visit.drag') : t('city.visit.tent')}</p>
        </>
      )}
    </div>
  )
}

/** Lending a hand (shared/src/homeLife.ts): one question; a right answer takes time off their build and pays a little stone. */
function Help({ username }: { username: string }) {
  const t = useT()
  const me = useAccountStore((s) => s.account?.username)
  const startHelp = usePlotStore((s) => s.startHelp)
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)
  if (!me || me === username) return null
  return (
    <div className="hp-actions vs-glean">
      <button
        className="hp-btn"
        disabled={busy || !!said}
        onClick={async () => {
          setBusy(true)
          const error = await startHelp(username)
          setBusy(false)
          if (error) setSaid(tServer(error))
        }}
      >
        {t('home.round.help')}
      </button>
      <small>{said || t('home.round.helpWhat')}</small>
    </div>
  )
}

/** Gleaning in their fields (Ruth 2): once a day, a little barley for you and for them. */
function Glean({ username }: { username: string }) {
  const t = useT()
  const me = useAccountStore((s) => s.account?.username)
  const glean = usePlotStore((s) => s.glean)
  const [said, setSaid] = useState('')
  const [busy, setBusy] = useState(false)
  if (!me || me === username) return null
  return (
    <div className="hp-actions vs-glean">
      <button
        className="hp-btn gold"
        disabled={busy || !!said}
        onClick={async () => {
          setBusy(true)
          const res = await glean(username)
          setBusy(false)
          setSaid('error' in res ? tServer(res.error) || tNow('home.farm.gleanLater') : tNow('home.farm.gleaned', { n: res.got.barley ?? 0 }))
        }}
      >
        {t('home.farm.glean')}
      </button>
      <small>{said || t('home.farm.gleanWhat')}</small>
    </div>
  )
}
