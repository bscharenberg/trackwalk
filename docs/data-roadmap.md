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

## Phase 2 (November–December): pre-2009 results. Podiums built 2027-01-02

**Where it is:** `public/history.json`. Not shown in the app yet. `node scripts/check-history.mjs` checks the file, and `--wins` adds career World Cup win totals from 1993 to now.

| What | Years | Depth |
|---|---|---|
| World Cup rounds (104 raced, 1 cancelled) | 1993–2008 | Top 3, men and women |
| World Cup overall | 1993–2008 | Top 3 (1993–95), top 6 after |
| World Championships | 1990–2008 | Gold, silver, bronze |

**It is a separate file on purpose.** `results.json` means full finals, and the app would show a three-rider round as a complete result.

**Source:** German Wikipedia's season pages, which carry podiums. This section used to say English Wikipedia had every season from 1993, winners only. It has no page for 11 of the 16 seasons, and none of the winners for 1999. Medals come from the English men's and women's downhill pages. Each season links to the exact page version used. Wikipedia text is CC BY-SA; we take the facts and credit it.

**How far to trust it:**
- The same German pages for 2009, 2010 and 2012 match our UCI data on all 126 podium places.
- Every winner in 2001, 2005, 2006 and 2008 matches English Wikipedia, and so do the 2008 podiums. The other 12 seasons' rounds come from the German pages alone.
- Spot checks for those 12 seasons (2027-01-02) against race reports from the time (VeloNews, Cyclingnews, Mountain Zone, Mountain Bike Action) and two Pinkbike winner lists: 79 of their 150 finals checked, 23 of them as full podiums, all matching. **1993 and 1995 have no second source for single rounds,** and 1994 has one (Mammoth Lakes).
- Grouse Mountain 2003: reports from the day name Gary Houseman the winner. He was later suspended for a positive THC test and the result voided, so Ivan Oulego is right.
- All 114 medals match between the two Wikipedias.
- The 2003 men's overall disagrees on 2nd and 3rd between the two Wikipedias. We use the German order (Pascal 671, Gracia 662). sport-record.de has the same order, and a report before Houseman's result was voided had Gracia ahead, which explains the other version.
- **Dates are weaker than names.** Four 1994 rounds have none. Two 2008 rounds (Mont-Sainte-Anne, Bromont) are a day later on English Wikipedia. Check a date before publishing it or using it for weather.

**Names** follow `results.json` where the rider appears there, so "Samuel Hill" is one rider across both files. Nathan Rennie was listed once as NZL (Vail 2000) and is stored as AUS.

**What it allows:** career win and podium counts, first winners at a venue, "most wins ever". **What it doesn't:** times, margins, top 10s or who entered before 2009. All-time win counts are also short by two rounds, because `results.json` has no Mont-Sainte-Anne or Windham 2015.

**Full results before 2009** still need rootsandrain, which blocks automated access (robots.txt). A permission request is drafted for Bryon to send. Nothing is collected from that site without a yes.

## Phase 3 (January): venue weather

**Source, tested:** Open-Meteo historical weather (ERA5 reanalysis), free with no key. Hourly temperature, rain and wind for any coordinates back to 1940. Tested on Leogang finals day 2026: 5.2mm of rain that day, 20.7°C at noon.

**Limitation that must show on any graphic:** it is **modeled** weather for a grid point, not a reading on the track. The Leogang grid point sits at 841m. Use it for "wet race / dry race" and "hottest finals day"; never quote a top-of-track temperature from it.

**Work:**
- Add coordinates to the ~45 venues in `scripts/canon/venues.json` (they have none today).
- Fetch finals-day weather for every round from 1993 to 2026.
- Pair it with Bryon's hand-entered conditions tag for recent rounds (PBI 43) as ground truth.

**Effort:** small–medium. **Accuracy:** good for wet/dry, weak for exact numbers.

## Phase 4 (February–March): split times

**2026 saved 2027-01-02.** `public/splits/2026.json` has four splits plus the finish for every elite session of six rounds: Lenzerheide, La Thuile, Pal Arinsal, Les Gets, Whistler and Lake Placid.
- **Source:** ChronoRace's live feed (`live/DHI/situation/{competitionId}`), saved by `node scripts/chronorace-splits.mjs <year>`. The results endpoint has no splits.
- **Gaps:** the feed returned 404 for the first three rounds of 2026 and nothing for 2025. It doesn't keep every round, so run the script after each 2027 round.
- **Storage:** kept apart from `results.json`, because the app doesn't show splits and they would add weight to the season files. Match to results by rank and time, or UCI ID where stored, not by name.
- Official results sheets also print splits back to at least 2010. Collecting those waits on permission from the site that hosts them.

**Status, tested:**
- **Tissot** (Worlds) already gives cumulative times *and rank* at 4 timing points. It's stored for Val di Sole 2026 (236 rows).
- **DataRide (2009–2024) has none.**

**Done when:** a 2027 World Cup finals result stores splits for at least the top 20, or we've confirmed ChronoRace doesn't publish them.

## Phase 5 (April): the weekly outputs

Build the two templates with the `social` agent and test them on 2026 data before round 1.

- **Pre-race preview:** past winners at this venue (all eras after Phase 2), weather history (Phase 3), current form, riders' best results here.
- **Post-race recap:** winning margin vs history, how the result compares to qualifying, splits where available, age and first-win notes.

## To-do (Bryon, 2027-01-01): go deeper. Not yet scoped
A historical database of every kind of data relevant to racing, beyond results. This also feeds the content workstream (data-driven Reels). Candidates so far:
- **Weather:** already Phase 3 above.
- **Who raced and who didn't: list built 2027-01-02.** `node scripts/list-absences.js` writes `scripts/canon/absences.json`: every World Cup round since 2017 missed by a top-20 man or top-10 woman (that season or the one before). Re-run it after results change. `reason` and `source` are filled in by hand and survive a re-run; leave them null rather than guess. Before 2017 we hold no qualifying, so an absence can't be told apart from not qualifying.
- **Equipment** (bike brand, wheel size, mullet vs 29er, tyres): **conflicts with "Not worth doing" below.** Re-open that call with a better source (bike checks, team announcements) before building anything. Don't derive it from team names.
- More to add as they come up.

Scope each one the same way as Phases 1–4: tested source, coverage, accuracy, effort.

## Not worth doing

- **Bike brand per rider:** only derivable loosely from team names, changes mid-season, low accuracy.
- **Speed traps:** published inconsistently. Revisit only if ChronoRace turns out to expose them.

## Rules that apply to all of it

- Every claim is bounded by the coverage of the dataset behind it. World Cup podiums go back to 1993 and Worlds medals to 1990; full results to 2009; splits to whenever capture starts.
- Every percentage uses the same population top and bottom (finishers/finishers, or starters/starters), and the graphic says which.
- Any source with an opt-out is off-limits without written permission.
