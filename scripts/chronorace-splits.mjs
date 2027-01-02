/**
 * chronorace-splits.mjs: save split times from ChronoRace's live downhill feed.
 *
 * The results endpoint that chronorace-fetcher.mjs reads has no splits. They are only in
 * live/DHI/situation/{competitionId}, which does not keep every round, so save them early.
 *
 *   node scripts/chronorace-splits.mjs <year> [--dry] [--auto]
 *
 * --auto is for the race-weekend job, which polls every 10 minutes. It looks only at events that
 * ended in the last week or are on now, skips sessions already on file, and waits until noon UTC
 * the day after a session, so a half-run session is never saved. To pick up a later correction,
 * run it by hand without --auto.
 *
 * Writes public/splits/<year>.json: { rounds: { slug: { sessionKey: [row] } } }, elite only.
 *   row = { rank, bib, uciId, name, speed, splits: [{ time, rank }] }
 * The last split is the finish. rank inside a split is worked out here from the times.
 * A session already on file is only replaced by one with at least as many split times, so a
 * feed that has gone empty can't wipe what was saved.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { api, GENDER, sessionKey, resolveVenue } from './chronorace-fetcher.mjs'
import { canonName } from './lib/canon.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const sleep = ms => new Promise(r => setTimeout(r, ms))

// Swagger and the live payload disagree on capitals (raceNr / RaceNr), so ignore case.
const get = (o, key) => o?.[Object.keys(o).find(k => k.toLowerCase() === key.toLowerCase())]

// "00:03:27.9240000" → 207924
export function toMs(t) {
  const m = /^(\d+):(\d+):(\d+)(?:\.(\d{1,7}))?$/.exec(String(t || ''))
  return m ? ((+m[1] * 60 + +m[2]) * 60 + +m[3]) * 1000 + Math.round(Number(`0.${m[4] || 0}`) * 1000) : null
}
export const clock = ms => `${Math.floor(ms / 60000)}:${((ms % 60000) / 1000).toFixed(3).padStart(6, '0')}`

export function mapSession(payload) {
  const riders = new Map(Object.values(get(payload, 'Riders') || {}).map(r => [String(get(r, 'RaceNr')), r]))
  const rows = (get(payload, 'Results') || []).map(res => {
    const bib = String(get(res, 'RaceNr'))
    const r = riders.get(bib)
    const uciId = String(get(r, 'UciRiderId') || '')
    const given = get(r, 'FirstName') || get(r, 'GivenName') || ''
    const family = get(r, 'LastName') || get(r, 'FamilyName') || ''
    const rank = Number(get(res, 'Rank') ?? get(res, 'Position')) || null
    return {
      rank,
      bib,
      uciId: /^\d{10,11}$/.test(uciId) ? uciId : null,
      name: r ? canonName(`${given} ${family}`).name : null,
      status: String(get(res, 'Status') ?? ''),
      speed: Number(get(res, 'Speed')) ? Number(Number(get(res, 'Speed')).toFixed(3)) : null,
      ms: (get(res, 'Times') || []).map(t => toMs(get(t, 'RaceTime')) || null),
    }
  })
  const points = Math.max(0, ...rows.map(r => r.ms.length))
  const order = Array.from({ length: points }, (_, i) => rows.map(r => r.ms[i]).filter(Boolean).sort((a, b) => a - b))
  return rows
    .sort((a, b) => (a.rank ?? 999) - (b.rank ?? 999))
    .map(({ ms, ...r }) => ({ ...r, splits: ms.map((t, i) => (t ? { time: clock(t), rank: order[i].indexOf(t) + 1 } : null)) }))
}

const filled = rows => (rows || []).reduce((n, r) => n + r.splits.filter(Boolean).length, 0)

const DAY = 86400000
const dayOf = d => Date.parse(`${String(d).slice(0, 10)}T00:00:00Z`)
export const isCurrent = (ev, now) => dayOf(ev.StartDate) <= now && now < dayOf(ev.EndDate) + 7 * DAY
export const isSettled = (comp, now) => now >= dayOf(comp.Date) + 1.5 * DAY

async function main() {
  const auto = process.argv.includes('--auto')
  const year = process.argv[2]
  if (!/^\d{4}$/.test(year || '')) { console.error('Usage: node scripts/chronorace-splits.mjs <year> [--dry]'); process.exit(1) }
  const out = path.join(ROOT, 'public', 'splits', `${year}.json`)
  const stored = fs.existsSync(out) ? JSON.parse(fs.readFileSync(out, 'utf8')) : { year, source: 'chronorace', rounds: {} }
  const before = JSON.stringify(stored)

  const events = (await api(`/discovery/event-list?season=${year}`)) || []
  for (const ev of events.filter(e => e.Disciplines?.includes('DHI') && (!auto || isCurrent(e, Date.now())))) {
    const slug = `${resolveVenue(ev).slug}-${year}`
    let comps
    try { comps = (await api(`/discovery/competition-list/${ev.EventId}`)) || [] }
    catch (err) { console.log(`✗ ${slug} ${ev.EventId}: ${err.message}`); continue }
    for (const c of comps.filter(c => c.Discipline === 'DHI' && GENDER[c.CategoryCode])) {
      const key = sessionKey(c.Phase, c.PhaseName, GENDER[c.CategoryCode])
      if (!key) continue
      if (auto && (stored.rounds[slug]?.[key] || !isSettled(c, Date.now()))) continue
      await sleep(300)
      let rows
      try { rows = mapSession(await api(`/live/DHI/situation/${c.CompetitionId}`)) }
      catch (err) { console.log(`✗ ${slug} ${key}: ${err.message}`); continue }
      const have = filled(stored.rounds[slug]?.[key])
      const n = filled(rows)
      const keep = n > 0 && n >= have
      console.log(`${n ? '✓' : '–'} ${slug} ${key}: ${rows.length} riders, ${n} split times${keep ? '' : ' (not stored)'}`)
      if (keep) (stored.rounds[slug] ??= {})[key] = rows
    }
  }
  if (process.argv.includes('--dry') || JSON.stringify(stored) === before) return
  fs.mkdirSync(path.dirname(out), { recursive: true })
  // One rider per line, so a change to one result is a one-line diff.
  const body = JSON.stringify(stored).replace(/\{"rank":(\d+|null),"bib"/g, '\n$&')
  fs.writeFileSync(out, body + '\n')
}

if (process.argv[1] === fileURLToPath(import.meta.url)) main().catch(e => { console.error('💥', e.message); process.exit(1) })
