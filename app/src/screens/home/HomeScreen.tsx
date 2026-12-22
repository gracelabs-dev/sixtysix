import { useEffect, useRef, useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import {
  FARM_MATERIALS,
  LATE_MATERIALS,
  IDLE_DAYS,
  MATERIAL_INFO,
  MATERIALS,
  PRODUCERS,
  CROPS,
  CROP_IDS,
  ripeFields,
  raidedFields,
  sheepError,
  sheepWool,
  sheepPlace,
  DAY_MS,
  seasonAt,
  builderBuilds,
  taxDue,
  caravanLeft,
  titheError,
  JOB_HOUSE,
  shiftError,
  builderCount,
  idleStage,
  modsOf,
  ready,
  suggestNext,
  waterOf,
  waterUsed,
  type BuildingId,
  type Material,
  type PlotState,
  inBloom,
  roundError,
  WATERING,
} from '@sixtysix/shared'
import { hasWebGL } from '../../world/webgl'
import type { PlotSceneProps } from '../../world/plotProps'
import { DecorShop, RoundIntro } from './YardPlay'
import { useYardPlay } from './useYardPlay'
import { useGameStore } from '../../game/store'
import { useAccountStore } from '../../account/accountStore'
import { usePlotStore } from '../../plot/plotStore'
import { PARCHMENT } from '../../art/textures'
import { AnimatedNumber, fireConfetti, spring } from '../../motion'
import { t as tNow, tServer, useT } from '../../i18n'
import { artFor, unseenNews, useTick } from './homeUtil'
import { buildingName, formatMinutes, levelName, listMaterials, materialName } from './plotText'
import { rich } from './rich'
import { BuildingSheet } from './BuildingSheet'
import { Sheet, Top, Toast } from './parts'
import { PaintedCoin } from '../../art/PaintedPortrait'
import { ScrollSheet } from './ScrollSheet'
import { PlotView } from '../../world/PlotView'
import { ExpeditionsView, RoadSheet } from './ExpeditionsView'
import { ChallengeSheet } from './LifeSheets'
import { EventsPanel } from './Events'
import { TempleSheet } from './TempleSheet'
import { WorkSheet } from './WorkSheet'
import { SHEEP_PLACES } from '../../world/sheepPlaces'
import { useIntro } from '../../tutorial/useIntro'

/** My Home in Jerusalem: the plot with its nine spots (docs/jerusalem-plot.md). */
export function HomeScreen() {
  const lastTab = useGameStore((s) => s.lastTab)
  const goTo = useGameStore((s) => s.goTo)
  const account = useAccountStore((s) => s.account)
  const { plot: raw, loading, error, load, select, selected, scroll, road, challenge, seen, openMarket, view, templeOpen, workOpen } = usePlotStore()
  const t = useT()
  useTick(1000)
  const plot = usePlotStore.getState().projected()
  const now = usePlotStore.getState().now()
  // The spotlight tour, once the plot (and so the buttons it points at) is on screen.
  useIntro('home', !!account && !!plot)

  useEffect(() => {
    void load()
  }, [load])

  // A build finished on the clock: ask the server (it is the authority), once per build.
  const asked = useRef(new Set<string>())
  useEffect(() => {
    const due = raw?.builds.find((b) => b.endsAt <= now && !asked.current.has(`${b.building}${b.toLevel}`))
    if (due) {
      asked.current.add(`${due.building}${due.toLevel}`)
      void load().then((ok) => {
        if (!ok) return
        usePlotStore.getState().say(tNow('home.finished', { name: levelName(due.building, due.toLevel) }))
        fireConfetti({ y: 0.4 })
      })
    }
  })

  if (!account) {
    return (
      <div className="screen tab-screen hp emp">
        <div className="tab-bg" />
        <Top title={t('home.title')} onBack={() => goTo(lastTab)} />
        <div className="hp-guest">
          <div className="hp-guest-art">
            <img src="/art/plot-house-3.webp" alt="" draggable={false} />
          </div>
          <h3>{t('home.guest.title')}</h3>
          <ul>
            {['build', 'work', 'visit'].map((k, i) => (
              <li key={k}>
                <span aria-hidden>{['🏠', '🧺', '👋'][i]}</span> {t(`home.guest.${k}`)}
              </li>
            ))}
          </ul>
          <button className="btn-play" onClick={() => goTo('profile')}>
            {t('home.guest.go')}
          </button>
          <small>{t('home.guest.free')}</small>
        </div>
      </div>
    )
  }

  // The homestead fills the screen like a farm game: everything else floats over it (YardFull).
  if (plot && view === 'yard') {
    return (
      <div className="screen tab-screen hp emp hp-full">
        <YardFull plot={plot} now={now} seen={seen} onBack={() => goTo(lastTab)} onMarket={() => openMarket('home')} />
        <AnimatePresence>{selected && <BuildingSheet key="sheet" spot={selected} plot={plot} onClose={() => select(null)} />}</AnimatePresence>
        <AnimatePresence>{scroll && <ScrollSheet key="scroll" />}</AnimatePresence>
        <AnimatePresence>{templeOpen && <TempleSheet key="temple" plot={plot} />}</AnimatePresence>
        <AnimatePresence>{workOpen && <WorkSheet key="work" plot={plot} now={now} />}</AnimatePresence>
        <AnimatePresence>{challenge && <ChallengeSheet key="challenge" />}</AnimatePresence>
        <Toast />
      </div>
    )
  }

  return (
    <div className="screen tab-screen hp emp">
      <div className="tab-bg" />
      <Top title={t('home.title')} onBack={() => goTo(lastTab)} onMarket={() => openMarket('home')} />
      {loading && !plot && <p className="tab-note">{t('home.loading')}</p>}
      {error && !plot && (
        <p className="tab-note">
          {tServer(error)} · <button className="hp-link" onClick={() => void load()}>{t('home.tryAgain')}</button>
        </p>
      )}
      {plot && (
        <>
          <Summary plot={plot} />
          <Views plot={plot} />
          {view === 'expeditions' && <ExpeditionsView plot={plot} now={now} />}
          <p className="tab-note hp-foot">{t(view === 'expeditions' ? 'home.exp.foot' : 'home.foot')}</p>
        </>
      )}
      <AnimatePresence>{selected && plot && <BuildingSheet key="sheet" spot={selected} plot={plot} onClose={() => select(null)} />}</AnimatePresence>
      <AnimatePresence>{scroll && <ScrollSheet key="scroll" />}</AnimatePresence>
      <AnimatePresence>{templeOpen && plot && <TempleSheet key="temple" plot={plot} />}</AnimatePresence>
      <AnimatePresence>{workOpen && plot && <WorkSheet key="work" plot={plot} now={now} />}</AnimatePresence>
      <AnimatePresence>{road && <RoadSheet key="road" />}</AnimatePresence>
      <AnimatePresence>{challenge && <ChallengeSheet key="challenge" />}</AnimatePresence>
      <Toast />
    </div>
  )
}

function Summary({ plot }: { plot: PlotState }) {
  const t = useT()
  const supply = waterOf(plot)
  const used = waterUsed(plot)
  const builders = builderCount(plot.levels)
  const mods = modsOf(plot)
  const apprentice = plot.builds.some((b) => b.by === 'apprentice' || b.helpMs)
  return (
    <div className="hp-summary" style={{ backgroundImage: PARCHMENT }}>
      <div className="hp-stats">
        <span title={t('home.summary.waterTitle')}>{rich(t('home.summary.water', { used, supply }))}</span>
        <span title={t('home.summary.buildersTitle')}>{rich(t('home.summary.builders', { busy: builderBuilds(plot).length, count: builders }))}</span>
        {mods.apprentice && <span title={t('home.summary.apprenticeTitle')}>{rich(t(apprentice ? 'home.summary.apprenticeBusy' : 'home.summary.apprenticeFree'))}</span>}
      </div>
      <div className="hp-inv">
        {/* Grain, bread and copper once the valley is open, wine, linen, tools and honey from House 7 (or when there is some). */}
        {MATERIALS.filter((m) => plot.inventory[m] > 0 || (LATE_MATERIALS.includes(m) ? plot.levels.house >= 7 : !FARM_MATERIALS.includes(m) || plot.levels.field1 > 0)).map((m) => (
          <span key={m} className={`hp-mat ${plot.inventory[m] ? '' : 'none'}`} title={materialName(m)}>
            <i>{MATERIAL_INFO[m].icon}</i>
            {plot.inventory[m]}
          </span>
        ))}
      </div>
    </div>
  )
}

/** Homestead (with its fields) · Expeditions. The workers come at House 4 (shown locked before). */
function Views({ plot }: { plot: PlotState }) {
  const { view, setView } = usePlotStore()
  const t = useT()
  const ripe = ripeFields(plot, usePlotStore.getState().now()).length
  const back = (plot.expeditions ?? []).filter((e) => e.endsAt <= usePlotStore.getState().now()).length
  const tabs = [
    { id: 'yard', label: t('home.views.yard'), badge: ripe, locked: false },
    { id: 'expeditions', label: t('home.views.expeditions'), badge: back, locked: plot.levels.house < 4 },
  ] as const
  return (
    <div className="hp-views" role="tablist" data-tour="home-views">
      {tabs.map((v) => (
        <button
          key={v.id}
          role="tab"
          aria-selected={view === v.id}
          className={`hp-view ${view === v.id ? 'on' : ''} ${v.locked ? 'locked' : ''}`}
          onClick={() => (v.locked ? usePlotStore.getState().say(tNow('home.views.expLocked')) : setView(v.id))}
        >
          {v.label}
          {v.badge > 0 && <span className="hp-view-badge">{v.badge}</span>}
        </button>
      ))}
    </div>
  )
}

/** The farmer's season and what it is good for: a one-line strip under the homestead. */
function Season({ now }: { now: number }) {
  const t = useT()
  const { season, endsAt } = seasonAt(now)
  const good = CROP_IDS.filter((c) => CROPS[c].seasons.includes(season))
  const what = good.length ? t('home.farm.seasonGood', { list: good.map((c) => `${MATERIAL_INFO[c].icon} ${materialName(c)}`).join(', ') }) : t('home.farm.seasonNone')
  return (
    <div className="hp-season-strip" title={t('home.farm.seasonLabel', { days: Math.max(1, Math.ceil((endsAt - now) / 86_400_000)) })}>
      <span>{t(`home.farm.season.${season}.icon`)}</span>
      <strong>{t(`home.farm.season.${season}.name`)}</strong>
      <small>{what}</small>
    </div>
  )
}

/** Round the homestead (shared/src/homeLife.ts): who lent a hand lately, raiders waiting in ripe fields, today's lost sheep. */
function RoundNotes({ plot, now }: { plot: PlotState; now: number }) {
  const t = useT()
  const waterers = (plot.waterers ?? []).filter((h) => now - h.at < DAY_MS).map((h) => h.name)
  const helpers = (plot.helpers ?? []).filter((h) => now - h.at < DAY_MS).map((h) => h.name)
  const raids = raidedFields(plot, now).length
  const lost = !sheepError(plot, now)
  if (!helpers.length && !waterers.length && !raids && !lost) return null
  return (
    <div className="hp-round">
      {helpers.length > 0 && <span>{t('home.round.helpedBy', { names: helpers.join(', ') })}</span>}
      {waterers.length > 0 && <span>{t('home.fun.wateredBy', { names: waterers.join(', '), list: listMaterials(WATERING.owner) })}</span>}
      {raids > 0 && <span className="raid">⚔️ {t('home.round.raidLeft', { count: raids, n: raids })}</span>}
      {lost && <span>{t('home.round.sheepLost')}</span>}
    </div>
  )
}

/** Homes left alone grow weeds; after 60 days someone may take the lot over (shared/src/city.ts). */
function WeedsNote() {
  const home = usePlotStore((s) => s.home)
  const t = useT()
  if (!home) return null
  if (home.lot === null) {
    return <div className="hp-weeds">{t('home.weeds.camping')}</div>
  }
  const stage = idleStage(home.idleDays)
  if (stage === 0) return null
  const days = home.idleDays
  const text = ['', t('home.weeds.weeds', { days }), t('home.weeds.overgrown', { days, left: IDLE_DAYS.forSale - days }), t('home.weeds.forSale', { days })][stage]
  return <div className={`hp-weeds stage-${stage}`}>{text}</div>
}

function NextStep({ plot }: { plot: PlotState }) {
  const select = usePlotStore((s) => s.select)
  const t = useT()
  const next = suggestNext(plot)
  if (!next?.def || !next.toLevel) {
    return <div className="hp-next done">{t('home.next.done')}</div>
  }
  const buy = next.missingCoins ? t('home.next.buy', { list: listMaterials(next.missing), coins: next.missingCoins }) : t('home.next.have')
  return (
    <motion.button className="hp-next" onClick={() => select(next.building)} initial={{ opacity: 0, y: 8 }} animate={{ opacity: 1, y: 0 }} transition={spring.gentle}>
      <img className="hp-next-art" src={artFor(next.building, next.toLevel)} alt="" />
      <span className="hp-next-text">
        <small>{t('home.next.label')}</small>
        <strong>{t('home.next.title', { building: buildingName(next.building), level: next.toLevel, name: levelName(next.building, next.toLevel) })}</strong>
        <span>{t(next.freeBuilder ? 'home.next.when' : 'home.next.whenWait', { buy, time: formatMinutes(next.minutes) })}</span>
      </span>
      <span className="hp-next-go">›</span>
    </motion.button>
  )
}

/** The homestead scene; tapping a building marks it seen and opens its sheet. */
function HomeScene({ plot, now, seen, play }: { plot: PlotState; now: number; seen: Record<BuildingId, number> | null; play: Partial<PlotSceneProps> }) {
  const select = usePlotStore((s) => s.select)
  const markSeen = usePlotStore((s) => s.markSeen)
  const gift = usePlotStore((s) => s.gift)
  // The same idle days as the weeds warning above (WeedsNote).
  const idleDays = usePlotStore((s) => s.home?.idleDays)
  const findSheep = usePlotStore((s) => s.findSheep)
  const say = usePlotStore((s) => s.say)
  const username = useAccountStore((s) => s.account?.username ?? '')
  const covered = usePlotStore((s) => !!s.selected || !!s.templeOpen || !!s.workOpen)
  // Today's lost sheep hides in the hills round the homestead: where, until it is found.
  const sheep = sheepError(plot, now) ? undefined : sheepPlace(username, now, SHEEP_PLACES.length)
  return (
    <PlotView
      levels={plot.levels}
      idleDays={idleDays}
      plot={plot}
      now={now}
      seen={seen}
      covered={covered}
      bloom={inBloom(plot, now)}
      {...play}
      sheep={sheep}
      onSheep={async () => {
        if (await findSheep()) {
          say(tNow('home.round.sheepFound', { n: sheepWool(plot.levels.fold) }))
          fireConfetti({ y: 0.5, count: 60 })
        }
      }}
      onSelect={(spot) => {
        markSeen(spot)
        select(spot)
      }}
      onGift={async (figure) => {
        const res = await gift(figure)
        if ('error' in res) return res.error ? tServer(res.error) : tNow('life.gift.later')
        const [m, n] = Object.entries(res.got)[0] as [Material, number]
        return tNow(`life.gift.${figure}`, { n, icon: MATERIAL_INFO[m].icon })
      }}
    />
  )
}


/**
 * The homestead full screen, as in a farm game: the 3D yard under everything;
 * on top the back button, a status pill (tap: the storehouse) and the Market;
 * the Homestead / Expeditions switch; on the left what asks for a decision,
 * on the right the everyday actions; the next step at the bottom. Dragging on
 * the yard only ever moves the camera.
 */
function YardFull({ plot, now, seen, onBack, onMarket }: { plot: PlotState; now: number; seen: Record<BuildingId, number> | null; onBack: () => void; onMarket: () => void }) {
  const t = useT()
  const [info, setInfo] = useState<'store' | 'events' | 'notes' | 'round' | 'decor' | null>(null)
  const play = useYardPlay(plot, now)
  // Without WebGL the yard is a plain list: nothing to find or place.
  const [can3D] = useState(hasWebGL)
  const { busy, collect, startScroll, say, harvest, setWorkOpen, home, error } = usePlotStore()
  const coins = useGameStore((s) => s.player.coins)
  const ripe = ripeFields(plot, now)
  const grain = ripe.reduce((n, f) => n + (plot.crops?.[f]?.amount ?? 0), 0)
  const bread = plot.bake && plot.bake.endsAt <= now ? plot.bake.bread : 0
  const waiting = PRODUCERS.reduce((n, b) => n + ready(plot, b), 0) + bread
  const mods = modsOf(plot)
  const apprenticeBusy = plot.builds.some((b) => b.by === 'apprentice' || b.helpMs)
  const weeds = home ? idleStage(home.idleDays) : 0
  // What asks for a decision (left), each opening the cards in one sheet.
  const alerts = [
    plot.threat && plot.threat.until > now ? { icon: '⚔️', label: t('home.full.raid'), alarm: true } : null,
    taxDue(plot, now) ? { icon: '🪙', label: t('home.full.tax') } : null,
    plot.visitors && plot.visitors > now ? { icon: '👣', label: t('home.full.visitors') } : null,
    caravanLeft(plot, now) ? { icon: '🐪', label: t('home.full.caravan') } : null,
    !titheError(plot, now) ? { icon: '🙏', label: t('home.full.tithe') } : null,
  ].filter((a): a is { icon: string; label: string; alarm?: boolean } => !!a)
  const shift = plot.levels.house >= JOB_HOUSE && (!plot.job || !shiftError(plot, now))
  const notes = unseenNews(plot) + raidedFields(plot, now).length + (weeds ? 1 : 0)
  return (
    <>
      <HomeScene plot={plot} now={now} seen={seen} play={play.scene} />
      <div className="hpf-top">
        <button className="icon-btn" onClick={onBack} title={t('home.back')}>
          ←
        </button>
        <button className="hpf-hud" onClick={() => setInfo('store')} title={t('home.full.storeTitle')}>
          <span>
            <PaintedCoin size={16} /> <AnimatedNumber value={coins} />
          </span>
          <span>💧 {waterUsed(plot)}/{waterOf(plot)}</span>
          <span>🔨 {builderBuilds(plot).length}/{builderCount(plot.levels)}</span>
          {mods.apprentice && <span>👷 {apprenticeBusy ? '…' : '✓'}</span>}
        </button>
        <button className="icon-btn" onClick={onMarket} title={t('home.market')} data-tour="home-market">
          ⚖️
        </button>
      </div>
      {!play.active && <Views plot={plot} />}
      {!play.active && <div className="hpf-side left">
        {can3D && !roundError(plot, now) && (
          <button className="hpf-fab gold" onClick={() => setInfo('round')}>
            <span>🧺</span>
            <b className="hpf-badge dot">!</b>
            <small>{t('home.fun.fabRound')}</small>
          </button>
        )}
        {alerts.map((a) => (
          <button key={a.icon} className={`hpf-fab ${a.alarm ? 'alarm' : ''}`} onClick={() => setInfo('events')}>
            <span>{a.icon}</span>
            <small>{a.label}</small>
          </button>
        ))}
        {weeds > 0 && (
          <button className="hpf-fab warn" onClick={() => setInfo('notes')}>
            <span>🌿</span>
            <small>{t('home.full.weeds')}</small>
          </button>
        )}
      </div>}
      {!play.active && <div className="hpf-side right">
        <button
          className="hpf-fab gold"
          data-tour="home-collect"
          disabled={busy || waiting === 0}
          onClick={async () => {
            const got = await collect()
            if (got && Object.keys(got).length) say(tNow('home.collected', { list: listMaterials(got) }))
          }}
        >
          <span>🧺</span>
          {waiting > 0 && <b className="hpf-badge">{waiting}</b>}
          <small>{t('home.full.collect')}</small>
        </button>
        {ripe.length > 0 && (
          <button
            className="hpf-fab gold"
            disabled={busy}
            onClick={async () => {
              const got = await harvest()
              if (got) {
                say(tNow('home.farm.harvested', { list: listMaterials(got) }))
                fireConfetti({ y: 0.5, count: 60 })
              }
            }}
          >
            <span>🌾</span>
            <b className="hpf-badge">{grain}</b>
            <small>{t('home.full.harvest')}</small>
          </button>
        )}
        <button className="hpf-fab" data-tour="home-scroll" disabled={busy || plot.builds.length === 0} onClick={() => void startScroll()} title={t('home.actions.scrollTitle', { n: mods.scrollMin })}>
          <span>📜</span>
          <small>{t('home.full.scroll', { n: mods.scrollMin })}</small>
        </button>
        {plot.levels.house >= JOB_HOUSE && (
          <button className="hpf-fab" onClick={() => setWorkOpen(true)}>
            <span>🏛️</span>
            {shift && <b className="hpf-badge dot">!</b>}
            <small>{t('home.full.work')}</small>
          </button>
        )}
        <button className="hpf-fab" onClick={() => setInfo('notes')}>
          <span>📋</span>
          {notes > 0 && <b className="hpf-badge">{notes}</b>}
          <small>{t('home.full.notes')}</small>
        </button>
        {can3D && (
          <button className="hpf-fab" onClick={() => setInfo('decor')}>
            <span>🌿</span>
            <small>{t('home.fun.fabDecor')}</small>
          </button>
        )}
      </div>}
      <div className="hpf-bottom">
        {error && <p className="hp-error">{tServer(error)}</p>}
        {play.bar}
        {!play.active && <Idea plot={plot} />}
      </div>
      <AnimatePresence>{play.card}</AnimatePresence>
      <AnimatePresence>
        {info && (
          <Sheet key={info} closeTitle={t('home.close')} onClose={() => setInfo(null)}>
            <div className="hp-sheet-body hpf-info">
              {info === 'store' && <Summary plot={plot} />}
              {info === 'round' && (
                <RoundIntro
                  busy={busy}
                  onStart={() => {
                    setInfo(null)
                    void play.begin()
                  }}
                />
              )}
              {info === 'decor' && (
                <DecorShop
                  plot={plot}
                  onChoose={(k) => {
                    setInfo(null)
                    play.choose(k)
                  }}
                />
              )}
              {info === 'events' && <EventsPanel plot={plot} now={now} part="actions" />}
              {info === 'notes' && (
                <>
                  <h3>{t('home.full.notesTitle')}</h3>
                  <WeedsNote />
                  <RoundNotes plot={plot} now={now} />
                  {plot.levels.field1 > 0 && <Season now={now} />}
                  <EventsPanel plot={plot} now={now} part="status" />
                  <p className="tab-note hp-foot">{t('home.foot')}</p>
                </>
              )}
            </div>
          </Sheet>
        )}
      </AnimatePresence>
    </>
  )
}

/** A suggestion, only when asked for: a 💡 in the corner opens the next step (players build what they like). */
function Idea({ plot }: { plot: PlotState }) {
  const t = useT()
  const [open, setOpen] = useState(false)
  if (!suggestNext(plot)) return null
  return (
    <div className="hpf-idea">
      <AnimatePresence>
        {open && (
          <motion.div key="card" className="hpf-idea-card" initial={{ opacity: 0, y: 12, scale: 0.9 }} animate={{ opacity: 1, y: 0, scale: 1 }} exit={{ opacity: 0, y: 12, scale: 0.9 }} transition={spring.gentle} onClick={() => setOpen(false)}>
            <NextStep plot={plot} />
          </motion.div>
        )}
      </AnimatePresence>
      <button className={`hpf-fab ${open ? 'gold' : ''}`} onClick={() => setOpen((v) => !v)} title={t('home.full.ideaTitle')}>
        <span>💡</span>
        <small>{t('home.full.idea')}</small>
      </button>
    </div>
  )
}
