#!/usr/bin/env node
/**
 * check-riders.js: is rider identity still right? Reads the shards the app reads.
 *
 *   node scripts/check-riders.js
 *
 * Fails (exit 1) if a known case breaks. Also lists names that look like one rider spelled
 * two ways. It never merges them: add the variant to riders-aliases.json, or the pair to
 * "different" in riders-splits.json. Run after each round.
 */
const fs = require('fs')
const path = require('path')
const { nameKey, genderOf, SPLITS } = require('./lib/rider-identity')

const DIR = path.join(__dirname, '..', 'public', 'results')
const riders = new Map()   // gender|id → { name, gender, nats, rounds, sessions }
const finals2026 = []      // one Set of men per finals, by appearance (a DNS still counts)
const splitNames = new Set(SPLITS.splits.map(s => `${s.gender}|${nameKey(s.name)}`))
const unresolved = []
const byUci = new Map()      // UCI rider number → the riders it was seen under

for (const f of fs.readdirSync(DIR).filter(f => /^\d{4}\.json$/.test(f)).sort()) {
  const { year, rounds } = JSON.parse(fs.readFileSync(path.join(DIR, f), 'utf8'))
  for (const round of rounds) for (const [key, rows] of Object.entries(round.sessions)) {
    const gender = genderOf(key)
    const ids = new Set()
    for (const row of rows) {
      if (!row.name) continue
      const id = row.rid || nameKey(row.name)
      ids.add(id)
      if (!row.rid && splitNames.has(`${gender}|${id}`)) unresolved.push(`${row.name}, ${round.slug}`)
      const k = `${gender}|${id}`
      if (!riders.has(k)) riders.set(k, { name: row.name, gender, nats: new Set(), rounds: new Set(), sessions: new Set() })
      const r = riders.get(k)
      if (row.uciId) byUci.set(row.uciId, (byUci.get(row.uciId) || new Set()).add(k))
      r.nats.add(row.nat); r.rounds.add(round.slug); r.sessions.add(`${round.slug}/${key}`)
    }
    if (year === '2026' && key === 'finals-men') finals2026.push(ids)
  }
}

// ─── Known cases (docs/data-roadmap.md, Phase 1) ─────────────────────────────
let failed = 0
const check = (label, got, want) => {
  const ok = got === want
  if (!ok) failed++
  console.log(`${ok ? '✓' : '✗'} ${label}: ${got}${ok ? '' : ` (expected ${want})`}`)
}
const men = id => riders.get(`men|${id}`)
const in2026 = id => [...(men(id)?.rounds || [])].filter(s => s.endsWith('-2026')).length
const everyFinal = [...finals2026[0]].filter(id => finals2026.every(s => s.has(id)))

check('Ryan Pinkerton, 2026 rounds', in2026('ryan pinkerton'), 10)
check('Pinkertons in the database', [...riders.values()].filter(r => /pinkerton/i.test(r.name)).length, 1)
check('Till and Max Alran are two riders', [men('till alran'), men('max alran')].filter(Boolean).length, 2)
check('Pedro Fernandes, separate riders', [...riders.keys()].filter(k => k.startsWith('men|pedro fernandes')).length, 2)
check('Peter Williams, separate riders', [...riders.keys()].filter(k => k.startsWith('men|peter williams')).length, 2)
check(`Men in all ${finals2026.length} 2026 finals`, everyFinal.length, 6)
console.log(`  ${everyFinal.map(id => men(id).name).join(', ')}`)
check('Shared names with no rider assigned', unresolved.length, 0)
unresolved.forEach(u => console.log(`  ${u}`))

// A UCI number under two names is a missing alias; two numbers under one name is a missing split.
const perRider = new Map()
for (const [u, ks] of byUci) for (const k of ks) perRider.set(k, [...(perRider.get(k) || []), u])
const clashes = [
  ...[...byUci].filter(([, ks]) => ks.size > 1).map(([u, ks]) => `UCI ${u}: ${[...ks].join(' / ')}`),
  ...[...perRider].filter(([, us]) => us.length > 1).map(([k, us]) => `${k}: UCI ${us.join(' / ')}`),
]
check('UCI numbers that disagree with the names', clashes.length, 0)
clashes.forEach(c => console.log(`  ${c}`))

// ─── Possible duplicates, for a human ────────────────────────────────────────
function distance(a, b) {
  let prev = Array.from({ length: b.length + 1 }, (_, i) => i)
  for (let i = 1; i <= a.length; i++) {
    const cur = [i]
    for (let j = 1; j <= b.length; j++) cur[j] = Math.min(prev[j] + 1, cur[j - 1] + 1, prev[j - 1] + (a[i - 1] !== b[j - 1]))
    prev = cur
  }
  return prev[b.length]
}
const tokens = s => nameKey(s).split(/[\s-]+/)
function alike(a, b) {
  const A = tokens(a), B = tokens(b)
  const [few, many] = A.length <= B.length ? [A, B] : [B, A]
  if (few.length > 1 && few.every(t => many.includes(t))) return true             // Kenneth Ryan / Ryan
  if (A[A.length - 1] === B[B.length - 1] && A[0][0] === B[0][0]
    && (A[0].startsWith(B[0]) || B[0].startsWith(A[0]))) return true              // Sam / Samuel
  return Math.abs(a.length - b.length) <= 2 && distance(nameKey(a), nameKey(b)) <= 2   // typos
}
const reviewed = new Set(SPLITS.different.map(p => p.map(nameKey).sort().join('|')))
const all = [...riders.values()]
const maybe = []
for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) {
  const a = all[i], b = all[j]
  if (a.gender !== b.gender || nameKey(a.name) === nameKey(b.name) || !alike(a.name, b.name)) continue
  if (reviewed.has([a.name, b.name].map(nameKey).sort().join('|'))) continue
  if ([...a.sessions].some(s => b.sessions.has(s))) continue   // raced each other: two people
  maybe.push(`  ${a.name} (${[...a.nats]}, ${a.rounds.size} rounds)  /  ${b.name} (${[...b.nats]}, ${b.rounds.size} rounds)`)
}
console.log(`\n${riders.size} riders. ${maybe.length} possible duplicate(s) to look at${maybe.length ? ':\n' + maybe.join('\n') : '.'}`)
process.exit(failed ? 1 : 0)
