#!/usr/bin/env node
/**
 * list-absences.js: World Cup rounds that a leading rider did not race, 2017 onward.
 *
 * Writes scripts/canon/absences.json. `reason` and `source` are filled in by hand and survive
 * a re-run; everything else is derived from public/results/, so fix those files, not this one.
 *
 * Who is listed: the top 20 men and top 10 women by World Cup points, that season or the one
 * before. The season before matters because a rider hurt in round 1 never makes that year's top 20.
 * What counts:
 *   absent    no row in any session of the round
 *   dns       entered, but a DNS in every session they have
 *   withdrew  started qualifying, then a DNS in the final
 * Left out: World Championships (nations pick teams), and any round whose qualifying we don't
 * hold, because there an absence can't be told apart from not qualifying. That is everything
 * before 2017 and the Lenzerheide 2022 men.
 *
 *   node scripts/list-absences.js [--dir=public/results] [--dry]
 */
const fs = require('fs')
const path = require('path')

const ROOT = path.join(__dirname, '..')
const dirArg = process.argv.find(a => a.startsWith('--dir='))
const DIR = dirArg ? path.resolve(dirArg.slice(6)) : path.join(ROOT, 'public', 'results')
const OUT = path.join(ROOT, 'scripts', 'canon', 'absences.json')
const FIRST = 2017
const TOP = { men: 20, women: 10 }

const genderOf = key => (key.includes('women') ? 'women' : 'men')
const idOf = row => row.rid || row.name

// → { rounds: [{slug, venue, rows: Map(id → {sessionKey: row})}], top: [id], names: Map }
function readSeason(year, gender) {
  const file = path.join(DIR, `${year}.json`)
  if (!fs.existsSync(file)) return null
  const points = new Map()
  const names = new Map()
  const rounds = []
  for (const r of JSON.parse(fs.readFileSync(file, 'utf8')).rounds) {
    if (r.eventType === 'world-championship') continue
    const rows = new Map()
    const keys = Object.keys(r.sessions).filter(k => genderOf(k) === gender)
    for (const k of keys) for (const row of r.sessions[k]) {
      const id = idOf(row)
      names.set(id, row.name)
      points.set(id, (points.get(id) || 0) + (row.points || 0))
      if (!rows.has(id)) rows.set(id, {})
      rows.get(id)[k] = row
    }
    const complete = keys.some(k => k.startsWith('qual')) && keys.some(k => k.startsWith('finals'))
    rounds.push({ slug: r.slug, venue: r.venue, rows, complete })
  }
  const top = [...points].filter(p => p[1] > 0).sort((a, b) => b[1] - a[1]).slice(0, TOP[gender]).map(p => p[0])
  return { rounds, top, names }
}

function statusAt(rows) {
  if (!rows) return 'absent'
  const list = Object.entries(rows)
  if (list.every(([, r]) => r.dns)) return 'dns'
  if (list.some(([k, r]) => k.startsWith('finals') && r.dns)) return 'withdrew'
  return null
}

function main() {
  const old = fs.existsSync(OUT) ? JSON.parse(fs.readFileSync(OUT, 'utf8')).absences : []
  const keyOf = a => `${a.round}|${a.gender}|${a.rider}`
  const kept = new Map(old.filter(a => a.reason || a.source).map(a => [keyOf(a), a]))
  const last = JSON.parse(fs.readFileSync(path.join(DIR, 'index.json'), 'utf8')).current
  const absences = []

  for (let year = FIRST; year <= Number(last); year++) for (const gender of ['men', 'women']) {
    const now = readSeason(year, gender)
    if (!now) continue
    const before = readSeason(year - 1, gender)
    const names = new Map([...(before ? before.names : []), ...now.names])
    for (const id of new Set([...now.top, ...(before ? before.top : [])])) {
      const rounds = now.rounds.filter(r => r.complete)
      const missed = rounds.map(r => [r, statusAt(r.rows.get(id))]).filter(m => m[1])
      // Nothing all season is usually a retirement, so it is flagged, not mixed in with injuries.
      const allSeason = missed.length === rounds.length
      for (const [r, status] of missed) {
        const a = { season: year, round: r.slug, gender, rider: names.get(id), status, ...(allSeason && { allSeason: true }) }
        const was = kept.get(keyOf(a))
        kept.delete(keyOf(a))
        absences.push({ ...a, reason: was?.reason || null, source: was?.source || null })
      }
    }
  }

  // A reason whose absence is no longer derived means a result or a name changed. Say so.
  for (const a of kept.values()) console.warn(`  ! dropped, had a reason: ${a.rider}, ${a.round}`)

  const count = f => absences.filter(f).length
  console.log(`${absences.length} missed rounds: ${count(a => !a.allSeason)} by riders who raced that season, ${count(a => a.allSeason)} by riders gone all season`)
  for (const s of ['absent', 'dns', 'withdrew']) console.log(`  ${s.padEnd(9)} ${count(a => a.status === s && !a.allSeason)}`)
  if (process.argv.includes('--dry')) return
  fs.writeFileSync(OUT, '{\n  "_comment": "Made by scripts/list-absences.js. Only reason and source are edited by hand.",\n  "absences": [\n    '
    + absences.map(a => JSON.stringify(a)).join(',\n    ') + '\n  ]\n}\n')
}
main()
