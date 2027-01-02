/**
 * rider-identity.js: which stored rows are the same rider.
 *
 * Sources spell one rider several ways (Kenneth Ryan / Kenneth / Ryan Pinkerton), and two
 * different riders can share a name (Pedro Fernandes, born 1984 and 2001). Both are settled by
 * hand-kept files. Nothing here guesses:
 *   scripts/canon/riders-aliases.json   variant spelling → the name we display
 *   scripts/canon/riders-splits.json    one name, several people, told apart by competition
 *
 * split-results.js applies this to the shards the app reads. results.json keeps what the
 * source said, so a wrong call is undone by editing the file and re-running the split.
 */
const ALIASES = require('../canon/riders-aliases.json')
const SPLITS  = require('../canon/riders-splits.json')

const loose = s => String(s || '').trim().replace(/\s+/g, ' ').toLowerCase()
// Same folding as normalizeName() in index.html, so keys here match keys there.
const nameKey = s => String(s || '').normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim()

const aliasIndex = new Map(Object.entries(ALIASES)
  .filter(([k]) => !k.startsWith('_')).map(([k, v]) => [loose(k), v]))
const splitIndex = new Map(SPLITS.splits.map(s => [`${s.gender}|${nameKey(s.name)}`, s]))

const displayName = raw => aliasIndex.get(loose(raw)) || raw
const genderOf = sessionKey => (sessionKey.includes('women') ? 'women' : 'men') // 'women' contains 'men'

/**
 * identify(row, sessionKey, round) → { name, id, rid, unresolved }
 *   id   key for "same rider", unique per person within a gender
 *   rid  set only when the name alone is not enough; the app falls back to the name
 */
function identify(row, sessionKey, round) {
  const name = displayName(row.name)
  const key = nameKey(name)
  const split = splitIndex.get(`${genderOf(sessionKey)}|${key}`)
  if (!split) return { name, id: key }
  const person = split.people.find(p => p.rounds.includes(round.slug))
  if (!person) return { name, id: key, unresolved: true }
  const rid = `${key} ${person.born}`
  return { name, id: rid, rid }
}

module.exports = { identify, displayName, nameKey, genderOf, SPLITS }
