#!/usr/bin/env node
/**
 * build-weather.mjs — race-day weather for every round in public/results.json.
 *
 *   npm install --no-save --ignore-scripts @openmeteo/file-reader@0.0.21   # once; GPL, so not a project dependency
 *   node scripts/build-weather.mjs                   # add rounds missing from public/weather.json
 *   node scripts/build-weather.mjs --all             # recompute everything (~2,000 small range reads)
 *
 * Two kinds of weather, kept apart because they mean different things:
 *   sheet    what the timing crew printed on the official results sheet ("Rain", 14°C).
 *            Hand-collected in scripts/canon/race-days.json. Observed on site. Patchy before 2012.
 *   modeled  ERA5 reanalysis, hourly, for the grid cell over the venue. Every round, same method,
 *            but it is a model of a 25 km square: trust it for wet vs dry and for comparing years,
 *            never as a reading on the track. Thunderstorms in particular get smeared or missed.
 *
 * Race days come from race-days.json, NOT from the `date` in results.json: that date is one day
 * early for about half the DataRide rounds. A round with no verified day is skipped and reported.
 *
 * Source: Open-Meteo's public S3 copy of ERA5 (CC BY 4.0, credit "Open-Meteo / Copernicus ERA5").
 * It runs about 6 days behind, so a round can't be added until the week after it is raced.
 */
import fs from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { canonVenue, slugify } from './lib/canon.mjs'

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..')
const OUT  = path.join(ROOT, 'public', 'weather.json')
const load = f => JSON.parse(fs.readFileSync(path.join(ROOT, f), 'utf8'))

const BUCKET = 'https://openmeteo.s3.amazonaws.com/data/'
const HOUR = 3600e3
const CHUNK_HOURS = 504            // length of each chunk_N.om file; N counts from 1970
const LAST_YEAR_FILE = 2021        // year_YYYY.om exists up to here, chunk_N.om after
const LAPSE = 0.0065               // °C per metre, to move grid temperature to the venue base

const { OmFileReader, OmDataType } = await import('@openmeteo/file-reader').catch(() => {
  console.error('✗ Run first: npm install --no-save --ignore-scripts @openmeteo/file-reader@0.0.21')
  process.exit(1)
})

// ─── Reading single grid cells out of multi-GB files via HTTP range requests ──
class RangeBackend {
  constructor(key) { this.url = BUCKET + key }
  async count() {
    const res = await fetch(this.url, { method: 'HEAD' })
    if (!res.ok) throw new Error(`${res.status} ${this.url}`)
    return Number(res.headers.get('content-length'))
  }
  async getBytes(offset, length) {
    for (let attempt = 1; ; attempt++) {
      try {
        const res = await fetch(this.url, { headers: { Range: `bytes=${offset}-${offset + length - 1}` } })
        if (res.status !== 206) throw new Error(`${res.status} ${this.url}`)
        return new Uint8Array(await res.arrayBuffer())
      } catch (e) {
        if (attempt === 4) throw e
        await new Promise(r => setTimeout(r, 500 * 2 ** attempt))
      }
    }
  }
  async close() {}
}
const readers = new Map()
const open = key => {
  if (!readers.has(key)) readers.set(key, OmFileReader.create(new RangeBackend(key)))
  return readers.get(key)
}
const readCell = async (key, ...ranges) =>
  (await open(key)).read({ type: OmDataType.FloatArray, ranges: ranges.map(([start, end]) => ({ start, end })) })

const MODELS = {
  era5: { dir: 'copernicus_era5',      perDegree: 4,  lats: 721,  lons: 1440 },
  land: { dir: 'copernicus_era5_land', perDegree: 10, lats: 1801, lons: 3600 },   // finer, temperature only, no data at sea
}
const cellOf = (m, { lat, lon }) => [Math.round((lat + 90) * m.perDegree), Math.round((lon + 180) * m.perDegree) % m.lons]

// Hourly values for [from, to), both epoch ms on the hour.
async function hourly(m, variable, place, from, to) {
  const [y, x] = cellOf(m, place)
  const out = []
  for (let t = from; t < to;) {
    const year = new Date(t).getUTCFullYear()
    let key, start, end
    if (year <= LAST_YEAR_FILE) {
      key = `year_${year}`; start = Date.UTC(year, 0, 1); end = Date.UTC(year + 1, 0, 1)
    } else {
      const n = Math.floor(t / HOUR / CHUNK_HOURS)
      key = `chunk_${n}`; start = n * CHUNK_HOURS * HOUR; end = start + CHUNK_HOURS * HOUR
    }
    const stop = Math.min(end, to)
    out.push(...await readCell(`${m.dir}/${variable}/${key}.om`, [y, y + 1], [x, x + 1],
      [(t - start) / HOUR, (stop - start) / HOUR]))
    t = stop
  }
  if (out.some(v => !Number.isFinite(v))) throw new Error(`no ${variable} data yet or at all`)
  return out
}

const gridHeight = async (m, place) => {
  const [y, x] = cellOf(m, place)
  return (await readCell(`${m.dir}/static/HSURF.om`, [y, y + 1], [x, x + 1]))[0]
}

// Epoch ms of local midnight on `date` in `tz`.
function localMidnight(date, tz) {
  const utc = Date.parse(date + 'T00:00:00Z')
  const shown = ms => Date.parse(new Date(ms).toLocaleString('sv-SE', { timeZone: tz }).replace(' ', 'T') + 'Z')
  let t = utc - (shown(utc) - utc)
  t -= shown(t) - utc
  return t
}

const round = (v, d = 1) => Number(v.toFixed(d))
const sum = a => a.reduce((s, v) => s + Math.max(0, v), 0)

async function modeled(place, date) {
  const midnight = localMidnight(date, place.tz)
  const from = midnight - 48 * HOUR, to = midnight + 24 * HOUR
  // Rain and gusts at hour H cover the hour ending at H, so they are read one step later.
  const landHeight = await gridHeight(MODELS.land, place)
  const tempModel = landHeight > -900 ? MODELS.land : MODELS.era5
  const [rain, gust, temp, height] = await Promise.all([
    hourly(MODELS.era5, 'precipitation', place, from + HOUR, to + HOUR),
    hourly(MODELS.era5, 'wind_gusts_10m', place, from + HOUR, to + HOUR),
    hourly(tempModel, 'temperature_2m', place, midnight, to),
    gridHeight(tempModel, place),
  ])
  const day = rain.slice(48), shift = (Math.max(0, height) - place.baseM) * LAPSE
  return {
    rainDayMm:    round(sum(day)),               // local midnight to midnight, race day
    rainRaceMm:   round(sum(day.slice(11, 17))), // 11:00–17:00 local, roughly finals
    rainPrior48Mm: round(sum(rain.slice(0, 48))), // the two days before: what the track soaked up
    tempMaxC:     round(Math.max(...temp) + shift),
    temp14C:      round(temp[14] + shift),       // 14:00 local, adjusted to the venue base
    gustRaceKmh:  Math.round(Math.max(...gust.slice(48 + 11, 48 + 17)) * 3.6),
  }
}

async function main() {
  const all = process.argv.includes('--all')
  const coords = load('scripts/canon/venue-coords.json')
  const days = load('scripts/canon/race-days.json')
  const previous = !all && fs.existsSync(OUT) ? load('public/weather.json').rounds : {}
  const rounds = Object.values(load('public/results.json').seasons).flatMap(s => s.rounds)

  const out = {}, problems = []
  const queue = [...rounds]
  await Promise.all(Array.from({ length: 8 }, async () => {
    for (let r; (r = queue.shift());) {
      const day = days[r.slug], place = coords[canonVenue(r.venue)?.slug ?? slugify(r.venue)]
      if (!day || !place) { problems.push(`${r.slug}: no ${day ? 'coordinates' : 'verified race day'}`); continue }
      const old = previous[r.slug]
      try {
        const model = old?.date === day.date ? old.modeled : await modeled(place, day.date)
        const sheet = {}
        for (const k of ['weather', 'tempC', 'courseKm']) if (day[k] != null) sheet[k] = day[k]
        out[r.slug] = {
          date: day.date, dateSource: day.source,
          ...(Object.keys(sheet).length && { sheet }),
          ...(day.note && { note: day.note }),
          modeled: model,
        }
      } catch (e) {
        if (old) out[r.slug] = old
        problems.push(`${r.slug}: ${e.message}`)
      }
    }
  }))

  // Rewrite in results.json order so diffs stay small.
  const ordered = Object.fromEntries(rounds.filter(r => out[r.slug]).map(r => [r.slug, out[r.slug]]))
  const lines = Object.entries(ordered).map(([slug, v]) => `    ${JSON.stringify(slug)}: ${JSON.stringify(v)}`)
  fs.writeFileSync(OUT, `{
  "_about": "Race-day weather per round. sheet = printed on the official results sheet (observed). modeled = ERA5 reanalysis for the grid cell over the venue, not a track reading. See scripts/build-weather.mjs.",
  "credit": "Weather data by Open-Meteo.com (CC BY 4.0), from Copernicus ERA5",
  "rounds": {
${lines.join(',\n')}
  }
}
`)
  console.log(`✅ ${lines.length} of ${rounds.length} rounds written to public/weather.json`)
  for (const p of problems.sort()) console.log(`  ⚠ ${p}`)
}
await main()
