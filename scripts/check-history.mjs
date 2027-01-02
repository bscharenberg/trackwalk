#!/usr/bin/env node
/**
 * check-history.mjs: sanity-check public/history.json (elite DH podiums, 1990-2008).
 *
 *   node scripts/check-history.mjs          check the file, exit 1 on any problem
 *   node scripts/check-history.mjs --wins   also print career win totals, 1993 to now
 *
 * history.json is a fixed hand-off from Wikipedia, so this guards against bad edits. It does
 * not fetch anything.
 */
import fs from 'fs'
import path from 'path'
import { fileURLToPath } from 'url'

const PUBLIC = path.join(path.dirname(fileURLToPath(import.meta.url)), '..', 'public')
const read = f => JSON.parse(fs.readFileSync(path.join(PUBLIC, f), 'utf8'))
const history = read('history.json')
const fold = s => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const problems = []
const nats = new Map()      // rider → nation, to catch one rider under two flags
const spellings = new Map() // folded name → spelling, to catch accent variants

function checkPodium(where, rows, min = 3) {
  if (!Array.isArray(rows) || rows.length < min) return problems.push(`${where}: expected ${min}+ riders`)
  rows.forEach((r, i) => {
    if (r.rank !== i + 1) problems.push(`${where}: rank ${r.rank} in place ${i + 1}`)
    if (!r.name || !/^[A-Z]{3}$/.test(r.nat)) return problems.push(`${where}: bad row ${JSON.stringify(r)}`)
    const key = `${where.includes('women') ? 'w' : 'm'}|${fold(r.name)}`
    if ((nats.get(key) ?? r.nat) !== r.nat) problems.push(`${where}: ${r.name} is ${r.nat} here, ${nats.get(key)} elsewhere`)
    if ((spellings.get(key) ?? r.name) !== r.name) problems.push(`${where}: "${r.name}" vs "${spellings.get(key)}"`)
    nats.set(key, r.nat)
    spellings.set(key, r.name)
  })
  if (new Set(rows.map(r => r.name)).size !== rows.length) problems.push(`${where}: same rider twice`)
}

let raced = 0
for (let year = 1990; year <= 2008; year++) {
  const season = history.seasons[year]
  if (!season) { problems.push(`${year}: missing`); continue }
  for (const g of ['men', 'women']) checkPodium(`${year} Worlds ${g}`, season.worlds?.[g])
  if (year < 1993) continue
  const rounds = season.worldCup?.rounds ?? []
  let last = ''
  rounds.forEach((r, i) => {
    const where = `${year} R${r.round} ${r.venue}`
    if (r.round !== i + 1) problems.push(`${where}: round number out of order`)
    if (r.date && (!r.date.startsWith(`${year}-`) || r.date <= last)) problems.push(`${where}: date ${r.date} out of order`)
    last = r.date || last
    if (r.status === 'cancelled') return
    raced++
    for (const g of ['men', 'women']) checkPodium(`${where} ${g}`, r[g])
  })
  for (const g of ['men', 'women']) checkPodium(`${year} overall ${g}`, season.worldCup?.overall?.[g])
}
if (raced !== 104) problems.push(`expected 104 World Cup rounds raced, found ${raced}`)

if (problems.length) {
  console.error(`✗ ${problems.length} problem(s) in history.json\n  ${problems.join('\n  ')}`)
  process.exit(1)
}
console.log(`✅ history.json: ${raced} World Cup rounds (1993-2008), 19 World Championships (1990-2008)`)

if (process.argv.includes('--wins')) {
  const wins = { men: {}, women: {} }
  const add = (g, name) => {
    const key = fold(name)
    wins[g][key] ??= { name, n: 0 }
    wins[g][key].n++
  }
  for (const s of Object.values(history.seasons)) {
    for (const r of s.worldCup?.rounds ?? []) for (const g of ['men', 'women']) if (r[g]) add(g, r[g][0].name)
  }
  for (const { year } of read('results/index.json').seasons) {
    for (const r of read(`results/${year}.json`).rounds) {
      if (r.eventType === 'world-championship') continue
      for (const g of ['men', 'women']) {
        const first = (r.sessions[`finals-${g}`] ?? []).find(x => x.rank === 1)
        if (first) add(g, first.name)
      }
    }
  }
  for (const g of ['men', 'women']) {
    console.log(`\nWorld Cup wins, ${g}`)
    Object.values(wins[g]).sort((a, b) => b.n - a.n).slice(0, 12).forEach(w => console.log(`  ${String(w.n).padStart(3)}  ${w.name}`))
  }
  console.log('\nNot complete: results.json has no Mont-Sainte-Anne or Windham 2015, so riders who won there are one or two short.')
}
