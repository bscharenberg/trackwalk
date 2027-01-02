#!/usr/bin/env node
/**
 * split-results.js — derive per-season result files from public/results.json.
 *
 * results.json stays the canonical artifact the fetchers read and merge into; it is
 * pretty-printed and 8+ MB, which the app used to download and JSON.parse in full just
 * to show one round. This writes the app-facing shards:
 *
 *   public/results/index.json   season list + round counts (a few hundred bytes)
 *   public/results/<year>.json  one season's rounds, minified
 *
 * The app loads the index plus the current season on open, pulls other seasons on demand,
 * and only fetches every season when the user opens the cross-season search/venue views.
 *
 * Run after any fetcher merges into results.json:  node scripts/split-results.js
 */

const fs   = require('fs')
const path = require('path')
const { identify } = require('./lib/rider-identity')

const ROOT        = path.join(__dirname, '..')
const SOURCE      = path.join(ROOT, 'public', 'results.json')
const OUT_DIR     = path.join(ROOT, 'public', 'results')

// One spelling per rider, plus a `rid` where two riders share a name. Shards only:
// results.json keeps the source's own spelling.
function withRiderIdentity(round, usualNat) {
  const sessions = {}
  for (const [key, rows] of Object.entries(round.sessions || {})) {
    if (!Array.isArray(rows)) { sessions[key] = rows; continue }
    const kept = new Map()
    sessions[key] = []
    for (const row of rows) {
      if (!row.name) { sessions[key].push(row); continue }
      const { name, id, rid, unresolved } = identify(row, key, round)
      if (unresolved) console.warn(`  ! ${name} in ${round.slug}: two riders share this name, add the round to riders-splits.json`)
      const out = rid ? { ...row, name, rid } : { ...row, name }
      // DataRide lists a few riders twice in one session, once per nationality, with the
      // same result. Keep one row, under the nation they usually race for.
      const same = `${id}|${row.rank}|${row.time}`
      const i = kept.get(same)
      if (i !== undefined && sessions[key][i].nat !== row.nat && (sessions[key][i].uciId || '') === (row.uciId || '')) {
        if (row.nat === usualNat.get(id)) sessions[key][i] = out
        continue
      }
      kept.set(same, sessions[key].length)
      sessions[key].push(out)
    }
  }
  return { ...round, sessions }
}

// rider id → the nation on most of their rows
function usualNations(seasons) {
  const counts = new Map()
  for (const { rounds } of Object.values(seasons)) for (const round of rounds || []) {
    for (const [key, rows] of Object.entries(round.sessions || {})) for (const row of Array.isArray(rows) ? rows : []) {
      if (!row.name || !row.nat) continue
      const { id } = identify(row, key, round)
      if (!counts.has(id)) counts.set(id, {})
      counts.get(id)[row.nat] = (counts.get(id)[row.nat] || 0) + 1
    }
  }
  return new Map([...counts].map(([id, c]) => [id, Object.keys(c).sort((a, b) => c[b] - c[a])[0]]))
}

function main() {
  if (!fs.existsSync(SOURCE)) {
    console.error('✗ public/results.json not found')
    process.exit(1)
  }

  const src = JSON.parse(fs.readFileSync(SOURCE, 'utf8'))
  const seasons = src.seasons || {}

  // Only seasons that actually have rounds — matches the filter the year bar used to apply
  // client-side, so an empty placeholder season never shows up as a tappable year.
  const years = Object.keys(seasons)
    .filter(yr => Array.isArray(seasons[yr].rounds) && seasons[yr].rounds.length > 0)
    .sort()

  if (!years.length) {
    console.error('✗ no seasons with rounds — refusing to write an empty index')
    process.exit(1)
  }

  fs.mkdirSync(OUT_DIR, { recursive: true })

  const index = {
    lastUpdated: src.lastUpdated || new Date().toISOString(),
    current: years[years.length - 1],
    seasons: [],
  }

  const usualNat = usualNations(seasons)
  let total = 0
  for (const year of years) {
    const rounds = seasons[year].rounds.map(r => withRiderIdentity(r, usualNat))
    const body = JSON.stringify({ year, rounds })
    fs.writeFileSync(path.join(OUT_DIR, `${year}.json`), body)
    total += body.length
    index.seasons.push({ year, rounds: rounds.length, bytes: body.length })
  }

  fs.writeFileSync(path.join(OUT_DIR, 'index.json'), JSON.stringify(index))

  // Drop shards for seasons that disappeared from results.json, so a stale file can't be
  // served for a year the index no longer lists.
  for (const f of fs.readdirSync(OUT_DIR)) {
    const m = f.match(/^(\d{4})\.json$/)
    if (m && !years.includes(m[1])) {
      fs.unlinkSync(path.join(OUT_DIR, f))
      console.log(`  removed stale ${f}`)
    }
  }

  const srcKB = Math.round(fs.statSync(SOURCE).size / 1024)
  const curKB = Math.round(index.seasons[index.seasons.length - 1].bytes / 1024)
  console.log(`✅ wrote ${years.length} season files + index to public/results/`)
  console.log(`   source ${srcKB} KB → ${Math.round(total / 1024)} KB across shards`)
  console.log(`   app opens with index + ${index.current} only (~${curKB} KB, was ${srcKB} KB)`)
}

main()
