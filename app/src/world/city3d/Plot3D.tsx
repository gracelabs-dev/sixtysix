import { useEffect, useMemo, useRef, useState } from 'react'
import { Canvas } from '@react-three/fiber'
import { ACESFilmicToneMapping, PCFShadowMap } from 'three'
import { DECOR, FIELD_IDS, levelDef, MATERIAL_INFO, SPOTS, VALLEY, checkUpgrade, type BuildingId, type FieldId, type Material } from '@sixtysix/shared'
import { useLocale, useT } from '../../i18n'
import { PZ_REVEAL } from '../../tutorial/anchor'
import { useTutorialStore } from '../../tutorial/store'
import { buildPct, countdown, spotStatus } from '../../screens/home/homeUtil'
import { buildingName, levelName, spotLevelText } from '../../screens/home/plotText'
import type { PlotSceneProps } from '../plotProps'
import { useYardActors } from '../yard'
import { sayLine, type FigureId } from '../life/figures'
import { reducedMotion } from '../life/sim'
import { playSfx } from '../../game/sfx'
import { DevStats } from './DevStats'
import { DprMonitor } from './DprMonitor'
import { EXPOSURE, newBridge, type LabelSpec } from './bridge'
import { buildingGeometry, scaffoldGeometry, threshGeometry, topOf, type Spot } from './models'
import { bedTop, FIELD_3D, THRESH_3D } from './fields3d'
import { PLOT_FOV, PLOT_MIN_DIST, PLOT_START_POLAR, plotStartDist, SPOT_3D, YARD_3D } from './plotSpace'
import { PlotScene3D } from './PlotScene3D'
import { NavButtons } from './NavButtons'
import { useSpeechBubble } from './bubble'
import { SpeechBubble } from './SpeechBubble'
import { labelAt, maxDpr, useContextLost, usePauseWhenHidden, useScenePointer } from './rig'
import '../../theme/city3d.css'

/**
 * My Home in 3D (the homestead on the `home` screen, and read-only on
 * `visit`): the same buildings as the city, in a yard you can turn, tilt and
 * zoom a little. A lazy chunk that shares three.js with the 3D city; PlotView
 * mounts it afresh when the GPU drops the context and shows a plain list of
 * the buildings without WebGL or when the chunk fails.
 *
 * Taps: a name tag or a building opens its sheet (`onSelect`), a figure
 * talks, a carrier with a gift waiting hands it over (`onGift`).
 */

interface Props extends PlotSceneProps {
  /** The GPU dropped the WebGL context: show the 2D yard instead. */
  onLost?: () => void
}

/** How far the camera steps back while there are things to find. */
const FIND_DIST = 88

export default function Plot3D({ levels, plot, now = 0, seen, onSelect, onGift, className, idleDays = 0, onLost, sheep, onSheep, covered = false, decor, bloom = false, placing = null, onGround, onDecor, targets, onTarget }: Props) {
  const t = useT()
  const locale = useLocale((s) => s.locale)
  const bridge = useMemo(() => newBridge(), [])
  const box = useRef<HTMLDivElement>(null)
  const still = useMemo(() => reducedMotion(), [])
  const [dpr, setDpr] = useState(maxDpr)
  const [zoom, setZoom] = useState({ in: true, out: true })
  const [bubble, setBubble] = useSpeechBubble(bridge)
  const { actors, giftOf, giving } = useYardActors(levels, plot, now, !!onGift, YARD_3D)
  // No frames while the yard is scrolled away or the tab hidden.
  usePauseWhenHidden(bridge, box)
  // The tour shows every name (its Spotlight rings the house's tag), even zoomed out.
  const touring = useTutorialStore((st) => st.intro?.id === 'home')
  // New or changed gift signs need a frame to be placed (the canvas renders on demand).
  useEffect(() => bridge.invalidate(), [actors, bridge])

  // Buildings going up: their target level.
  const buildKey = plot?.builds.map((b) => `${b.building}${b.toLevel}`).join(',') ?? ''
  const building = useMemo(() => Object.fromEntries((plot?.builds ?? []).map((b) => [b.building, b.toLevel])) as Partial<Record<BuildingId, number>>, [buildKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // The levels as one stable object (the plot is projected afresh every second): the scene rebuilds only when one changes.
  const levelKey = Object.values(levels).join(',')
  const stableLevels = useMemo(() => levels, [levelKey]) // eslint-disable-line react-hooks/exhaustive-deps

  // Name tags stand over each spot's model (or its scaffold).
  const labels = useMemo<LabelSpec[]>(
    () =>
      SPOTS.map((spot) => {
        const lv = levels[spot]
        const to = building[spot]
        let top = topOf(buildingGeometry(spot, lv))
        if (to) top = Math.max(top, topOf(scaffoldGeometry(spot, Math.max(top, topOf(buildingGeometry(spot, to))))))
        const p = SPOT_3D[spot]
        return { id: spot as string, x: p.x, y: top + 0.5, z: p.z, always: true, name: false }
      }).concat(
        // The fields and the threshing floor: low over the bed, so they don't cover the yard behind.
        FIELD_IDS.map((f) => ({ id: f as string, x: FIELD_3D[f].x, y: bedTop(levels[f]) + 1.6, z: FIELD_3D[f].z, always: true, name: false })),
        [{ id: 'thresh', x: THRESH_3D.x, y: topOf(threshGeometry(levels.thresh)) + 0.4, z: THRESH_3D.z, always: true, name: false }],
      ),
    [levelKey, building], // eslint-disable-line react-hooks/exhaustive-deps
  )

  // What grows on each bed, as the scene draws it: shoots until ripe. A string, so the scene only hears of real changes.
  const crops = FIELD_IDS.map((f) => {
    const c = plot?.crops?.[f]
    return !c ? '' : c.readyAt <= now ? (c.raid ? `${c.crop}!` : c.crop) : 'shoots'
  }).join(',')

  useEffect(() => {
    bridge.onZoomLimits = (i, o) => setZoom({ in: i, out: o })
    if (import.meta.env.DEV) (window as unknown as { __plot3d?: unknown }).__plot3d = bridge
    return () => {
      bridge.onZoomLimits = null
    }
  }, [bridge])

  // The tour points at the house: bring it into view.
  useEffect(() => {
    const el = box.current
    if (!el) return
    const onReveal = () => {
      const c = bridge.controls
      if (!c) return
      void c.moveTo(SPOT_3D.house.x, 0, SPOT_3D.house.z + 4, !still)
      bridge.invalidate()
    }
    el.addEventListener(PZ_REVEAL, onReveal)
    return () => el.removeEventListener(PZ_REVEAL, onReveal)
  }, [bridge, still])

  // What was waiting and is gone has just been collected: "+N" flies up from each place, which gives a bounce.
  const stock = Object.fromEntries([
    ...SPOTS.map((s) => {
      const { waiting, icon } = spotStatus(s, levels, plot, seen)
      return [s, { n: waiting, icon, of: levelDef(s, levels[s])?.make?.material }]
    }),
    ...FIELD_IDS.map((f) => {
      const c = plot?.crops?.[f]
      return [f, c && c.readyAt <= now && !c.raid ? { n: c.amount, icon: MATERIAL_INFO[c.crop].icon, of: c.crop } : { n: 0, icon: '' }]
    }),
  ]) as Record<string, { n: number; icon: string; of?: Material }>
  const stockKey = Object.entries(stock).map(([k, s]) => `${k}${s.n}`).join()
  const before = useRef<{ stock: typeof stock; have: Partial<Record<Material, number>> } | null>(null)
  const pending = useRef<Record<string, { n: number; icon: string; key: number }>>({})
  const [gains, setGains] = useState<Record<string, { n: number; icon: string; key: number }>>({})
  useEffect(() => {
    const old = before.current
    const have = { ...plot?.inventory }
    before.current = { stock, have }
    if (!old) return
    // Only what reached the store counts: a fire or raiders empty a place too.
    for (const [k, was] of Object.entries(old.stock)) {
      if (was.n < 1 || !was.of || stock[k].n >= was.n || (have[was.of] ?? 0) <= (old.have[was.of] ?? 0)) continue
      pending.current[k] = { n: was.n - stock[k].n, icon: was.icon, key: Date.now() }
    }
  }, [stockKey]) // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const got = pending.current
    if (covered || !Object.keys(got).length) return
    pending.current = {}
    Object.keys(got).forEach((k) => bridge.bump?.(k))
    setGains((g) => ({ ...g, ...got }))
  }, [stockKey, covered, bridge])
  const gain = (id: string) =>
    gains[id] && (
      <span key={gains[id].key} className="p3-gain" aria-hidden="true">
        +{gains[id].n} {gains[id].icon}
      </span>
    )

  const onCreated = useContextLost(onLost)

  const decorKey = JSON.stringify(decor ?? [])
  const targetKey = targets ? [targets.kind, ...targets.places.map((p) => p.join(','))].join('|') : ''
  const takenKey = targets?.taken.join(',') ?? ''
  const toys = useMemo(() => ({ decor: decorKey, bloom, targets: targetKey, taken: takenKey, placing }), [decorKey, bloom, targetKey, takenKey, placing])
  // Something to find: step back so more of the yard is in view.
  useEffect(() => {
    if (!targetKey) return
    void bridge.controls?.dollyTo(FIND_DIST, !still)
    bridge.invalidate()
  }, [targetKey, bridge, still])

  const say = async (id: string, fig: FigureId) => {
    const line = () => sayLine(fig)
    const key = Date.now()
    const gift = giftOf.get(id)
    if (gift && onGift && giving.has(gift)) {
      setBubble({ id, text: '…', key })
      const text = await onGift(gift)
      setBubble((b) => (b?.key === key ? { id, text: text ?? line(), key } : b))
    } else setBubble({ id, text: line(), key })
  }

  // Taps: someone in the yard (they win, so a carrier is never hidden by a tag), then a name tag, then a building.
  const pointer = useScenePointer(bridge, box, '.c3-nav, .c3-bubble', (e, x, y) => {
    // While something is being placed or gathered, taps are for that alone.
    if (placing || targets) {
      const i = targets ? (bridge.pickTarget?.(x, y) ?? -1) : -1
      const g = placing && bridge.pickGround?.(x, y)
      if (i >= 0) onTarget?.(i)
      if (g) onGround?.(...g)
      return
    }
    const a = bridge.pickFigure?.(x, y)
    if (a) return void say(a.id, a.fig)
    const id = labelAt(bridge, e)
    if (id) {
      bridge.bump?.(id)
      return onSelect?.(id as BuildingId)
    }
    const hit = bridge.pickScene?.(x, y)
    if (hit?.kind === 'spot' && hit.id === 'sheep') return onSheep?.()
    if (hit?.kind === 'spot' && hit.id.startsWith('palm:')) {
      playSfx('runLand')
      return bridge.shakePalm?.(Number(hit.id.slice(5)))
    }
    // Something the family put up, unless a building stands in front of it.
    if (!hit && onDecor && decor?.length) {
      const g = bridge.pickGround?.(x, y)
      // A tall thing is tapped above its foot: look a little nearer to the eye too.
      const d = g && decor.map((it) => ({ id: it.id, gap: Math.min(Math.hypot(it.x - g[0], it.z - g[1]), Math.hypot(it.x - g[0], it.z - g[1] - 1.5)) - DECOR[it.kind].r })).sort((p, q) => p.gap - q.gap)[0]
      if (d && d.gap < 0.6) return onDecor(d.id)
    }
    if (hit?.kind === 'spot') bridge.bump?.(hit.id)
    if (hit?.kind === 'spot') onSelect?.(hit.id as BuildingId)
  })

  const tag = (spot: Spot) => {
    const ref = (el: HTMLElement | null) => {
      if (el) bridge.labels.set(spot, el)
      else bridge.labels.delete(spot)
    }
    const b = spot
    const { level, build, waiting, icon, isNew } = spotStatus(b, levels, plot, seen)
    return (
      <div key={spot} ref={ref} className="c3-tag p3-tag" data-tour={b === 'house' ? 'home-house' : undefined} title={level ? levelName(b, level) : undefined} style={{ display: 'none' }}>
        {gain(spot)}
        <div className={`p3-stack ps-tagspot ${b === 'house' ? 'house' : ''} ${level ? '' : 'empty'}`}>
          {plot?.damage?.[b] && !build && <span className="p3-ribbon raid">🔥 {t('home.scene.damaged')}</span>}
          {isNew && !build && <span className="p3-ribbon new">{t('home.scene.new')}</span>}
          {!isNew && waiting > 0 && (
            <span className="p3-ribbon">
              +{waiting} {icon}
            </span>
          )}
          {build && (
            <span className="ps-build p3-build">
              <span className="hp-bar">
                <span style={{ width: `${buildPct(build, now)}%` }} />
              </span>
              <small>🔨 {countdown(build.endsAt - now)}</small>
            </span>
          )}
          <span className="ps-tag">
            {buildingName(b)} <small>{spotLevelText(level, !!build, !!plot)}</small>
          </span>
        </div>
      </div>
    )
  }

  /** A field's or the threshing floor's tag: its build, its ripe crop or how long it still grows, its price before it is bought. */
  const valleyTag = (b: BuildingId) => {
    const ref = (el: HTMLElement | null) => {
      if (el) bridge.labels.set(b, el)
      else bridge.labels.delete(b)
    }
    const level = levels[b]
    const build = plot?.builds.find((x) => x.building === b)
    const crop = b === 'thresh' ? undefined : plot?.crops?.[b as FieldId]
    const ripe = crop && crop.readyAt <= now
    let sub = spotLevelText(level, !!build, !!plot)
    if (plot && !level && !build && b !== 'thresh') {
      const c = checkUpgrade(plot, b)
      sub = c.reqsMet ? t('home.farm.forSale', { n: c.price.toLocaleString(locale) }) : t('home.farm.locked')
    }
    // A bed with a crop shows only the crop; the names come back when nothing grows.
    const named = !crop || !!build
    return (
      <div key={b} ref={ref} className="c3-tag p3-tag" title={level ? levelName(b, level) : undefined} style={{ display: 'none' }}>
        {gain(b)}
        <div className={`p3-stack ps-tagspot p3-valley ${level ? '' : 'empty'}`}>
          {crop && !build && ripe && crop.raid && <span className="p3-ribbon new">{t('home.round.raidTag')}</span>}
          {crop && !build && ripe && !crop.raid && (
            <span className="p3-ribbon">
              +{crop.amount} {MATERIAL_INFO[crop.crop].icon}
            </span>
          )}
          {crop && !build && !ripe && <span className="p3-grow">🌱 {countdown(crop.readyAt - now)}</span>}
          {build && (
            <span className="ps-build p3-build">
              <span className="hp-bar">
                <span style={{ width: `${buildPct(build, now)}%` }} />
              </span>
              <small>🔨 {countdown(build.endsAt - now)}</small>
            </span>
          )}
          {named && (
            <span className="ps-tag">
              {buildingName(b)} <small>{sub}</small>
            </span>
          )}
        </div>
      </div>
    )
  }
  // Someone else's homestead, or your own before the valley opens: only what is there is tagged.
  const valley = VALLEY.filter((b) => levels[b] > 0 || (plot && (plot.levels.house >= 3 || plot.builds.some((x) => x.building === b))))

  return (
    <div
      ref={(el) => {
        box.current = el
        bridge.root = el
      }}
      className={`pz ps p3 ${onSelect ? '' : 'read-only'} ${touring ? 'touring' : ''} ${placing || targets ? 'playing' : ''} ${className ?? ''}`}
      {...pointer}
    >
      <Canvas
        className="c3-canvas"
        shadows={{ type: PCFShadowMap }}
        dpr={dpr}
        frameloop="demand"
        camera={{ fov: PLOT_FOV, near: 1, far: 600, position: [0, 50, 60] }}
        gl={{ antialias: true, powerPreference: 'high-performance', toneMapping: ACESFilmicToneMapping, toneMappingExposure: EXPOSURE }}
        onCreated={onCreated}
      >
        <DprMonitor bridge={bridge} onDecline={() => setDpr(1)} />
        <DevStats />
        <PlotScene3D levels={stableLevels} building={building} labels={labels} actors={actors} bridge={bridge} still={still} idleDays={idleDays} crops={crops} sheep={onSheep ? sheep : undefined} gate={!!plot?.threat && plot.threat.until > now} toys={toys} />
      </Canvas>

      <div className="c3-labels">
        {SPOTS.map(tag)}
        {valley.map(valleyTag)}
      </div>
      {/* Cloud shadows drifting over and birds crossing: CSS on top of the canvas, so they cost no frames of the scene. */}
      <div className="ps-amb p3-amb" aria-hidden="true">
        <span className="ps-cloud mv c1" />
        <span className="ps-cloud mv c2" />
        <span className="ps-birds mv">
          {[0, 1, 2].map((i) => (
            <svg key={i} className="ps-bird" viewBox="0 0 24 10">
              <path d="M1 6 Q6 0 12 6 Q18 0 23 6" fill="none" stroke="#2b1a0e" strokeWidth="1.8" strokeLinecap="round" />
            </svg>
          ))}
        </span>
      </div>
      <div className="c3-labels p3-badges">
        {actors
          .filter((a) => a.badge)
          .map((a) => (
            <span
              key={a.id}
              className="p3-badge"
              ref={(el) => {
                if (el) bridge.badges.set(a.id, el)
                else bridge.badges.delete(a.id)
              }}
              style={{ display: 'none' }}
            >
              <span>{a.badge}</span>
            </span>
          ))}
      </div>
      <SpeechBubble bubble={bubble} bridge={bridge} />
      {targets && (
        <span
          className="p3-arrow"
          aria-hidden="true"
          ref={(el) => {
            bridge.arrow = el
          }}
        >
          <i>➤</i>
        </span>
      )}
      <NavButtons
        bridge={bridge}
        still={still}
        zoom={zoom}
        minDist={PLOT_MIN_DIST}
        startDist={box.current ? plotStartDist(box.current.clientWidth / Math.max(1, box.current.clientHeight)) : 55}
        startPolar={PLOT_START_POLAR}
        turn={false}
        texts={{ north: t('home.scene.north'), northLetter: t('city.map.northLetter'), turnLeft: t('home.scene.turnLeft'), turnRight: t('home.scene.turnRight'), zoomIn: t('home.scene.zoomIn'), zoomOut: t('home.scene.zoomOut') }}
      />
    </div>
  )
}
