/**
 * results-fetcher.mjs
 * Trackwalk — fetches UCI DHI race results from the UCI MTB World Series JSON API
 *
 * POST /api/race-results returns clean JSON — no PDFs, no Worker, no auth needed.
 * Works server-to-server from GitHub Actions without cookies.
 *
 * Run: node scripts/results-fetcher.mjs <venue-slug>
 * Example: node scripts/results-fetcher.mjs loudenvielle-2026
 */

import fs   from 'fs'
import path from 'path'
import { fileURLToPath, pathToFileURL } from 'url'

const __dirname   = path.dirname(fileURLToPath(import.meta.url))
const OUTPUT_PATH = path.join(__dirname, '..', 'public', 'results.json')
const UCI_API     = 'https://www.ucimtbworldseries.com/api/race-results'

// ─── Calendar ─────────────────────────────────────────────────────────────────
// uciVenue: the venue identifier used in the UCI API slug.
// Differs from our venue slug in two cases (South Korea).

// date = finals date. One list per season in CALENDARS; CALENDAR is the current one.
// Exported so scripts/build-calendar.mjs can emit public/calendar.json from it. The app's
// "next round" countdown reads that file, and the race-day workflows gate on it through
// scripts/round-for-date.mjs, so the countdown, the fetcher and the workflows can never
// disagree about when a round is — see docs/punchlist.md "2026 round dates disagree across sources".
//
// SEASON ROLLOVER: add next year's list to CALENDARS. Nothing else needs a date edited.
const CALENDAR_2026 = [
  { slug: 'race-of-south-korea-2026', uciVenue: 'mona-yongpyong', name: 'Mona YongPyong', date: '2026-05-02', round: 1 },
  { slug: 'loudenvielle-2026',        uciVenue: 'loudenvielle',    name: 'Loudenvielle',   date: '2026-05-28', round: 2 },
  { slug: 'leogang-2026',             uciVenue: 'leogang',         name: 'Leogang',        date: '2026-06-13', round: 3 },
  { slug: 'lenzerheide-2026',         uciVenue: 'lenzerheide',     name: 'Lenzerheide',    date: '2026-06-20', round: 4 },
  { slug: 'la-thuile-2026',           uciVenue: 'la-thuile',       name: 'La Thuile',      date: '2026-07-04', round: 5 },
  { slug: 'pal-arinsal-2026',         uciVenue: 'pal-arinsal-andorra', name: 'Pal Arinsal', date: '2026-07-11', round: 6 },
  { slug: 'les-gets-2026',            uciVenue: 'les-gets',        name: 'Les Gets',       date: '2026-08-22', round: 7 },
  { slug: 'val-di-sole-2026',         uciVenue: 'val-di-sole',     name: 'Val di Sole',    date: '2026-08-29', round: 8 },
  { slug: 'whistler-2026',            uciVenue: 'whistler',        name: 'Whistler',       date: '2026-09-27', round: 9 },
  { slug: 'lake-placid-2026',         uciVenue: 'lake-placid',     name: 'Lake Placid',    date: '2026-10-04', round: 10 },
]

// 2027 WHOOP UCI MTB World Series, DH rounds only (announced 2026-10-31; ucimtbworldseries.com
// "WHOOP UCI Mountain Bike World Series confirms 2027 calendar"). 8 DH rounds; Nové Město (May)
// and Soldier Hollow (Sep) are XC-only. Round numbers are DH-only, 1–8.
// uciVenue values are carried over from 2026 and UNVERIFIED for 2027: the UCI publishes event
// slugs nearer the race. preflight.yml checks each round two weeks out and opens an issue if a
// slug 404s.
// World Championships: Les Gets, part of the 2027 UCI Cycling World Championships (Haute-Savoie
// Mont-Blanc). UCI calendar: DH medal days Aug 27–28; date below is the later one, so the
// race-day window (finals − 3 … + 2) covers Aug 25–30. Les Gets ALSO hosts R3 in June, so the
// Worlds slug carries `-wch-` (DataRide's convention) and must never collapse to les-gets-2027.
// Worlds results come from Tissot, not the UCI World Series API: fetchResults() skips them.
const CALENDAR_2027 = [
  { slug: 'loudenvielle-2027',  uciVenue: 'loudenvielle',        name: 'Loudenvielle', date: '2027-05-30', round: 1 },
  { slug: 'leogang-2027',       uciVenue: 'leogang',             name: 'Leogang',      date: '2027-06-13', round: 2 },
  { slug: 'les-gets-2027',      uciVenue: 'les-gets',            name: 'Les Gets',     date: '2027-06-20', round: 3 },
  { slug: 'la-thuile-2027',     uciVenue: 'la-thuile',           name: 'La Thuile',    date: '2027-07-04', round: 4 },
  { slug: 'pal-arinsal-2027',   uciVenue: 'pal-arinsal-andorra', name: 'Pal Arinsal',  date: '2027-07-11', round: 5 },
  { slug: 'lenzerheide-2027',   uciVenue: 'lenzerheide',         name: 'Lenzerheide',  date: '2027-08-22', round: 6 },
  { slug: 'les-gets-wch-2027',  uciVenue: null,                  name: 'Les Gets',     date: '2027-08-28', round: 7, eventType: 'world-championship' },
  { slug: 'val-di-sole-2027',   uciVenue: 'val-di-sole',         name: 'Val di Sole',  date: '2027-09-12', round: 8 },
  { slug: 'whistler-2027',      uciVenue: 'whistler',            name: 'Whistler',     date: '2027-10-03', round: 9 },
]

export const CALENDARS = { 2026: CALENDAR_2026, 2027: CALENDAR_2027 }
const CURRENT_YEAR = Math.max(...Object.keys(CALENDARS).map(Number))
export const CALENDAR = CALENDARS[CURRENT_YEAR]
const ALL_ROUNDS = Object.values(CALENDARS).flat()

// ─── Sessions ─────────────────────────────────────────────────────────────────
// Maps our internal session key → UCI API slug suffix.
// Elite only — juniors are out of scope for Trackwalk.
// Qualifiers are fetched opportunistically; they may not exist for all rounds.

const SESSIONS = [
  { key: 'finals-men',         suffix: 'men-elite-dhi-finals' },
  { key: 'finals-women',       suffix: 'women-elite-dhi-finals' },
  { key: 'qualifying-1-men',   suffix: 'men-elite-dhi-qualifiers-1' },
  { key: 'qualifying-1-women', suffix: 'women-elite-dhi-qualifiers-1' },
  { key: 'qualifying-2-men',   suffix: 'men-elite-dhi-qualifiers-2' },
  { key: 'qualifying-2-women', suffix: 'women-elite-dhi-qualifiers-2' },
]

// ─── Helpers ──────────────────────────────────────────────────────────────────

// Some names arrive with ALL-CAPS words (e.g. "Thibaut DAPRELA").
// Normalise to title case.
function normalizeName(name) {
  return (name || '').split(' ').map(word =>
    word.length > 1 && word === word.toUpperCase()
      ? word[0] + word.slice(1).toLowerCase()
      : word
  ).join(' ')
}

async function fetchSession(uciSlug) {
  try {
    const res = await fetch(UCI_API, {
      method:  'POST',
      headers: { 'Content-Type': 'application/json' },
      body:    JSON.stringify({ slug: uciSlug }),
    })
    if (!res.ok) {
      if (process.env.DEBUG_RESULTS) console.log(`\n  [debug] ${uciSlug} → HTTP ${res.status}`)
      return null
    }

    const data = await res.json()
    if (data.error || !Array.isArray(data.results) || data.results.length === 0) {
      if (process.env.DEBUG_RESULTS) console.log(`\n  [debug] ${uciSlug} → ${JSON.stringify(data).slice(0, 300)}`)
      return null
    }

    // Keep non-finishers. The UCI API returns DNF/DNS/DSQ riders with a STRING
    // resultPosition (e.g. "DNF", "DNS") and the same marker in resultTime; finishers
    // have a numeric resultPosition. We keep them (flagged, no rank/time) so a crash in
    // a final still shows on Trackwalk and in that rider's history — matching the
    // historical DataRide data and the UI's red DNF badges. API order is finishers
    // first, then non-finishers, so downstream podium slicing is unaffected.
    const mapStatus = pos => {
      const s = String(pos || '').trim().toUpperCase()
      if (s === 'DNS') return 'dns'
      if (s === 'DSQ' || s === 'DQ') return 'dsq'
      return 'dnf'   // DNF or any other non-numeric marker
    }
    const riders = data.results.map(r => {
      const numeric = typeof r.resultPosition === 'number'
      const status  = numeric ? null : mapStatus(r.resultPosition)
      return {
        rank:   numeric ? r.resultPosition : null,
        name:   normalizeName(r.riderName),
        nat:    r.riderNationality   || null,
        team:   r.riderTeamName      || null,
        time:   numeric ? (r.resultTime || null) : null,
        gap:    numeric ? (r.resultGap  || null) : null,
        points: typeof r.totalRacePoints === 'number' ? r.totalRacePoints : null,
        ...(status && { [status]: true }),
      }
    })
    if (!riders.length) return null

    return riders
  } catch (err) {
    if (process.env.DEBUG_RESULTS) console.log(`\n  [debug] ${uciSlug} → threw: ${err.message}`)
    return null
  }
}

// ─── Main ─────────────────────────────────────────────────────────────────────

async function fetchResults(venueSlug) {
  const round = ALL_ROUNDS.find(r => r.slug === venueSlug)
  if (!round) throw new Error(`Unknown venue slug: ${venueSlug}\n\nValid slugs:\n${ALL_ROUNDS.map(r => '  ' + r.slug).join('\n')}`)

  // World Championships aren't in the UCI World Series API, and asking it for "<year>-<venue>"
  // at a venue that also hosted a World Cup that year (Les Gets 2027) would return the World
  // Cup's results and store them as the Worlds. Tissot covers Worlds; skip here.
  if (round.eventType === 'world-championship') {
    console.log(`\n⏭  ${round.name} ${round.slug} is a World Championships round — Tissot fetches it, not this API.`)
    return null
  }

  console.log(`\n🏁 Fetching results for: ${round.name} (${venueSlug})\n`)

  const year     = round.date.slice(0, 4)
  const sessions = {}

  for (const session of SESSIONS) {
    const uciSlug = `${year}-${round.uciVenue}-${session.suffix}`
    process.stdout.write(`  ${session.key.padEnd(20)} `)
    const results = await fetchSession(uciSlug)
    if (!results) {
      console.log('—')
    } else {
      console.log(`${results.length} riders`)
      sessions[session.key] = results
    }
    await new Promise(r => setTimeout(r, 300))
  }

  const sessionCount = Object.keys(sessions).length
  console.log(`\n  ${sessionCount} sessions fetched`)

  return {
    venue:     round.name,
    slug:      venueSlug,
    date:      round.date,
    round:     round.round,
    fetchedAt: new Date().toISOString(),
    sessions,
  }
}

async function main() {
  // First non-flag arg is the venue slug; --force re-writes a round even if both
  // elite finals are already stored (used to backfill non-finishers into past rounds).
  const venueSlug = process.argv.slice(2).find(a => !a.startsWith('--'))
  const force     = process.argv.includes('--force')

  if (!venueSlug) {
    console.log('Usage: node scripts/results-fetcher.mjs <venue-slug>\n')
    console.log('Venues:')
    ALL_ROUNDS.forEach(v => console.log(`  ${v.slug.padEnd(30)} ${v.name}  (${v.date})`))
    process.exit(0)
  }

  try {
    const result = await fetchResults(venueSlug)
    if (!result) process.exit(0)   // World Championships round: Tissot's job, nothing to write

    // The season this round belongs to. Was hardcoded to '2026', which would have written
    // every 2027 round into the 2026 season.
    const season = String(result.date).slice(0, 4)

    // Load existing results.json
    let existing = { lastUpdated: '', seasons: {} }
    if (fs.existsSync(OUTPUT_PATH)) {
      const raw = JSON.parse(fs.readFileSync(OUTPUT_PATH, 'utf8'))
      existing  = raw.seasons ? raw : { lastUpdated: '', seasons: { '2026': { rounds: raw.rounds || [] } } }
    }

    if (!existing.seasons[season]) existing.seasons[season] = { rounds: [] }
    const rounds = existing.seasons[season].rounds
    const idx    = rounds.findIndex(r => r.slug === venueSlug)
    const existingRound = idx >= 0 ? rounds[idx] : null

    // Guard: round is complete only once BOTH elite finals are present.
    // Keying on finals-men alone would lock out a later finals-women fetch when the
    // women's results are posted a few minutes after the men's. Once both exist we
    // can safely stop re-writing on the 30-min polling runs.
    const haveBothFinals = obj =>
      obj?.sessions?.['finals-men']?.length > 0 && obj?.sessions?.['finals-women']?.length > 0
    if (!force && haveBothFinals(existingRound) && haveBothFinals(result)) {
      console.log(`\n✅ Both elite finals already present for ${venueSlug} — no changes to write. (use --force to re-write)`)
      process.exit(0)
    }

    // Guard: a fetch that returned no sessions at all (e.g. a race-morning poll before
    // any results are posted) must never create an empty round or bump lastUpdated —
    // that just churns a commit every 30 min all race day. Bail before any write.
    if (Object.keys(result.sessions).length === 0) {
      console.log('\n⚠️  0 sessions fetched — nothing to write yet.')
      process.exit(0)
    }

    // Merge sessions by key rather than replacing the round wholesale — a session
    // fetched earlier from a different source (e.g. a manual live-timing pull ahead
    // of finals) must survive a later fetch that doesn't happen to return that key.
    if (idx >= 0) {
      rounds[idx] = { ...rounds[idx], ...result, sessions: { ...rounds[idx].sessions, ...result.sessions } }
    } else {
      rounds.push(result)
      rounds.sort((a, b) => a.round - b.round)
    }
    existing.lastUpdated = new Date().toISOString()

    const publicDir = path.join(__dirname, '..', 'public')
    if (!fs.existsSync(publicDir)) fs.mkdirSync(publicDir, { recursive: true })
    fs.writeFileSync(OUTPUT_PATH, JSON.stringify(existing, null, 2))

    console.log(`\n✅ Wrote ${OUTPUT_PATH}`)
    console.log(`   Sessions: ${Object.keys(result.sessions).join(', ')}`)

    const finM = result.sessions['finals-men']
    if (finM?.length) {
      console.log('\nTop 5 Elite Men:')
      finM.slice(0, 5).forEach(r => console.log(`  ${r.rank}. ${r.name} (${r.nat}) — ${r.time} — ${r.points ?? '—'} pts`))
    }
    const finW = result.sessions['finals-women']
    if (finW?.length) {
      console.log('\nTop 5 Elite Women:')
      finW.slice(0, 5).forEach(r => console.log(`  ${r.rank}. ${r.name} (${r.nat}) — ${r.time} — ${r.points ?? '—'} pts`))
    }

  } catch (err) {
    console.error('\n💥 Failed:', err.message)
    process.exit(1)
  }
}

// Only run the CLI when this file IS the entry point. Without this guard, importing
// CALENDAR (see build-calendar.mjs) executes main(), which prints usage and exits.
// Behaviour when run directly is unchanged.
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  main()
}
