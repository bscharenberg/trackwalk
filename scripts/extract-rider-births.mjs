#!/usr/bin/env node
/**
 * extract-rider-births.mjs: pull rider birth dates out of the local DataRide raw cache.
 *
 * The raw cache (data/raw/dataride/) is gitignored and lives on one machine. This writes
 * data/rider-births.json next to it, also gitignored: the repo is public, and the file is a
 * list of full birth dates. Use it to settle entries in scripts/canon/riders-splits.json.
 * Offline: reads the cache, never calls the UCI.
 *
 *   node scripts/extract-rider-births.mjs [path/to/data/raw/dataride]
 *
 * Output: one entry per distinct name + nation + birth date, with the DataRide competitions
 * it appears in. results.json rounds carry the same id in sourceRef, which is how a stored
 * row gets its birth date back.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'
import { canonName } from './lib/canon.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const RAW  = process.argv[2] || path.join(ROOT, 'data', 'raw', 'dataride')
const OUT  = path.join(ROOT, 'data', 'rider-births.json')

const load = key => {
  const f = path.join(RAW, key + '.json')
  if (!fs.existsSync(f)) return []
  const j = JSON.parse(fs.readFileSync(f, 'utf8'))
  return Array.isArray(j) ? j : (j.data || [])
}

// Accepts /Date(ms)/ or ISO. DataRide may mean midnight in Switzerland, which is 22:00 or
// 23:00 UTC the day before, so nudge +2h before taking the day. UTC midnight is unaffected.
const hours = {}
function birthDay(v) {
  if (v == null || v === '') return null
  const ms = /Date\((-?\d+)/.exec(v)
  if (!ms) return /^\d{4}-\d{2}-\d{2}/.test(v) ? v.slice(0, 10) : null
  const t = Number(ms[1])
  const h = new Date(t).getUTCHours()
  hours[h] = (hours[h] || 0) + 1
  return new Date(t + 2 * 3600e3).toISOString().slice(0, 10)
}

const files = fs.readdirSync(RAW)
const riders = new Map()
let rows = 0, dated = 0, sample = null
for (const f of files) {
  const comp = /^races-(\d+)\.json$/.exec(f)?.[1]
  if (!comp) continue
  for (const race of load(`races-${comp}`)) {
    const cat = (race.CategoryCode || '').toLowerCase()
    if (race.RaceTypeCode !== 'DHI' || !cat.includes('elite') || /under|junior|master/.test(cat)) continue
    const gender = cat.includes('women') ? 'women' : 'men'
    const ev = load(`events-${race.Id}`)[0]
    if (!ev?.EventId) continue
    for (const row of load(`results-${ev.EventId}`)) {
      rows++
      sample ||= row
      const born = birthDay(row.BirthDate)
      if (born) dated++
      const name = canonName(row.DisplayName || row.IndividualDisplayName || '').name
      const nat = (row.NationName || '').trim() || null
      const key = [gender, name, nat, born].join('|')
      if (!riders.has(key)) riders.set(key, { name, nat, gender, born, comps: new Set() })
      riders.get(key).comps.add(Number(comp))
    }
  }
}
if (!rows) { console.error(`✗ no result rows under ${RAW}`); process.exit(1) }

const out = [...riders.values()]
  .map(r => ({ ...r, comps: [...r.comps].sort((a, b) => a - b) }))
  .sort((a, b) => a.name.localeCompare(b.name) || (a.born || '').localeCompare(b.born || ''))
fs.mkdirSync(path.dirname(OUT), { recursive: true })
fs.writeFileSync(OUT, '[\n' + out.map(r => JSON.stringify(r)).join(',\n') + '\n]\n')
console.log(`${rows} rows, ${dated} with a birth date, ${out.length} distinct riders → ${path.relative(ROOT, OUT)}`)
console.log('UTC hours seen in birth dates:', JSON.stringify(hours))
console.log('fields on a raw row:', Object.keys(sample).join(', '))
