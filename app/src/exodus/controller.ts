import { EXODUS_REWARDS } from '@sixtysix/shared'
import { t } from '../i18n'
import { knowsBoost, rememberBoost } from './best'
import type { Locale } from '@sixtysix/shared'
import { bookQuestion } from './books'
import { verseHunt, verseOrder, type VerseHunt } from './memory'
import { autopilot, LANE_W, POWER_SECONDS, Run, TIMED_POWERS, VERSE_WORDS, type Biome, type GateQuestion, type Phase, type RunEvent, type TimedPower } from './sim'

/** Speed lines show from this run speed on (it rises from 15 to 30), and while the world speeds up again after a question. */
const FAST_SPEED = 24
/** A power's bar runs down in this many steps (it is written only when it moves). */
const BAR_STEPS = 500

/**
 * The mutable side of a run on screen, shared by the game (screens/exodus)
 * and the dev lab: the `Run`, the question deck and when to ask, the
 * controls (swipes, keys), pausing, and the HUD elements written from the
 * frame (React only re-renders on a phase change, through `onView`); each is
 * written only when what it shows has changed, and a frame allocates
 * nothing. What is earned flies from the runner into its box in the top bar
 * and is counted when it lands.
 *
 * Called from React through methods only (the React compiler treats the
 * controller as immutable state).
 */

export interface RunView {
  phase: Phase
  question: GateQuestion | null
  /** Set once the run is over. */
  over: { by: 'caught' | 'wrongGate' | 'quit'; q: GateQuestion | null } | null
}

/** The verse being gathered: its pieces, how many are in hand, and (for a moment) that it is whole. */
export interface VerseView extends VerseHunt {
  got: number
  whole: boolean
}

export interface RunResult {
  /** The Daily Run's day, or null for a free run. */
  daily: string | null
  distance: number
  /** How long it took (sent with the result: the server checks the distance is possible). */
  seconds: number
  gates: number
  /** Memory verses gathered whole. */
  verses: number
  xp: number
  coins: number
  /** The run reached the most coins a run can pay. */
  capped: boolean
}

export type HudKey = 'speed' | 'dist' | 'coins' | 'xp' | 'mult' | 'fps' | 'read' | 'answers' | 'hint' | 'coinIcon' | 'flyers' | 'toast' | 'boostHint' | TimedPower

/** How far a finger goes for a swipe, how long it rests between two, and how long it is down for a sprint; shorter is a tap. */
const SWIPE_PX = 26
const SWIPE_REST_MS = 70
const HOLD_MS = 190
const TAP_MS = 220

/** Running seconds between questions (slow motion not counted). */
const ASK_FIRST = 12
const ASK_EVERY: [number, number] = [10, 30]

export class RunController {
  run = new Run()
  /** Paused: the scene draws but nothing moves. */
  paused = false
  /** Lab options. */
  auto = false
  pickWrong = false
  autoAsk = true
  /** Lab: stay in one place instead of following the route (null). */
  biome: Biome | null = null
  private deck: GateQuestion[] = []
  private dealt = 0
  private asked = 0
  private locale: Locale = 'en'
  /** Seeded for the Daily Run (the same questions at the same moments for everyone), else Math.random. */
  private rand: () => number = Math.random
  private hud: Partial<Record<HudKey, HTMLElement | null>> = {}
  /** What each HUD element shows now (the number behind its text), so it is written only when that changes. */
  private wrote: Partial<Record<HudKey, number>> = {}
  /** Asks the scene for a frame now (it draws few while paused). */
  private wake: () => void = () => {}
  private onView: (v: RunView) => void = () => {}
  private onVerse: (v: VerseView) => void = () => {}
  /** The run's verses, in the order they come. */
  private verses: number[] = verseOrder(Math.random)
  private hunts: [now: VerseHunt, next: VerseHunt] | null = null
  private huntFor = -1
  /** The finger (or Shift) is down long enough to sprint. */
  private holdTimer: ReturnType<typeof setTimeout> | undefined
  private boosted = knowsBoost()
  /** The lab's switch: the autopilot sprints. */
  private sprint = false
  private askAt = ASK_FIRST
  private frames = 0
  private fpsAt = 0
  /** What the top bar shows: it counts up as each flyer lands. */
  private shown = { xp: 0, coins: 0 }
  /** What has been sent flying so far. */
  private sent = { xp: 0, coins: 0 }
  private flying = 0
  /** The finger that is down: where its swipe began and which way it went (`dx`, `dy`), once it has counted. */
  private swipe: { x: number; y: number; id: number; at: number; swiped: boolean; lastX: number; lastY: number; movedAt: number; dx: number; dy: number } | null = null
  private settled: Run | null = null

  bind(onView: (v: RunView) => void, onVerse: (v: VerseView) => void = () => {}) {
    this.onView = onView
    this.onVerse = onVerse
  }

  /** The scene hands over how to ask for a frame. */
  onWake(wake: () => void) {
    this.wake = wake
  }

  el(key: HudKey) {
    return (el: HTMLElement | null) => {
      this.hud[key] = el
      // A new element (or the same one after a render: another language, say) is written afresh.
      delete this.wrote[key]
    }
  }

  setDeck(deck: GateQuestion[], locale: Locale, rand: () => number = Math.random) {
    this.deck = deck
    this.dealt = 0
    this.asked = 0
    this.locale = locale
    this.rand = rand
    this.verses = verseOrder(rand)
    this.huntFor = -1
    this.hunts = null
  }

  /** The verse being gathered and the one after it. */
  private hunt(): [now: VerseHunt, next: VerseHunt] {
    const n = this.run.verses
    if (!this.hunts || this.huntFor !== n) {
      this.huntFor = n
      this.hunts = [verseHunt(this.verses[n % this.verses.length], this.locale), verseHunt(this.verses[(n + 1) % this.verses.length], this.locale)]
    }
    return this.hunts
  }

  /** The words on the scroll `k` places ahead. */
  word = (k: number): string => {
    const i = this.run.words + k
    const [now, next] = this.hunt()
    return i < VERSE_WORDS ? now.words[i] : (next.words[i - VERSE_WORDS] ?? '')
  }

  private showVerse(got = this.run.words, whole = false, hunt = this.hunt()[0]) {
    this.onVerse({ ...hunt, got, whole })
  }

  setPaused(paused: boolean) {
    this.paused = paused
    if (paused) this.release()
    this.wake()
  }

  /** Lab only. */
  setOptions(o: { auto: boolean; pickWrong: boolean; autoAsk: boolean; immortal: boolean; sprint?: boolean }) {
    this.auto = o.auto
    this.sprint = o.sprint ?? false
    if (o.auto) this.run.boosting = this.sprint
    this.pickWrong = o.pickWrong
    this.autoAsk = o.autoAsk
    this.run.immortal = o.immortal
  }

  setBiome(b: Biome | null) {
    this.biome = this.run.biome = b
  }

  /** The next question: one in four asks the order of the books, the rest come from the deck (round again if a run outlasts it). */
  ask() {
    if (!this.deck.length) return
    const q = ++this.asked % 4 === 0 ? bookQuestion(this.locale, this.rand) : this.deck[this.dealt++ % this.deck.length]
    this.run.ask(q)
  }

  /** The Daily Run's day (UTC 'YYYY-MM-DD') while one is being run, else null. */
  daily: string | null = null

  setDaily(day: string | null) {
    this.daily = day
  }

  /** What the finished run earned, handed over once (the game pays it; a second call gets null). */
  takeResult(): RunResult | null {
    const r = this.run
    if (r.phase !== 'over' || this.settled === r) return null
    this.settled = r
    return { daily: this.daily, distance: Math.floor(r.dist), seconds: Math.ceil(r.elapsed), gates: r.gatesPassed, verses: r.verses, xp: r.xp, coins: r.coins, capped: r.coins >= EXODUS_REWARDS.runCoinCap }
  }

  /** A fresh run; `seed` fixes the track (the Daily Run). */
  restart(seed = Date.now()) {
    const immortal = this.run.immortal
    this.run = new Run(seed, this.biome)
    this.release()
    this.huntFor = -1
    this.showVerse()
    this.run.immortal = immortal
    this.shown = { xp: 0, coins: 0 }
    this.sent = { xp: 0, coins: 0 }
    this.askAt = ASK_FIRST
    this.paused = false
    this.onView({ phase: 'run', question: null, over: null })
    this.wake()
  }

  quit() {
    this.paused = false
    this.run.quit()
    this.wake()
  }

  /** After each step (the scene calls it). */
  frame = (r: Run, events: RunEvent[], runnerAt: { x: number; y: number }, lean = false) => {
    this.sendFlyers(r, runnerAt)
    for (const e of events) {
      if (e.type === 'word' && e.n + 1 < VERSE_WORDS) this.showVerse(e.n + 1)
      if (e.type === 'verse') this.wholeVerse(r)
      if (e.type === 'power') this.toast(`${t(`exodus.powers.${e.kind}.name`)}: ${t(`exodus.powers.${e.kind}.text`)}`)
      if (e.type === 'shielded') this.toast(t('exodus.powers.shielded'))
      if (e.type !== 'phase') continue
      this.onView({
        phase: e.phase,
        question: e.phase === 'run' ? null : r.question,
        over: e.phase === 'over' && r.endedBy ? { by: r.endedBy, q: r.endedBy === 'wrongGate' ? (r.lastGate?.q ?? null) : null } : null,
      })
    }
    if (this.auto) {
      autopilot(r, this.pickWrong ? 'wrong' : 'right')
      if (this.sprint) r.boosting = true
    }
    if (r.phase === 'run' && this.autoAsk && !r.flying && r.runTime >= this.askAt) {
      const [lo, hi] = ASK_EVERY
      this.askAt = r.runTime + lo + this.rand() * (hi - lo)
      this.ask()
    }
    const h = this.hud
    const w = this.wrote
    // Speed lines at the screen's edges: never while paused or over (the cards), nor on a struggling device.
    const fast = !this.paused && !lean && (r.phase === 'speedup' ? r.timeScale > 0.45 : (r.phase === 'run' || r.phase === 'gates') && r.pace >= FAST_SPEED && r.timeScale > 0.9)
    if (h.speed && w.speed !== +fast) h.speed.classList.toggle('on', (w.speed = +fast) === 1)
    const dist = Math.floor(r.dist)
    if (h.dist && w.dist !== dist) h.dist.textContent = t('exodus.distance', { n: (w.dist = dist) })
    // With nothing in the air, the bar is exact (and never lags behind the run).
    if (this.flying === 0) {
      this.shown.xp = r.xp
      this.shown.coins = r.coins
    }
    const { xp, coins } = this.shown
    if (h.coins && w.coins !== coins) h.coins.textContent = String((w.coins = coins))
    if (h.xp && w.xp !== xp) h.xp.textContent = t('exodus.xp', { n: (w.xp = xp) })
    if (h.hint) h.hint.classList.toggle('on', r.duckHint)
    // "Hold to sprint": until it has been done once.
    if (h.boostHint) h.boostHint.classList.toggle('on', !this.boosted && !this.paused && r.phase === 'run' && r.runTime > 3 && r.runTime < 10)
    if (r.boost > 0.6 && !this.boosted) {
      this.boosted = true
      rememberBoost()
    }
    // The answer over the lane you are in is lit.
    const lane = Math.round(r.player.x / LANE_W) + 1
    if (h.answers && w.answers !== lane) h.answers.dataset.lane = String((w.answers = lane))
    if (h.mult && w.mult !== r.multiplier) h.mult.textContent = `×${(w.mult = r.multiplier)}`
    // The manna and the cloud while they last, their bars running down.
    for (const k of TIMED_POWERS) {
      const el = h[k]
      if (!el) continue
      const left = r.powers[k]
      const step = left === undefined ? -1 : Math.ceil((left / POWER_SECONDS[k]) * BAR_STEPS)
      if (w[k] === step) continue
      w[k] = step
      el.classList.toggle('on', step >= 0)
      if (step >= 0) el.style.setProperty('--left', String(step / BAR_STEPS))
    }
    if (h.read && r.phase === 'read') h.read.style.transform = `scaleX(${Math.max(0, 1 - r.phaseT / r.readFor)})`
    if (h.fps) {
      this.frames++
      const now = performance.now()
      if (now - this.fpsAt > 1000) {
        h.fps.textContent = `${Math.round((this.frames * 1000) / (now - this.fpsAt))} fps`
        this.frames = 0
        this.fpsAt = now
      }
    }
  }

  /** The last words are in hand: the whole verse shows for a moment, then the next one begins. */
  private wholeVerse(r: Run) {
    const done = verseHunt(this.verses[(r.verses - 1) % this.verses.length], this.locale)
    this.showVerse(VERSE_WORDS, true, done)
    clearTimeout(this.verseTimer)
    this.verseTimer = setTimeout(() => {
      if (this.run === r) this.showVerse()
    }, 5000)
  }

  private verseTimer: ReturnType<typeof setTimeout> | undefined

  /** A short banner under the top bar (a power-up taken, the cloud catching you). */
  private toast(text: string) {
    const el = this.hud.toast
    if (!el) return
    el.textContent = text
    el.classList.remove('on')
    void el.offsetWidth
    el.classList.add('on')
    clearTimeout(this.toastTimer)
    this.toastTimer = setTimeout(() => el.classList.remove('on'), 2200)
  }

  private toastTimer: ReturnType<typeof setTimeout> | undefined

  /** Everything earned since the last frame flies from the runner into its box: XP as a light, each coin as a shekel. */
  private sendFlyers(r: Run, from: { x: number; y: number }) {
    const xp = r.xp - this.sent.xp
    const coins = r.coins - this.sent.coins
    this.sent.xp = r.xp
    this.sent.coins = r.coins
    if (xp > 0) this.fly('xp', xp, from, xp >= 100)
    for (let i = 0; i < coins; i++) this.fly('coins', 1, from, false, i * 90)
  }

  private fly(kind: 'xp' | 'coins', value: number, from: { x: number; y: number }, big: boolean, delay = 0) {
    const target = kind === 'xp' ? this.hud.xp : this.hud.coinIcon
    const layer = this.hud.flyers
    if (!target || !layer || this.flying > 30 || matchMedia('(prefers-reduced-motion: reduce)').matches) return
    const box = target.getBoundingClientRect()
    const to = { x: box.left + (kind === 'xp' ? 18 : box.width / 2), y: box.top + box.height / 2 }
    const el = document.createElement('i')
    el.className = `ex-flyer ${kind}${big ? ' big' : ''}`
    layer.appendChild(el)
    this.flying++
    // A little arc: out and up from the runner, then into the box.
    const mid = { x: from.x + (to.x - from.x) * 0.3 + (Math.random() - 0.5) * 60, y: from.y - 60 - Math.random() * 40 }
    const a = el.animate(
      [
        { transform: `translate(${from.x}px, ${from.y}px) scale(0.6)`, opacity: 0 },
        { transform: `translate(${mid.x}px, ${mid.y}px) scale(${big ? 1.6 : 1.1})`, opacity: 1, offset: 0.35 },
        { transform: `translate(${to.x}px, ${to.y}px) scale(0.7)`, opacity: 1 },
      ],
      { duration: big ? 850 : 600, delay, easing: 'cubic-bezier(0.5, 0, 0.75, 0.6)', fill: 'backwards' },
    )
    a.onfinish = a.oncancel = () => {
      el.remove()
      this.flying--
      this.shown[kind] += value
      const pill = kind === 'xp' ? this.hud.xp : this.hud.coins?.parentElement
      pill?.classList.remove('bump')
      void pill?.offsetWidth
      pill?.classList.add('bump')
    }
  }

  // ── controls ───────────────────────────────────────────────────────────

  key = (e: KeyboardEvent) => {
    if (this.paused) return
    const r = this.run
    if (e.key === 'ArrowLeft' || e.key === 'a') r.move(-1)
    else if (e.key === 'ArrowRight' || e.key === 'd') r.move(1)
    else if (e.key === 'ArrowUp' || e.key === 'w' || e.key === ' ') {
      if (!e.repeat) r.jump()
    } else if (e.key === 'ArrowDown' || e.key === 's') r.roll()
    else if (e.key === 'Shift') r.boosting = true
    else if (e.key === 'Enter') r.ready()
    else return
    e.preventDefault()
  }
  keyUp = (e: KeyboardEvent) => {
    if (e.key === 'Shift') this.run.boosting = false
  }

  /**
   * A finger down: a swipe steers (as many as you like without lifting it),
   * held still it sprints until it is lifted. A quick tap in the air is the
   * double jump.
   */
  down = (e: React.PointerEvent) => {
    if (this.swipe) return
    this.swipe = { x: e.clientX, y: e.clientY, id: e.pointerId, at: performance.now(), swiped: false, lastX: e.clientX, lastY: e.clientY, movedAt: 0, dx: 0, dy: 0 }
    // (The finger may slide off over a button or the screen's edge: it is still down.)
    e.currentTarget.setPointerCapture?.(e.pointerId)
    this.holdSoon()
  }
  up = (e: React.PointerEvent) => {
    const s = this.swipe
    if (!s || s.id !== e.pointerId) return
    if (!s.swiped && performance.now() - s.at < TAP_MS && !this.paused && this.run.player.airborne) this.run.jump()
    this.release()
  }
  /** The system took the finger away (a call, a gesture of its own): nothing is held any more. */
  cancel = (e: React.PointerEvent) => {
    if (this.swipe?.id === e.pointerId) this.release()
  }
  move = (e: React.PointerEvent) => {
    const s = this.swipe
    if (!s || s.id !== e.pointerId || this.paused) return
    const now = performance.now()
    const stepX = e.clientX - s.lastX
    const stepY = e.clientY - s.lastY
    s.lastX = e.clientX
    s.lastY = e.clientY
    if (s.dx || s.dy) {
      // The rest of a swipe that has already counted: the next one starts once the finger rests or turns.
      const on = stepX * s.dx + stepY * s.dy
      if (now - s.movedAt < SWIPE_REST_MS && on >= 0) return void (Math.hypot(stepX, stepY) > 1.5 && (s.movedAt = now))
      s.dx = s.dy = 0
      s.x = e.clientX - stepX
      s.y = e.clientY - stepY
    }
    const dx = e.clientX - s.x
    const dy = e.clientY - s.y
    if (Math.hypot(dx, dy) < SWIPE_PX) return
    if (Math.abs(dx) > Math.abs(dy)) {
      s.dx = Math.sign(dx)
      this.run.move(dx > 0 ? 1 : -1)
    } else {
      s.dy = Math.sign(dy)
      if (dy < 0) this.run.jump()
      else this.run.roll()
    }
    s.swiped = true
    s.movedAt = now
    if (!this.run.boosting) this.holdSoon()
  }

  /** Still down in a moment: sprint. */
  private holdSoon() {
    clearTimeout(this.holdTimer)
    this.holdTimer = setTimeout(() => {
      if (this.swipe && !this.paused) this.run.boosting = true
    }, HOLD_MS)
  }

  /** Nothing is held down: also when the run is paused, and when the window loses the keys. */
  release = () => {
    clearTimeout(this.holdTimer)
    this.swipe = null
    this.run.boosting = false
  }
}
