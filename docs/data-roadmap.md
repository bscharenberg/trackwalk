# Data roadmap: off-season 2026–27

**Goal.** By the first round of 2027 (expected May), be able to publish a **pre-race preview** and a **post-race recap** every race week, with historical and rider comparisons that hold up when a knowledgeable fan checks them.

Researched 2026-10-25. Every source below was tested, not assumed. Effort estimates are for Claude Code doing the build, with Bryon reviewing.

---

## What we already have and aren't using

These cost almost nothing because the data is already on disk.

| Dataset | Where | Coverage | Unlocks |
|---|---|---|---|
| **Rider birth date + age** | DataRide raw cache, `data/raw/dataride/` (dropped by the mapper today) | **100% of 27,247 rows**, 2009–2024 | Youngest/oldest winners, age at first win, career length. Also the key to fixing rider identity (below). |
| **Finishing times + gaps** | `public/results/` | All rounds | Winning margins, closest finals, time gaps to the winner across eras. |
| **Team per round** | `public/results/` | Good in 2026 (56–73% of rows per round); patchy historically, with whole rounds blank (Cairns 2017, Fort William 2023) | Team history, mid-season signings. Keep claims to seasons with good coverage. |
| **Qualifying → finals** | `public/results/` | 2017+ (DataRide has no qualifying for 2009–2016) | Conversion rates, the "came through Q2" stories. |

## Phase 1 (November): rider identity. Do this first, everything else depends on it

**Built 2027-01-02.** `split-results.js` applies `scripts/canon/riders-aliases.json` (one rider, several spellings) and `scripts/canon/riders-splits.json` (one name, several riders) to the season files. `results.json` is untouched. `node scripts/check-riders.js` tests the "done when" cases and lists possible duplicates for a human. What building it showed:
- Birth date can't be used to merge: twins share one (George and Henry Kerr, the Gehrigs). It only separates.
- Only two names needed splitting. The birth-date list stays out of the public repo (`data/rider-births.json`, made by `scripts/extract-rider-births.mjs` on the XPS). The cache holds 25,361 rows, not 27,247.
- ChronoRace does return a UCI rider number and birth date for 2026 (checked on three results sheets). The fetcher now stores the number, so 2027 rounds can be checked by number, not just by name. Its birth dates disagree with DataRide at least once (Pinkerton, day and month swapped), so trust the number.
- DataRide lists three riders twice in some sessions, once per nationality (15 rows). The split drops the repeat.

**The problem is worse than PBI 71 recorded.** Name-only matching both *splits* one rider into several (Pinkerton is spelled three ways in 2026) and *merges* different riders into one:
- **Pedro Fernandes (POR):** born 1984 and 2001, two riders stored as one
- **Peter Williams (GBR):** born 1986 and 1988, two riders stored as one

**The fix:** DataRide's birth date gives a reliable identity key of name + nation + birth date for 2009–2024.
- It needs tolerance for UCI typos. Khripunov and Kulike each appear with two birth dates that differ only in the month, and they are the same people.
- 2025–26 rounds came from ChronoRace, which has no birth date. Link those to the DataRide identities by nation + surname + given name, and put every uncertain match in `scripts/canon/riders-aliases.json` by hand. Nothing merges automatically.
- Tissot rows carry a real UCI ID. Use it where present.

**Store birth date** on each rider while we're in there.

**Done when:** "Ryan Pinkerton" in rider search shows all 10 of his 2026 rounds; Till and Max Alran stay separate; both Pedro Fernandes are separate; a re-run of "4 men made every final" returns 6.

**Effort:** medium. **Accuracy:** high for 2009–2024, good for 2025+.

## Phase 2 (November–December): pre-2009 results

**Sources, tested:**
- **Wikipedia per-season World Cup pages (1993–2008):** each round's **men's and women's winner only**, plus the **overall top 3**. No podiums, no times. Race results are facts; cite Wikipedia as the source.
- **rootsandrain:** has the full deep archive but **blocks automated access** (robots.txt). We can only use it with written permission. A permission request was drafted at some point, but it isn't in the repo, and there's no record it was ever sent.

**What winners-only data unlocks:** career win counts across the whole history of the World Cup (Peat, Chausson, Vouilloz, Minnaar), first winners at each venue, and "most wins ever" claims that are actually true. It **does not** unlock podium, top-10 or time comparisons before 2009.

**Recommendation:** load the Wikipedia winners now, and send rootsandrain a short permission request (Bryon sends it, I draft it). If they say yes, depth comes later through the same pipeline.

**Effort:** small for Wikipedia. **Accuracy:** high for winners.

## Phase 3 (January): venue weather. Built 2027-01-02 for 2009–2026

**Where it is:** `public/weather.json`, one entry per round, built by `node scripts/build-weather.mjs`. Not shown in the app yet. Inputs are `scripts/canon/venue-coords.json`, `race-days.json` and `race-sheets.json`.

**Two sources, kept separate in the file:**
- **`sheet`:** the weather and temperature printed on the official results sheet, mostly read from copies on 365mountainbike.it. **That site reserves all rights and requires written permission to republish, so these values need its OK before they ship.** Observed on site, so prefer it. Sheets carry it from 2012 on, plus a few earlier.
- **`modeled`:** ERA5 reanalysis (Open-Meteo's public S3 copy, back to 1940): race-day rain, rain 11:00–17:00, rain in the 48 hours before, temperature, gusts.

**How good the model is:** against the sheets, the median temperature miss is under 2°C and it finds rain on nearly every day a sheet says rain. It also shows rain on some days the sheet calls sunny, because a 25 km square catches showers that missed the hill. Use it for wet vs dry and hottest finals, label it modeled on any graphic, and never quote it as a track reading.

**Race days had to be verified first.** `date` in `results.json` is one day early for about half the DataRide rounds: `jsonDate()` in `dataride-fetcher.mjs` reads Swiss midnight as UTC, which lands on the day before. Les Gets 2023 is a week late and Champéry Worlds 2025 is six days late for a different reason (the event's end date). `race-days.json` holds the verified days. **`results.json` itself has not been corrected.**

**Left to do:** pair with Bryon's hand-entered conditions tag (PBI 43); add 1993–2008 once those rounds exist (Phase 2).

## Phase 4 (February–March): split times, going forward only

**Status, tested:**
- **Tissot** (Worlds) already gives cumulative times *and rank* at 4 timing points. It's stored for Val di Sole 2026 (236 rows).
- **ChronoRace** (most World Cup rounds) — **unverified.** Our fetcher doesn't read splits, and I couldn't locate their API documentation. Budget one focused probe.
- **DataRide (2009–2024) has none.** Historical splits are effectively unavailable, so split comparisons start from whenever capture starts.

**Done when:** a 2027 World Cup finals result stores splits for at least the top 20, or we've confirmed ChronoRace doesn't publish them.

## Phase 5 (April): the weekly outputs

Build the two templates with the `social` agent and test them on 2026 data before round 1.

- **Pre-race preview:** past winners at this venue (all eras after Phase 2), weather history (Phase 3), current form, riders' best results here.
- **Post-race recap:** winning margin vs history, how the result compares to qualifying, splits where available, age and first-win notes.

## To-do (Bryon, 2027-01-01): go deeper. Not yet scoped
A historical database of every kind of data relevant to racing, beyond results. This also feeds the content workstream (data-driven Reels). Candidates so far:
- **Weather:** already Phase 3 above.
- **Who raced and who didn't:** absences, injuries, wildcards, a rider missing a round they'd normally race. Partly derivable from entry lists vs. finals sheets; injury reasons need a news source.
- **Equipment** (bike brand, wheel size, mullet vs 29er, tyres): **conflicts with "Not worth doing" below.** Re-open that call with a better source (bike checks, team announcements) before building anything. Don't derive it from team names.
- More to add as they come up.

Scope each one the same way as Phases 1–4: tested source, coverage, accuracy, effort.

## Not worth doing

- **Bike brand per rider:** only derivable loosely from team names, changes mid-season, low accuracy.
- **Speed traps:** published inconsistently. Revisit only if ChronoRace turns out to expose them.
- **Historical sector times:** the source data doesn't exist.

## Rules that apply to all of it

- Every claim is bounded by the coverage of the dataset behind it. Winners go back to 1993; full results to 2009; splits to whenever capture starts.
- Every percentage uses the same population top and bottom (finishers/finishers, or starters/starters), and the graphic says which.
- Any source with an opt-out is off-limits without written permission.
