/**
 * round-for-date.mjs
 * Trackwalk — which round, if any, is in its race-day window today.
 *
 * Replaces the hand-written `case "$(date -u +%m-%d)"` blocks that fetch-results.yml and
 * live-results-auto.yml used to carry, which had to be rewritten every season and silently
 * did nothing when they weren't. The window comes from CALENDAR in results-fetcher.mjs:
 *
 *   [finals date − 3 days, finals date + 2 days]
 *
 * Learned the hard way (2026): La Thuile's Q1/Q2 posted three days before finals, and a
 * rain-delayed finals can slip a day; a calendar date one day early (La Thuile 2026 was stored
 * as 07-04, finals ran 07-05) or a North American finals ending after midnight UTC needs one
 * more. A day in no window prints "unknown", which every
 * workflow treats as a no-op.
 *
 * Usage:  node scripts/round-for-date.mjs [YYYY-MM-DD]     (default: today, UTC)
 * Prints: the round slug, or "unknown". Always exits 0.
 */
import { CALENDARS } from './results-fetcher.mjs'

const DAY = 86400000
const arg = process.argv[2]
const today = /^\d{4}-\d{2}-\d{2}$/.test(arg || '') ? arg : new Date().toISOString().slice(0, 10)
const t = Date.parse(today + 'T00:00:00Z')

const hit = Object.values(CALENDARS).flat().find(r => {
  const finals = Date.parse(r.date + 'T00:00:00Z')
  return t >= finals - 3 * DAY && t <= finals + 2 * DAY
})

console.log(hit ? hit.slug : 'unknown')
