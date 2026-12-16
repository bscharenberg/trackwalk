/**
 * growth-signals.mjs
 * Trackwalk — the only numbers the weekly growth brief is allowed to use.
 *
 * The `growth` agent has no shell (it reads feed-derived signals, so it must not be able to run
 * commands; same reasoning as curator.md). This script runs first, in the routine, and hands it
 * computed facts. Deterministic, no network, no dependencies.
 *
 * Output (JSON on stdout):
 *   calendar   next round + days to it, or the off-season state
 *   venues     for each upcoming venue (or, off-season, each venue of the latest season):
 *              finals winners by year since 2009, distinct winners, closest/biggest winning margin
 *   topics     COUNTS of keywords in this week's feed titles. Never the titles themselves:
 *              feed text is untrusted and stays out of the agent's context.
 *
 * Usage: node scripts/growth-signals.mjs [--today=YYYY-MM-DD]
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const read = p => JSON.parse(fs.readFileSync(path.join(ROOT, p), 'utf8'))
const arg = process.argv.find(a => a.startsWith('--today='))
const today = arg ? arg.slice(8) : new Date().toISOString().slice(0, 10)
const DAY = 864e5

// Same place, renamed: Vallnord is the bike park at Pal Arinsal, Andorra.
const VENUE_ALIAS = { Vallnord: 'Pal Arinsal' }
const venueKey = v => VENUE_ALIAS[v] || v

// ─── All rounds, 2009 → current ────────────────────────────────────────────────
const index = read('public/results/index.json')
const rounds = []
for (const { year } of index.seasons) {
  for (const r of read(`public/results/${year}.json`).rounds) rounds.push({ ...r, year: Number(year) })
}

const secs = t => {
  const m = /^(?:(\d+):)?(\d+(?:\.\d+)?)$/.exec(String(t || '').trim())
  return m ? Number(m[1] || 0) * 60 + Number(m[2]) : null
}

function finalsTop(round, gender) {
  const s = round.sessions?.[`finals-${gender}`]
  const rows = Array.isArray(s) ? s : s?.results || []
  const p1 = rows.find(r => r.rank === 1)
  const p2 = rows.find(r => r.rank === 2)
  if (!p1) return null
  const a = secs(p1.time), b = secs(p2?.time)
  return {
    winner: p1.name, nat: p1.nat,
    marginSec: a != null && b != null ? Number((b - a).toFixed(3)) : null,
    second: p2?.name || null,
  }
}

function venueHistory(venue) {
  const rs = rounds.filter(r => venueKey(r.venue) === venue).sort((a, b) => a.date.localeCompare(b.date))
  const out = { venue, aliases: Object.keys(VENUE_ALIAS).filter(k => VENUE_ALIAS[k] === venue), visits: rs.length }
  for (const g of ['men', 'women']) {
    const list = rs.map(r => ({ year: r.year, eventType: r.eventType, ...finalsTop(r, g) })).filter(x => x.winner)
    const withMargin = list.filter(x => x.marginSec != null)
    out[g] = {
      winners: list,
      distinctWinners: new Set(list.map(x => x.winner)).size,
      closest: withMargin.length ? withMargin.reduce((a, b) => (b.marginSec < a.marginSec ? b : a)) : null,
      biggest: withMargin.length ? withMargin.reduce((a, b) => (b.marginSec > a.marginSec ? b : a)) : null,
    }
  }
  return out
}

// ─── Calendar ─────────────────────────────────────────────────────────────────
const cal = read('public/calendar.json')
const upcoming = cal.rounds.filter(r => r.date >= today).sort((a, b) => a.date.localeCompare(b.date))
const next = upcoming[0] || null
const calendar = {
  today,
  calendarYear: cal.year,
  next: next && { name: next.name, date: next.date, round: next.round, daysAway: Math.round((Date.parse(next.date) - Date.parse(today)) / DAY) },
  offSeason: !next,
  note: next ? null : `No upcoming rounds in calendar.json (year ${cal.year}). Venue history below covers the ${cal.year} venues until the season rollover (PBI 73) lands.`,
}
const venueList = (next ? upcoming.slice(0, 2) : cal.rounds).map(r => venueKey(r.name))

// ─── Topic counts from the feed (counts only) ─────────────────────────────────
const cache = read('public/cache.json')
const titles = Object.values(cache.categories).flatMap(c => (c.items || c)).map(i => String(i.title || '').toLowerCase())
const KEYWORDS = {
  'team change': ['joins', 'signs', 'parts ways', 'leaves', 'new team', 'team rumor', 'rumors', 'announces'],
  'season wrap': ['wrap', 'wrapped', 'season review', 'best of 2026', 'year in review'],
  'calendar': ['calendar', 'schedule', '2027'],
  hardline: ['hardline'],
  'bike tech': ['tested', 'review', 'prototype', 'patent', 'first ride'],
  'race footage': ['raw', 'highlights', 'winning run', 'pov'],
}
const topics = Object.fromEntries(Object.entries(KEYWORDS).map(([k, terms]) =>
  [k, titles.filter(t => terms.some(w => t.includes(w))).length]))
const lastSeason = rounds.filter(r => r.year === Number(index.current))
const riderMentions = {}
for (const r of lastSeason) for (const g of ['men', 'women']) {
  const w = finalsTop(r, g)?.winner
  if (!w) continue
  const surname = w.split(' ').slice(-1)[0].toLowerCase()
  riderMentions[w] = titles.filter(t => t.includes(surname)).length
}

console.log(JSON.stringify({
  generatedAt: new Date().toISOString(),
  source: 'public/results/*.json, public/calendar.json, public/cache.json (counts only)',
  coverage: `Results ${index.seasons[0].year}–${index.current}. Any superlative must say "since ${index.seasons[0].year}".`,
  calendar,
  venues: venueList.filter((v, i) => venueList.indexOf(v) === i).map(venueHistory),
  topics: { feedItems: titles.length, keywordCounts: topics, winnerMentionsThisMonth: riderMentions },
}, null, 2))
