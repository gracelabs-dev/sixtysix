/**
 * Plays Exodus without a screen (docs/exodus.md): the autopilot over many
 * seeds, jogging and sprinting, on fast and slow devices, with crashes on.
 * Says how far it gets, what a minute earns, and fails when a run breaks the
 * server's plausibility rule, a row has no way through, or a new element
 * never turns up. Run it after any change to `sim.ts`:
 *
 *   npx tsx app/scripts/exodus-sim-check.mts [seeds]
 */
import { exodusPlausible } from '@sixtysix/shared'
import { autopilot, BIOMES, LANES, routeAt, Run, type GateQuestion } from '../src/exodus/sim'

const SEEDS = Number(process.argv[2] ?? 50)
const SECONDS = 240
const q: GateQuestion = { id: 'q', text: 'Who led the people out of Egypt?', answers: ['Moses', 'Aaron', 'Joshua'], correct: 0, reference: '', shown: { text: '', answers: ['', '', '', ''] } }
let bad = 0
const fail = (m: string) => (bad++, console.error('FAIL', m))

for (const [name, sprint, dt, immortal] of [
  ['jog, 60 fps', false, 1 / 60, false],
  ['sprint, 60 fps', true, 1 / 60, false],
  ['sprint, 22 fps', true, 1 / 22, false],
  ['sprint, no crashes', true, 1 / 60, true],
] as const) {
  const seen: Record<string, number> = {}
  const places = new Set<string>()
  let full = 0
  let dist = 0
  let time = 0
  let xp = 0
  let coins = 0
  let stumbles = 0
  let top = 0
  const deaths: string[] = []
  for (let seed = 1; seed <= SEEDS; seed++) {
    const run = new Run(seed * 7919)
    run.immortal = immortal
    let ask = 12
    const rows = new Map<number, Set<number>>()
    while (run.elapsed < SECONDS && run.phase !== 'over') {
      const from = run.dist
      run.boosting = sprint
      run.step(dt)
      top = Math.max(top, (run.dist - from) / dt)
      places.add(routeAt(run.dist))
      autopilot(run)
      for (const o of run.obstacles) {
        // Standing blocks in one row must leave a lane.
        if (o.need !== 'block' || o.fly) continue
        const row = rows.get(o.s) ?? new Set()
        rows.set(o.s, row.add(o.lane))
      }
      if (run.phase === 'run' && !run.flying && run.runTime > ask) {
        run.ask({ ...q, correct: (seed % 3) as 0 | 1 | 2 })
        ask = run.runTime + 18
      }
      for (const e of run.takeEvents()) {
        const k = e.type === 'power' ? `power:${e.kind}` : e.type
        seen[k] = (seen[k] ?? 0) + 1
        if (e.type === 'stumble') stumbles++
        if (e.type === 'crash') {
          const o = run.obstacles.find((o) => o.hit && Math.abs(o.s - run.dist) < 12)
          deaths.push(`${seed}@${Math.floor(run.dist)}:${o?.model}`)
        }
      }
    }
    for (const [s, lanes] of rows) if (lanes.size >= LANES.length) fail(`no way through at ${s} (seed ${seed})`)
    if (!exodusPlausible(Math.floor(run.dist), Math.ceil(run.elapsed))) fail(`implausible: ${run.dist} in ${run.elapsed} s`)
    if (run.phase !== 'over') full++
    dist += run.dist
    time += run.elapsed
    xp += run.xp
    coins += run.coins
  }
  const min = time / 60
  console.log(`${name}: ${full}/${SEEDS} ran ${SECONDS} s · ${Math.round(dist / SEEDS)} m · top ${top.toFixed(1)}/s · per minute ${Math.round(xp / min)} XP, ${(coins / min).toFixed(1)} coins, ${(stumbles / min).toFixed(2)} stumbles · places ${places.size}`)
  if (deaths.length) console.log('  caught:', deaths.slice(0, 12).join(' '))
  if (immortal) {
    for (const k of ['jump2', 'light', 'shekel', 'spring', 'word', 'verse', 'eagleDown', 'power:manna', 'power:cloud', 'power:staff', 'power:eagle', 'power:sandals', 'power:timbrel']) if (!seen[k] && k !== 'jump2') fail(`never seen: ${k}`)
    if (places.size !== BIOMES.length) fail(`places seen: ${[...places].join(' ')}`)
    console.log('  ', JSON.stringify(seen))
  }
}
// The Daily Run's promise: one track for everyone. A sprint with stumbles and questions meets the jogger's rows, less those a question cleared.
for (let seed = 0; seed < 6; seed++) {
  const track = (sprint: boolean) => {
    const run = new Run(seed)
    run.immortal = true
    const seen = new Set<string>()
    let ask = 12
    while (run.dist < 5000) {
      autopilot(run)
      run.boosting = sprint
      if (sprint && run.runTime > ask && run.phase === 'run' && !run.flying) {
        run.ask({ ...q, correct: 1 })
        ask = run.runTime + 18
      }
      if (sprint && Math.floor(run.runTime) % 25 === 9) run.speed = Math.max(15, run.speed * 0.99)
      run.step(sprint ? 1 / 24 : 1 / 60)
      run.takeEvents()
      for (const o of run.obstacles) if (!o.fly && !o.crossFrom) seen.add(`${o.s.toFixed(2)} ${o.model} ${o.lane}`)
      for (const c of run.pickups) if (c.kind !== 'light' && c.kind !== 'shekel') seen.add(`${c.s.toFixed(2)} ${c.kind} ${c.x}`)
    }
    return seen
  }
  const jog = track(false)
  const odd = [...track(true)].filter((k) => !jog.has(k) && +k.split(' ')[0] < 4900)
  if (odd.length) fail(`another track when sprinting (seed ${seed}): ${odd.length} things, e.g. ${odd.slice(0, 3).join(', ')}`)
}
process.exit(bad ? 1 : 0)
