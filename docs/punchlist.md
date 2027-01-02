# Trackwalk — Product Backlog & Punch List

**Last updated**: 2026-12-16 (audit: see `docs/audit-2026-12-16.md`)

## Current State: LIVE ✅
- trackwalk.racing live with HTTPS, FEED / RESULTS / RIDERS / PITS navigation
- Cache refresh scheduled twice hourly but actually firing ~6x/day — see PBI 60
- Live race-day results proven end to end across two weekends — Whistler (2026-09-25/27) and
  Lake Placid (2026-10-03/04). Every session landed automatically via `live-results.yml` with
  no intervention either time. The data path is not the weak point; delivery to an already-open
  app was (see 67).
- Results data: 2025–2026 via UCI JSON API (replaced/corrected), 2009–2024 backfilled via
  UCI DataRide JSON API (16 seasons, see `docs/historical-data.md` §7/§9). DNF/DSQ/DNS riders
  kept and listed last with no finish number.
- Shorts strip in feed with duration-based detection (≤60s); seen/dim state on all cards
- PITS tab with TEAMS / MEDIA / PODCASTS / UCI / WATCH sub-tabs; real broadcaster data in watch.json
- Email list via Loops (hello@trackwalk.racing), Race Recap mailing list, welcome email live
- **2026 season complete**: all 10 rounds in `public/results/`, finishing with Lake Placid
  (2026-10-04). Luke Meier-Smith won the men's finale, Lisa Bouladou the women's.
- Results fetcher workflow: race-day crons + 30-min polling backstop. Auto-commit fixed 2026-06-14 (see `docs/decisions.md`) — the old commit step `git stash`/`pop`'d around the rebase, which unstaged the `git add`, so `git diff --staged --quiet` was always true and results were fetched then silently dropped. Now commits first, then rebase-and-push with retries.
- Branding finalized: chainsaw icon (192×192/512×512), header icon + white wordmark lockup, OG/Twitter share card and meta tags live

---

## Completed ✅

### Infrastructure & Pipeline
- Domain registered (trackwalk.racing)
- GitHub repos (trackwalk + helltrack-results)
- YouTube API key + content pipeline
- Hourly GitHub Actions cache refresh
- Cloudflare Worker proxy for Pinkbike RSS (helltrack-rss, free plan)
- PDF parser (ChronoRace format) — built and later retired
- Browser Rendering Worker (helltrack-results) — built and later retired
- Migrated results pipeline to UCI JSON API (no PDFs, no Worker)
- Retired helltrack-results Worker, downgraded Cloudflare to free (#40)
- 2024 historical data from downhillr .rda files
- GitHub Action for results-fetcher (race weekend auto-trigger with targeted crons)

### Frontend & UI
- Results tab with multi-season UI
- Top 5 visual weight treatment (gold/silver/bronze + elevated 4-5)
- Qualifying sessions (Q1/Q2) in results
- 4-row results nav sticky in header
- Bottom sheet preview with source-aware CTAs
- iOS install tip banner (one-time, localStorage dismiss)
- Tab ID collision fixed (standings vs results internally)
- Shorts strip (duration-based detection ≤60s, horizontal scroll, portrait cards)
- Seen/dim state on feed cards and Shorts (45% opacity, persists in localStorage)
- PITS tab with sub-tab nav (TEAMS / MEDIA / PODCASTS / UCI / WATCH)
- RIDERS tab with Men/Women toggle, Instagram links
- Kit.com email signup form (mid-feed, static HTML embed, Barlow Condensed styled)
- Email hello@trackwalk.racing via Cloudflare routing + Kit sending domain
- Kit.com welcome automation (fires immediately on signup)
- Deep link sharing — Web Share API on mobile, clipboard fallback on desktop (#38)
- In-app YouTube player in bottom sheet — embedded iframe via YouTube IFrame Player API, "Open in YouTube →" secondary link, falls back to "Watch on YouTube" CTA if embedding is disabled (#40)
- Rider search view in RESULTS tab — diacritic-normalized lookup across all seasons, picker for ambiguous matches, full history table (#8)

### Content & Data
- XCO filtering fixed (weight 15 + mtbws highlights -8)
- South Korea / YongPyong venue keywords
- MTBWS DHI highlights scoring fixed
- Category item limit bumped 10→20
- Fox Factory channel added (trusted source)
- Frameworks Bicycles channel added
- Just Ride (Red Bull) channel added
- WynTV channel added
- Feedback button → Google Form → Google Sheet
- Google Analytics (G-4EY22R6D2J)
- Content filter: ben cathro dropped from +6 athlete rule → product/lifestyle articles no longer pass
- watch.json: real broadcaster data (US, Canada, UK, Europe, Australia, New Zealand, Everywhere)
- directory.json: factory teams, media outlets, podcasts, UCI official links

### XCC leak — UCI race-tag template changed (2026-07-05)
6 La Thuile XCC Shorts leaked into the feed (scored exactly 10, the untrusted-channel
threshold) despite having zero discipline text in the title — the giveaway pattern from
`decisions.md`'s "rider feature Shorts" note. Root cause: UCI's per-video race-tag line
changed from `"...Elite XCC World Cup"` to `"...Elite UCI XCC World Cup"` (an inserted
"UCI"), which silently broke the exact-phrase exclude (`'elite xcc'`) added back on
2026-06-14 for this exact leak pattern. Fixed in `content-filter.js`: added the `'elite uci
xco'`/`'elite uci xcc'` variants alongside the originals (kept both in case the template
shifts again or older videos use the old wording). Also added 5 newly-confirmed XCO/XCC
rider names to the titleOnly name-exclude list as defense-in-depth (Sina Frei, Jenny
Rissveds, Evie Richards, Adrien Boichis, Charlie Aldridge) — confirmed via their own race-tag
line in the same leaked captions, not assumption. Verified against `test-filter.js` (no
regressions) and a live cache rebuild (0 of 20 shorts match any race-tag term afterward).
See `docs/decisions.md` for the full XCO-filtering history this extends.

### My Riders results feed (2026-07-03)
Retention play — turns the saved-riders feature into a personal reason to return. A "Your
Riders" strip at the top of the feed shows each followed rider's latest 2026 result + the
next race date ("Next · La Thuile · Jul 5"); tapping a card deep-links to that rider's full
history in Results search. Only renders for users who follow riders (no clutter otherwise).
`results.json` is lazy-loaded (promise-cached, shared with the Results tab) so the feed
stays cheap for everyone else — this is the main reason **#46** (split results.json) is
worth doing: it makes this strip's data load ~KB not the full results.json (8.7 MB).

**Freshness fix (2026-07-03, same day):** originally only checked `finals-*` sessions, so a
round's live qualifying was ignored until its finals posted — a rider's card kept showing
their last completed round's finals days after a newer round's quals were already up (caught
live: La Thuile Q1/Q2 posted 07-03, finals not until 07-05; Finn Iles's card was stuck on his
old Lenzerheide finals result instead of his fresh La Thuile Q1 P17). `latestResultForRider()`
now scans every session in every round and picks the single most recent one — latest round
date wins, and within a round finals > Qual 2 > Qual 1 (reuses the existing `SESSION_ORDER`).
Qualifying results get a small "Qual 1"/"Qual 2" tag and podium (silver) coloring, never the
acid "P1" treatment reserved for an actual finals win. SW cache bumped v9→v10.

**Related gap — hardened same day:** `fetch-results.yml`'s date-gate assumed La Thuile
qualifying would post 07-04, but it posted 07-03 — a day earlier than the workflow's
case-statement expected, so neither the targeted nor the 30-min-poll path fetched it
automatically; pulled in manually via `results-fetcher.mjs la-thuile-2026` this session.
Widened every remaining 2026 round's window (La Thuile onward; past rounds left alone —
functionally irrelevant now) from the old single qual/finals day-pair to
`[finals date − 3 days, finals date + 1 day]` — e.g. La Thuile 07-05 finals now matches
07-02 through 07-06, not just 07-04|07-05. Covers Q1/Q2 posting a few days early and a
rain-delayed finals; a day outside every window is still a safe no-op (`slug=unknown` skips
every remaining step), so the wider windows cost nothing on idle days. Verified the exact
case-statement patterns against every window boundary (bash) and confirmed no bleed into
adjacent rounds' windows before shipping.
`index.html` + SW cache bump v6→v7. Followed riders are set via the existing Riders-tab bookmark.

### Codebase audit pass (2026-07-02)
360° audit + fixes. Shipped: service-worker paths fixed (`/trackwalk/`→root, cache bumped
v5→v6 — the SW never installed in production before this); build-cache min-items guard
(refuses to write an empty cache.json on a source outage); content-filter word-boundary
matching (`ews`⊂"news", `ski`⊂"skills" were silently dropping valid DH content);
results-fetcher now keeps DNF/DNS/DSQ riders (was dropping them — recovered e.g. Asa
Vermette DSQ + Daprela DNS at Loudenvielle) with all four 2026 rounds backfilled via a new
`--force` flag; riders given-first display + surname sort + 5 missing flags + 4 de-duped
rows; deterministic Pinkbike timestamps (no more hourly "just now" reshuffle); XSS-escape on
feed titles; tabs render before feed load; hourly-refresh push retry; orphan sweep
(`public/index.html`, stale manifest/icons, `teams.json`→`docs/team-rosters.archive.json`);
docs synced (channel IDs, SW version, 2026 calendar dates). See git history for the full set.

**Ongoing (F3):** the XCO/road rider-name exclude list in `content-filter.js` needs a top-up
each shared-venue weekend as new XCO stars appear — no general fix, it's whack-a-mole.

---

## Trackwalk switchover — remaining items

The rename itself is done and live (domain, redirect, in-app copy, one-time banner for installed
users on the old origin, GA property, repo, manifest, service worker, localStorage keys + migration
shim). See `docs/decisions.md` → "Rebrand to Trackwalk" for the reasoning, including the PWA
new-origin lesson. What is left is infrastructure and platform work, none of it blocking:

| Item | Size | Priority | Notes |
|---|---|---|---|
| ~~Cloudflare DNS move for trackwalk.racing~~ | S | — | **Done** (confirmed 2026-09-22). Nameservers are `laylah`/`nikon.ns.cloudflare.com`, site proxied through Cloudflare. Unblocked #41. See PBI #50. |
| ~~Cloudflare Email Routing for hello@trackwalk.racing~~ | S | — | **Done** (verified 2026-09-22). MX points at `route1/2/3.mx.cloudflare.net`, SPF is `v=spf1 include:_spf.mx.cloudflare.net ~all`. Receiving and sending both active. No `_dmarc` record yet — add one when the newsletter platform is chosen, alongside its own SPF/DKIM. |
| ~~Email platform migration away from Kit.com~~ | M | — | **Done** (2026-09-22). Now Loops, via its custom form endpoint rather than its hosted embed, so the markup is ours and the ~20 `!important` rules fighting Kit's stylesheet are gone. MailerLite was ruled out: its free plan dropped to 250 subscribers on 2026-06-16. The GA4 `email_signup` listener now keys on `.signup-section`, not a provider class, so the next migration cannot silently zero signup measurement. |
| ~~Welcome sequence on the new platform~~ | S | — | **Done** (2026-09-22). Loops workflow on contact-added, sending from hello@trackwalk.racing. Subject "You're in". Deliberately promises no cadence. |
| Google Form title still says Helltrack | XS | Low | `forms.gle/sRySzSFzzwDyKNrWA`, linked from the feedback button. Cosmetic, but it is user-visible — the one place a visitor can still see the old name. |
| ~~Re-upload docs/icons to the Claude project~~ | XS | — | **Dropped** (2026-09-22). The Claude project is retired; Claude Code is the only interface. Its instructions were merged into `CLAUDE.md` and `docs/claude-project-instructions.md` was deleted. |
| Instagram @trackwalk_dh | S | Low | Handle registered 2026-09; no content yet. Already in the JSON-LD `sameAs`, deliberately NOT linked in the UI until there is something to land on. |

Deliberately NOT doing: renaming the live `helltrack-rss` Worker (secret churn, zero user benefit)
or the local folder (its absolute path is hardcoded in `.claude/launch.json`). The retired
`helltrack-results` Worker was archived to `archive/helltrack-results/` on 2026-09-16 — deleted
from Cloudflare long ago, kept only as reference for possible future historical scraping.

---

## Active Backlog

| # | Item | Size | Priority | Description |
|---|---|---|---|---|
| 7 | ~~Real PWA icon~~ | — | Done | ~~Replace placeholder HT icon~~ — replaced with chainsaw logo (icon-192.png/icon-512.png, #d4f500), header updated to icon + white wordmark lockup, OG/Twitter meta tags added (2026-06-12). |
| 41 | Dynamic OG image for video shares (Cloudflare Worker) | S | Low | Static `og:image` can't differ between homepage and `?v=` video shares. Worker (same pattern as helltrack-rss) checks for `?v=` param: if present, injects that video's YouTube thumbnail (`maxresdefault.jpg`, fallback `hqdefault.jpg`) as `og:image` (+ optionally `og:title`); if absent, serves the static brand card. Needs route binding on trackwalk.racing domain (not just workers.dev) — **unblocked 2026-09-22** when #50 landed; route binding itself is still untested. Est. ~1 hour. Build when share volume justifies it. |
| 36b | 2024 results quality pass | S | Medium | ~~Re-fetch 2024 data via UCI JSON API~~ — done as part of the 2009–2024 DataRide backfill (2026-06-10). Bielsko-Biała 2024 winner now sourced from DataRide; re-verify against #34. |
| 34 | Results data accuracy audit | M | Medium | Verify all 2024 round winners against authoritative sources. Podiums spot-checked against known history during the DataRide backfill (all seasons 2009-2024) — looked correct, but a formal audit hasn't been done. |
| 5 | ~~Historical results 2015–2023~~ | — | Done | ~~Scrape and integrate~~ — superseded by the 2009–2024 UCI DataRide backfill (2026-06-10). See `docs/historical-data.md` §7/§9. |
| 37 | ~~results.json file size~~ | — | Done | ~~Decide: split per season or keep monolithic.~~ Superseded by #46, which shipped the split (2026-09-03). results.json is now 8.7 MB and canonical-only — the app never fetches it; it reads the per-season shards in `public/results/`. Also `Disallow`ed in robots.txt so crawlers do not spend budget on it. |
| 38 | 2023–2024 finals-women possibly truncated | M | Medium | Most 2023–2024 World Cup rounds show only ~10–13 finals-women rows (vs ~15–18 in 2021–22, ~32–40 at Worlds), with no DNF/DSQ/DNS entries. DataRide's own Results endpoint returns only those rows — unclear if this is a DataRide data gap (need PDF supplement) or a real 2023+ format change (smaller finals fields at regular rounds). Needs research before deciding on a fix. See `docs/historical-data.md` §9. |
| 72 | Old Helltrack web-app installs still show the stale shell | M | Low | `workers/helltrack-sw-retire` (deployed 2026-10-09) serves a retirement service worker on helltrack.app. Tested on Bryon's Mac Safari web app: the **first** launch ran it (caches cleared, a browser tab opened at trackwalk.racing) but the app window stayed on Helltrack, and **later launches show the stale 98-day-old shell again** with no jump. Cause not found — Safari web apps couldn't be inspected in the time available. Leads: (a) the retirement script's `client.navigate()` to another domain escapes the installed app instead of moving it — better to `navigate()` the app to an in-scope "Trackwalk has moved — reinstall" page served by the Worker; (b) WebKit may hold the stale shell outside Cache Storage (HTTP cache or a cached redirect); (c) an older manifest was scoped `/helltrack/`, so some installs may live at `bscharenberg.github.io/helltrack/`, which now 404s and the Worker can't reach. Affects only people who still have the pre-rebrand app installed; reinstalling from trackwalk.racing fixes it. Mostly a mobile question — test on an iPhone with an old home-screen install before spending time on it. |
| 71 | Rider name variants across result sources | M | **High** | **Built 2027-01-02, see Phase 1 in `docs/data-roadmap.md`.** After each round run `node scripts/check-riders.js`. Earlier notes: **2026-10-25: Phase 1 of `docs/data-roadmap.md`.** Worse than first recorded: name-only matching also MERGES different riders (Pedro Fernandes POR b.1984/2001, Peter Williams GBR b.1986/1988). Fix with DataRide `BirthDate` (100% of 27,247 raw rows) as the identity key for 2009–24. Original note: | The same rider is stored under different names depending on which source fetched the round. Ryan Pinkerton is `Kenneth Ryan Pinkerton` (ChronoRace), `Kenneth Pinkerton` (Tissot) and `Ryan Pinkerton` (DataRide) **inside the 2026 season alone**. Consequences: (a) rider search (#8) returns a partial career — searching "Ryan Pinkerton" misses his Mona YongPyong and Val di Sole rounds; (b) any aggregate keyed on exact name undercounts, which is how "4 men made every final" shipped when the answer was 6. Fix is a canon map in `scripts/normalize-results.mjs` (it already holds venue/session canon maps) keyed on nat + surname, with an explicit split list for genuine same-surname pairs — `Till Alran` / `Max Alran`, `Luke Meier-Smith` / `Remy Meier-Smith`. Found 2026-10-07 via an Instagram comment, which is the worst way to find it. |
| 69 | Pre-2009 results (the deep tail) | L | Medium | **2026-10-25: Phase 2 of `docs/data-roadmap.md`.** Wikipedia gives per-round winners + overall top 3 for 1993–2008 (tested); rootsandrain needs written permission. Original note: | DataRide starts at 2009, so every superlative Trackwalk can state is bounded to 18 seasons. Blocks any "first/most/never" claim covering the Chausson, Vouilloz and Peat eras — and those claims are the ones most likely to be wrong: Chausson's peak seasons very likely beat Höll's 7 wins in 2026. Needs a new adapter (rootsandrain, by permission, or Wikipedia podiums) feeding the existing `scripts/normalize-results.mjs` → merge path; the normalizer and merger are already source-agnostic, so only the adapter is new. See `docs/historical-data.md` §2 "1991 → 2008". Until this lands, social copy must say "in 18 years", never "ever" — see the superlative grep in `.claude/agents/social.md`. |
| 70 | `riders.json` shape is a footgun | S | Low | The file is `{ men: [...], women: [...] }`, not a flat array. Ad-hoc scripts that grab the first array they find read 150 men and silently drop all 62 women, which looks like a complete dataset. This bit the lead session during a social build: it reported the app had no women riders at all, and it corrupted probation fixture 6 (fixed 2026-10-05). Either flatten with a `category` field, or add a sibling `riders-flat.json`. Low priority, but every future one-off query is exposed to it. |
| 39 | 2022 Lenzerheide missing qualifying-men | S | Low | DataRide has no Men Elite qualifying race for this competition. Likely a genuine source gap; no known fix. See `docs/historical-data.md` §9. |
| 8 | ~~Rider search in results~~ | — | Done | ~~Filter results.json for a rider name, show rank/time/gap across all rounds~~ — new "Search" sub-view in RESULTS tab, diacritic-normalized lookup across all 16 seasons, picker for ambiguous matches, full history table sorted most recent first (2026-06-12, `69d5bc1`). |
| 9 | Rider comparison | M | Low | Two rider searches side by side. Depends on #8 (done). |
| 10 | Season standings / points table | M | Low | Points per round already in results.json. Aggregate into standings view by season. |
| 42 | ~~Rider-primary search: venue-grouped history cards~~ | — | Done | ~~Group a rider's results by venue~~ — search results now render as venue-grouped cards (most-recent visit first), finals rank as the headline (acid yellow for P1 w/ absolute time, gray + gap otherwise), DNF/DNS/DSQ as a red badge, Q1/Q2/points collapsed behind a tap-to-expand chevron (2026-06-14, `index.html`). |
| 43 | Venue conditions tagging | S | Low | Hand-entered `conditions` enum (`dry`/`wet`/`mixed`/`dusty`/`hot`) + optional `conditionsNote` free text per round in results.json, shown as a muted chip on the venue/year row. Data + display only, no filtering UI yet. Full spec in "Pending PBIs — fantasy picking" below. |
| 44 | ~~Venue cross-year view + rider↔venue loop~~ | — | Done | ~~Depends on #42.~~ Selecting a venue in Results (via a rider card's venue-name tap) opens a cross-year podium stack for that venue — respects gender/session toggles, reuses existing podium styling, "← Back to search" returns to the rider's prior search results (2026-06-14, `index.html`). |
| 45 | Venue-primary search | M | Medium | The #44 cross-year venue view is currently only reachable via rider search → tap a venue name in their card. There's no way to search "Leogang" directly and land on its cross-year view. Needs a venue-name index alongside the existing rider-name index (`buildRiderIndex`) in the Search sub-view, plus a way to disambiguate rider vs. venue matches in the picker (e.g. a result-type label). Not yet speced — flagged for follow-up planning. |
| 33b | ~~Thumbs-down filter feedback~~ | — | Dropped | Filter is clean enough. GA card_open provides sufficient signal. |
| 46 | ~~Split results.json per season~~ | — | Done | ~~results.json was fetched whole on every Results-tab open.~~ Shipped 2026-09-03 via `scripts/split-results.js` → `public/results/index.json` + `public/results/<year>.json` (18 seasons). The app opens with the index plus the current season only. Re-run `node scripts/split-results.js` after ANY merge into results.json or the app serves stale results — both results workflows do this automatically. Supersedes #37. |
| 47 | Standings points-source audit | M | Low | `computeStandings()` sums finals `points` only; if UCI awards qualifying/semifinal points (2023+ format) the Standings view undercounts vs official. The `lastRank` tiebreak also stays 999 for anyone who missed the latest round. Verify against official season standings before changing. |
| 48 | ~~My Riders feed — empty-state prompt~~ | — | Done | ~~First-time visitors never saw the "Your Riders" section~~ — `renderMyRidersFeed()` now always renders the header; when no riders are saved it shows a dashed-border "Pick your 6 →" prompt card that jumps to the Riders tab (`goToRidersTab()`), instead of hiding the section. Deliberately skips loading `results.json` on the empty path so a brand-new visitor's feed load stays cheap. Shipped 2026-07-03 ahead of La Thuile race weekend as an onboarding fix for the My Riders feed's adoption risk. SW cache bumped v8→v9. |
| 52 | ~~Feed image weight~~ | — | Done | **Shipped 2026-09-22.** The feed asked YouTube for `maxresdefault` (225KB, 1280x720) for every card and drew it 88px wide; 61 of 66 cache.json items point at it. `lazyImg()` now picks the variant from the class — `mqdefault` for row thumbs, `hqdefault` for the shorts strip (a portrait crop of a landscape still, `mq` is too soft at 3x), `maxresdefault` only for the hero, which really is ~1000px wide. Full feed scroll 13.1 MB → 1.3 MB. Rewritten at render, not in the pipeline, so it applies to cache.json already in every installed service worker. |
| 53 | ~~Signup placement and pitch~~ | — | Done | **Shipped 2026-09-22.** The form sold the roadmap ("first on course when new features drop") and sat after all 50 feed cards, where a QR scanner never reached it. Now sells the race recap and sits inline six cards down. Feed renders into `#content` + `#content-rest` with the static form between them, so the markup never becomes a JS template literal; the click handler is bound to both containers. |
| 54 | Calendar knows finals day, not race weekend | S | Medium | `calendar.json` carries one date per round and it is **finals day**. Whistler 2026 says 09-27, but the track walk and junior racing are the 25th and qualifying is the 26th. Mitigated for now by labelling the countdown "Finals in N days" (2026-09-22) so it is never wrong mid-weekend. A real fix needs a start and an end date on each round, a `build-calendar.mjs` change, and an upstream source that actually carries the start — unverified that one does. Do after Lake Placid. |
| 55 | No `_dmarc` record for trackwalk.racing | XS | Medium | SPF and Cloudflare Email Routing are live; DMARC is not. A new sending domain with no DMARC policy is likelier to land in spam, which matters most on the first welcome email a sticker scanner ever receives. `v=DMARC1; p=none; rua=mailto:hello@trackwalk.racing` is the safe start. Do alongside Loops' own DKIM records. |
| ~~56~~ | ~~Loops signup never tested end to end~~ | XS | — | **Done** (2026-09-25). Real signup on the live site confirmed: contact created and the welcome email arrived. |
| 57 | Search within the feed | S | Medium | **User-requested** (feedback form, 2026-09-25): *"Is there a possibility of adding a search function within the feed? For example, to look for things related to a specific rider or event? Urban racing, WynTV, Aaron Gwin, etc…"* Mostly glue, not new machinery: `feedItems` (`index.html:2675`) is already a flat array of every rendered item carrying title, channelName, source and category, and the search UI exists in Results (`renderRiderSearch()` at `:3290`, `buildRiderIndex()` at `:3178`, CSS at `:1193`). **The trap is expectations, not code.** The feed is 30 days deep (`MAX_AGE_DAYS=30`, 79 items on 2026-09-25); measured against that cache, "gwin" returns 5, "urban" 2, "wyntv" 13. Someone typing a rider name is asking a career question and the feed answers with a month of podcast clips, which reads as broken when the real answer is one tab away. So it must be labelled as scoped ("N in the last 30 days") and must offer a jump into Results search on a rider-name hit — `riderSearchSelected` (`:3992`) already deep-links that way. Two structural cautions: the feed now renders across `#content` + `#content-rest` with the static signup between them, and the Shorts strip indexes into `spItems` by position (`:2610`), so a filtered strip would open the wrong clip — suppress the strip while filtering. Build alongside #45 (venue search); both extend the same sub-view. **Not before Lake Placid (10-04).** |
| 58 | No safety net for shipping to real users | M | High | Raised 2026-09-25, the day Trackwalk got its first venue traffic. Everything ships from one `index.html`, so any JS error takes the whole app down rather than degrading one feature, and there is currently no test before a push, no alert when the live site throws, and no rehearsed rollback. Every change from here lands in front of users. See the spec below. |
| 59 | A round with no results yet is invisible | S | Medium | Raised 2026-09-25 from Bryon's own use at Whistler. The round strip is built from `currentRounds()` (`index.html:2981`), which reads the season shard — so a round exists in the UI only once it has results. During the biggest weekend of the season the round everyone is at is simply absent, and there is nothing saying when it will appear. Bryon: *"would be nice if that was evident from the card."* The data to fix it is already fetched: `calendar.json` carries every round with its slug. **The trap:** `activeRound` is a positional index into `currentRounds()`, and `:3981` does `indexOf(live)` — injecting a scheduled round shifts every index, so this needs the scheduled entry appended and index-safe, or rounds keyed by slug instead of position. Also see #54: the calendar date is finals day, so a card saying "results Sunday" would be wrong for qualifying, which lands Saturday. Do after Lake Placid, with #54. |
| ~~60~~ | ~~Content refresh runs a fraction of the times it is scheduled~~ | S | — | **Done 2026-12-16.** `trackwalk-refresh-cron` deployed 23:20 UTC; first 4.5h: 19 dispatched runs, every 15 min, 0 failures (was 11 runs in the previous 7 days). History: **2026-12-16: down to 3% of slots (11 of 336 in 7 days, worst gap 21.3h). Fix built: `workers/refresh-cron` starts `refresh.yml` via `workflow_dispatch` (security review: needs only Actions write, unlike `repository_dispatch` which needs Contents write); needs a fine-grained PAT (repo-only, Actions: read and write, with an expiry) as the Worker secret and `npx wrangler deploy`.** **Confirmed again 2026-09-25/28 during the Whistler weekend**: a manual rebuild on race morning pulled in 12 Whistler items the feed did not have, and another on 09-28 pulled the whole finals-day wave (Story of the Race, Vermette's winning run, race highlights). The automation was hours behind on the biggest content days of the year, which is exactly when it matters. Originally measured 2026-09-25. `refresh.yml` is `13,43 * * * *` — 48 runs/day. Actual: **6 runs in 26 hours**, gaps of 164-310 minutes. The measurement is sound because `build-cache.js:108` stamps a fresh `builtAt` every build, so `cache.json` always differs and the commit-if-changed guard never suppresses a run: every run leaves a commit, and there were six. GitHub is dropping ~85-90% of the fires, exactly as `live-results.yml`'s header already documents ("crons are best-effort and GitHub drops most of them... tightening the cron makes it worse"). Effect: a Pinkbike article or a YouTube upload can be up to 5 hours stale, worst on the weekends that matter. **Not a quota problem** — `youtube-fetcher.js` uses `playlistItems.list` at 1 unit per channel across 21 channels, roughly 25 units a build against 10,000/day; 5-minute polling would still use under 8,000. See the spec below. |
| ~~61~~ | ~~Type too small and too dim to read at a venue~~ | S | — | **Done** (2026-09-25). Asked as a font-size question; the `ux` agent found the real fault was contrast. `--text-muted` was `#444440`, **1.93:1** against `#111` where AA wants 4.5:1 — no font size fixes text nearly the same darkness as its background. Now `#777770` (4.19:1), which also fixes feed card meta, Your Riders venue names and Pits descriptions in one token. `.rs-td-nat`/`.rs-td-gap`/`.rs-td-pts` were separately hardcoded `#666` (3.29:1) and now route through it. Sizes nudged: "Last updated" 11→13px, rider names in the full table 13→14px, section label 11→12px, session tag 10→11px. Gotcha worth remembering: `.rs-table td` is specificity (0,1,1) and silently beat a bare `.rs-td-name` rule, so the first attempt read as applied but computed 13px. |
| ~~62~~ | ~~Round bar never scrolled to the round the app opened on~~ | XS | — | **Done** (2026-09-25). Pills run oldest→newest and the app opens on the last one, but the strip was never scrolled — so on any season with more rounds than fit a phone it selected a round and then showed a strip that did not contain it. Worst exactly when it mattered: the newest round is furthest right, and Whistler qualifying was about to land as a new last pill. Uses `scrollLeft`, not `scrollIntoView`, which would also scroll the page vertically. |
| ~~63~~ | ~~Official spectator map not in the app~~ | XS | — | **Done** (2026-09-25). UCI/Iventis per-venue maps (course, fan zones, food, shuttles, gondola). Two surfaces: Pits → UCI (pure `directory.json`, no code) and the next-round strip, which is the one that matters — three taps deep is where good things go to die. **Linked, not embedded**: their page sends no `X-Frame-Options` so an iframe would work, but absence of a lock is not permission, and their map is 1.66 MB / 72 requests, heavier than Trackwalk's entire first screen. `SPECTATOR_MAPS` is keyed by **our** round slug, not derived — their slugs are venue-based and disagree with ours, and a guessed slug sends someone standing at a venue to a 403 or another venue's map. Verified the pattern before trusting it: real venues 200, nonsense slug 403. |
| ~~64~~ | ~~Instagram link on Your Riders cards~~ | XS | — | **Done** (2026-09-28). One tap from the feed to a followed rider's Instagram. No new fetch: `toggleMyRider` already stores `instagram` alongside name/nat/flag, so the data was already in localStorage; riders followed before that field existed render no icon rather than a dead link. Card max-width 168→186px, because at 168 the icon truncated a normal name to "JACKSON GOLDS...". |
| ~~65~~ | ~~Feed sources: MBUK TV, Fox Racing, Rémy Métailler~~ | S | — | **Done** (2026-09-25 / 09-28). All untrusted. MBUK: 1 of its last 25 uploads cleared the bar (a Goldstone V10 bike check filmed at Whistler); the rest is XC/eMTB/workshop scoring ≤2 — that ratio is the feature. Fox Racing is a **motocross** channel; MX titles score 0 and drop untouched, but "How We Roll" episodes score 0–3 and would never have passed, so an include term for `how we roll` at weight 10 carries them. That series has been dormant since 2024-12, so it contributes nothing today and is a bet on Season 4. Métailler is mostly Whistler/Squamish trail riding (9 of 10 recent uploads score ≤4) — added for the one that does not drop, a Whistler World Cup track video scoring 18 that was reaching nobody. |
| 66 | Two more riders sit in the wrong name-weight tier | XS | Medium | Found 2026-09-29 while fixing the Métailler leak. `content-filter.js:99` gives weight 6 to riders whose name alone is DH signal, which on the RSS path (bar 6) means **the name alone passes with zero other signal**. `aaron gwin` and `neko mulally` are still in that tier and both post plenty of non-racing content, so the same hole exists for them. Not yet triggered — no leak observed — so it was deliberately left alone rather than changed speculatively on a race weekend. Fix is the same one-line move to the weight-2 tier, but verify against real titles first: some genuinely DH articles about them may be carried by the name alone today. |
| ~~67~~ | ~~Refresh button could not refresh results~~ | S | — | **Done** (2026-10-04). Lake Placid results were live and correct upstream for hours while an already-open app showed stale ones, and the refresh button could not fix it: it called `loadFeed(true)`, so on Results it span and did nothing (`aria-label` was literally "Refresh feed"). Three things lined up — live polling only runs while a round is *In progress*, `revalidateSeason` is once-per-session unless forced, so once a round goes `Confirmed` an app that already spent its revalidation has **no path left** to the final results. `refreshActiveTab()` now routes by tab. Riders and Pits needed a different fix: re-calling their loaders repaints and fetches nothing (`loadPits` short-circuits when data is in memory, and both revalidators carry their own guard), so the guard is cleared instead. Verified against the real failure — dropped the round from memory, marked the season revalidated, pressed the button: 9 rounds → 10. |
| 68 | Riders and Pits refresh paths are barely exercised | XS | Low | Raised 2026-10-04 alongside 67. Those tabs now force a genuine refetch, but their data changes rarely, so a regression there could sit unnoticed for a long time. Worth a deliberate look next time that area is open — it is the kind of path that only gets tested the day it matters. |
| 73 | 2027 season rollover | M | **High** | **Built 2026-12-17** (branch `claude/season-2027`). `CALENDARS` in `results-fetcher.mjs` now holds a list per season and `CALENDAR` is the latest; the race-day gate in `fetch-results.yml` and `live-results-auto.yml` comes from `scripts/round-for-date.mjs` (`[finals − 3, finals + 2]` days) instead of a hand-written `case` per season, so **next year's rollover is one list**. 2027 = 8 DH rounds (table below). Also: `live-results-auto` widened to 06–23 UTC (six 2027 rounds are in Europe; the old 15–23 window was North America only); preflight falls back to the calendar when ChronoRace has no season list yet (it crashed on 2027's 500 before). **Worlds added 2026-12-17:** Les Gets, DH medal days Aug 27–28 (UCI calendar). Same-venue collision guarded (see 2027 calendar table). Also fixed: `results-fetcher.mjs` wrote every round into `seasons['2026']`. **Still open:** the `uciVenue` slugs are carried over from 2026 and unverified until the UCI publishes events; ChronoRace's 2027 season list 500s until it's published (preflight will raise it two weeks out). |
| ~~74~~ | ~~Filter: silly-season team news and bare `edr`~~ | S | — | **Done 2026-12-19.** From Bryon's keep/cut sort (`docs/dh-culture.md` §4): off-season team-news and race-prep terms, three more up-and-comer names, bare `edr` as a hard title exclude, and gear tests and shootouts excluded by title. On the live cache, 4 items flip to cut (3 gear tests, 1 EDR wrap) and none flip to pass. `test-filter.js` output is unchanged. |
| 75 | `test-filter.js` has no assertions | S | Low | The script prints pass/drop for its fake items but exits 0 whatever they score, so the weekly health check only proves it runs (`scripts/health-check.mjs`, check 4). Give each item an expected result and exit 1 on a mismatch. The keep/cut titles in `docs/dh-culture.md` §4 are ready-made fixtures. |
| 49 | Crawlable results URLs (SEO re-architecture) | L | Medium | Trackwalk's deepest asset — 18 seasons of results — lives behind tab clicks at a single URL, so search engines can index exactly one page. Give rounds and riders real URLs with server-rendered content. Full spec below. |
| ~~50~~ | ~~Move trackwalk.racing DNS to Cloudflare~~ | S | — | **Done** (confirmed 2026-09-22, ahead of the Whistler/Lake Placid hold — it landed without incident). Unblocked #41. Spec and verification below. |
| 51 | ~~Live results on race day~~ | — | Done | **A+B+C all shipped 2026-09-16.** A: `live-results.yml`, a dispatched job polling internally with no scheduler dependency. B: the app polls the season shard every 60s while the round on screen is In progress and the tab is visible. C: a `#next-round` strip at the top of the feed showing the countdown to the next round, flipping to a tappable "Racing now / Live" state during a race, plus a pulsing dot on the Results tab. End-to-end ChronoRace → user screen is ~2-4 min. |

### Notes on backlog items
- **#36b / #34**: Combine these — formal audit of 2024 (and now 2009-2023) winners against authoritative sources is still open, though spot-checks during ingest found no errors.
- **#37/#38/#39**: Surfaced by the 2009–2024 DataRide backfill completeness audit (2026-06-10) — see `docs/historical-data.md` §9 for full detail.
- **#41**: Confirm `maxresdefault.jpg` exists for most videos before building — falls back to `hqdefault.jpg` if not.
- **Tire/setup data** (research note, not a PBI) — no clean structured source exists; revisit only if one appears, otherwise too sparse/manual to be worth building.

---

## Open: 2011 Worlds has juniors in the elite results
`champery-wch-2011` in `results.json` ranks Troy Brosnan 2nd and Manon Carpenter 3rd. Both Wikipedias give the elite podiums as Hart, Spagnolo, Blenkinsop and Ragot, Atherton, Buchar. It looks like the junior and elite sheets were merged, so places and points below the winners are off. Found 2027-01-02 while checking `history.json` (PBI 69: podiums done, full results wait on rootsandrain). Not fixed.

## Pending PBIs — fantasy picking (rider/venue) batch

Three sequenced PBIs aimed at the "fantasy team picking" use case: is this rider
consistent across venues, and who performs well at a given venue. #42 and #44 are
sequenced (#44 depends on #42); #43 is independent.

### PBI 1 (#42) — Rider-primary search: venue-grouped history cards — done (2026-06-14)

**What:** Replace the flat session-list output of rider search with venue-grouped cards where finals rank is the visual headline.

**Shipped as:** `groupRiderByVenue()`, `pickVisitHeadline()`, `renderVisitRow()`, `renderVenueCard()`, `toggleRvcVisit()` + `.rvc-*` CSS classes in `index.html`. `renderRiderSearchResults()` now calls `renderVenueCard()` per venue group instead of building a flat table.

**Note for PBI 3 (#44):** the venue-name element in each card (`.rvc-venue-name`) is plain text with no click handler yet — #44's "wire the venue-name tap" step needs to add that onclick to navigate into the cross-year view.

**Why:** Searching a rider is a fantasy-vetting move — "is this rider consistent across venues, or a one-track wonder?" A flat list of every session weights a Q2 run equally with a finals win, so nothing reads. Grouping by venue with finals rank as the loud element answers the real question at a glance.

**Logic:**
- Group a rider's results by venue, then sort visits within each venue most-recent-year first.
- Per venue block: venue name header + visit count; one row per year showing finals rank (large, acid yellow `#d4f500` for a win/P1, gray `#ccc` otherwise) + session label + time (P1 absolute time, others gap `+x.xxx`).
- Collapse Q1/Q2/splits/bib/points behind a tap — not shown on first render. Expand affordance is a chevron/details target on the row, distinct from the venue-name tap (see PBI 3/#44).
- DNF/DNS/DSQ in finals: show as the headline with a red `DNF` badge — never substitute a better session. (Honesty principle; matches your audience.)
- Default venue-block sort: most-recent-visit first.

**File:** `index.html` (search render logic + CSS). No data changes — reads existing `public/results.json`.

**Done when:**
- Searching a rider returns venue-grouped cards, not a flat session list.
- Finals rank is the dominant visual element; a P1 is acid yellow.
- Each venue shows the rider's cross-year trajectory (e.g. Leogang: 1 / 4 / 2) readable without parsing dates.
- Q1/Q2/splits are hidden until expanded.
- A DNF season shows DNF as headline with red badge, no fabricated better number.

### PBI 2 (#43) — Venue conditions tagging (structured tag + optional note)

**What:** Add a hand-entered conditions field to each round so results can eventually be filtered by track state.

**Why:** Fantasy picking needs "who's good in the mud / heat." This data isn't in the UCI API, but it's trivial to hand-tag (~10 rounds/year). Structured so it's filterable later; with a free-form note for human detail.

**Logic:**
- Add to each round object in `results.json`: `conditions` (enum string, one of `dry`/`wet`/`mixed`/`dusty`/`hot`) and optional `conditionsNote` (free string for texture, e.g. "rained overnight, dried by finals").
- Both optional — absence renders nothing, no layout break.
- Display: small muted condition chip on the venue/year row in both rider and venue views; note shown only in expanded state.
- No filtering UI yet — this PBI only lands the data + display. Filtering is a follow-on once tags exist across enough rounds.

**File:** `public/results.json` (schema + hand-entered values), `index.html` (chip display).

**Done when:**
- A round can carry a `conditions` enum value (`dry`/`wet`/`mixed`/`dusty`/`hot`) and an optional `conditionsNote`.
- Tagged rounds show a condition chip; untagged rounds render normally.
- Enum (not free text) drives the chip, so future filtering can key off it directly.

### PBI 3 (#44) — Venue cross-year view + the rider↔venue loop — done (2026-06-14)

**What:** Extend the Results tab so a selected venue can show a cross-year podium stack, and wire the rider card's venue header to deep-link into it.

**Shipped as:** new `activeView === 'venue'` sub-state with `goToVenue(venueName)`, `getVenueRounds()`, `renderVenueCrossYear()` in `index.html`. Hero-row markup extracted into a shared `renderHeroRows(session, isFinals)` helper, used by both the single-round Results view and the cross-year view (avoids duplicating podium markup). `setResultsView()` extended with venue-view nav-bar visibility rules (year/round/view bars hidden, gender/session bars shown, "← Back to search" link shown). `.rvc-venue-name` (from #42) now has an onclick → `goToVenue()` plus a `›` chevron affordance.

**Why:** The other fantasy moment — "I'm filling the Leogang slot, who performs here?" The Results tab already answers single-year venue results; this adds the multi-season stack ("last 5 years at Leogang") and makes the rider→venue→rider round-trip fast, which is how someone actually picks a team.

**Logic:**
- In Results, when a venue is selected, add a cross-year view: for the active gender + session, stack each year's top 5 (reuse existing podium styling).
- Respect existing gender + session toggles (this is why venue data lives in Results, not Search — it needs those controls).
- Wire the rider card's venue-name tap (#42) to switch to Results, filtered to that venue, in cross-year view. The chevron/expand tap stays inline; the venue-name tap navigates. Two targets, two intents.
- Back-navigation returns to the rider's search results so the picking loop is fast.

**File:** `index.html` (Results tab render + nav state + cross-link wiring).

**Done when:**
- Selecting a venue in Results offers a cross-year podium stack for the active gender/session. ✅
- Tapping a venue name in a rider card lands on that venue's cross-year view. ✅
- Returning gets the user back to their rider search without re-typing. ✅
- Gender/session toggles work in the cross-year view. ✅

---

## Wordmark/icon batch — done (2026-06-12)

All three PBIs shipped:
- **PBI 1** — `/og-image.png` swapped to designer's final chainsaw-as-T TRACKWALK lockup (1200×630). (`944819f`)
- **PBI 2** — Header icon swapped to rounded-corner chainsaw, recolored `#ceff00`→`#d4f500`, 40px, PWA home-screen icons (`icon-192.png`/`icon-512.png`) untouched. New asset `icon-round-192.png`. (`c179996`)
- **PBI 3** — Header "TRACKWALK" text replaced with inline SVG wordmark (white `#ffffff`, 26px height, `role="img"`/`aria-label`/`<title>` for a11y), subtext unchanged, SW cache bumped `trackwalk-v3`→`trackwalk-v4`. (`2416bfe`)

**Eyeball check (post-PBI 3)**: `HT-Wordmark.svg` is plain white "TRACKWALK" lettering — no embedded chainsaw, no `#d4f500` accent. The rounded chainsaw icon (PBI 2) is the only chainsaw in the header, so there's no redundancy. Kept both icon and wordmark.

---

## Results perf — done (2026-09-03)

**Boot path** (`f81d0eb`→): ConvertKit script deferred (it was a sync script above the app
script, so `loadFeed()` could not start until their CDN answered), `cache.json` prefetched from
`<head>`, Google Fonts `@font-face` inlined (the stylesheet was render-blocking), gtag moved to
the `load` event, service worker switched to stale-while-revalidate for feed data.

**results.json split**: was 8.8 MB pretty-printed, downloaded and parsed in full to show one
round — ~2s to paint the Results tab even from localhost, and it also fired on the feed for
anyone following riders. `scripts/split-results.js` now derives `public/results/index.json`
(under 1 KB) + `public/results/<year>.json` (minified, ~100–350 KB).

- Opening the app: index + current season only, **8.8 MB → 314 KB**.
- Tapping an older year: that season alone, on demand.
- Rider search / venue history: full archive, loaded on entering those views only (they
  genuinely need every season) — shown partial-then-repainted, without stealing search focus.
- Year bar comes from the index, so every season is tappable before its file exists locally.
- Both results workflows run the split and commit `public/results/` alongside results.json.
- Stale-first paint is paired with `revalidateSeason()` / `revalidateResultsIndex()`, so a
  round that lands mid-session repaints instead of waiting for the next app open. Guarded:
  only repaints the view in front of the user, and only follows a new round for someone
  already on the latest one.

---

## Riders tab offline — fixed (2026-09-03)

`riders.json` was fetched with `?t=` + timestamp on every load. A fresh URL never matches a
cached entry, so the service worker's copy was write-only and the tab showed "Riders
unavailable" offline. Now fetched clean (worker serves it stale-first) with an explicit
`revalidateRiders()` afterwards, the same shape as the feed and results shards. Also added to
`STATIC_ASSETS`, so it works offline even for someone who never opened the tab. Cache v15.

## Pits tab offline — fixed (2026-09-03)

Same root cause as Riders: `directory.json` and `watch.json` were fetched with `?t=` +
timestamp, so the cache-first default degraded to network-only and the tab rendered its
"Loading…" placeholders forever with no network. Both now fetched clean, added to the
worker's stale-while-revalidate list and to `STATIC_ASSETS`, with `revalidatePits()` fetching
past the worker afterwards. Cache v16.

Every app data file now follows one pattern: fetch clean → worker serves stale-first →
explicit `?t=` revalidate → repaint only if the data moved and only if that view is on screen.
See `revalidateFeed()`, `revalidateSeason()`, `revalidateResultsIndex()`, `revalidateRiders()`,
`revalidatePits()`. The whole app is now usable offline.

---

## Provisional results state — shipped (2026-09-03)

The pipeline records `status` and `fetchedAt` per round, and the UI read neither — every
`.status` in index.html was an HTTP response code. A round captured mid-session rendered
identically to a signed-off one.

`roundState()` + `.rs-state` now badge the results header:
- `status: 'Live'`, round date today or later → **In progress**
- `status: 'Live'`, round date past → **Provisional** (captured mid-session, never confirmed)
- Anything else → **no badge**. 136 of 143 rounds have no status; labelling the 7 `Confirmed`
  ones would imply something false about the rest. Silence is the honest default.

Both carry a "Last updated <local time>" from `fetchedAt`.

### Pipeline gap this exposed
Val di Sole 2026-08-29 (Worlds) is committed with `status: 'Live'` and `fetchedAt`
2026-08-28 — captured mid-session by the Tissot fetcher and never re-fetched to confirm.
The badge is correct and will stay until something re-runs the fetcher for that round
(`node scripts/tissot-fetcher.mjs 2026 --merge`, then `node scripts/split-results.js`).

Worth deciding: nothing currently re-fetches a round after race day to pick up protests,
DSQs or timing corrections. `fetch-results.yml` is keyed to race days, so a round that
finishes in a `Live` state stays that way. A follow-up pass a day or two after each round
would close it.

### Not covered
Standings and the venue cross-year view compute from the same rounds but show no state.
If a provisional round feeds the championship table, that table is provisional too.

---

## Shorts player — shipped (2026-09-03)

Full-screen vertical continuation player over the Shorts strip. Tap a card → fullscreen at
that clip → it plays → **when it ends the next one arrives on its own**. Swiping is the
override, not the primary motion. Cache v18.

### Decisions
- **Finite, not infinite.** Slide 21 is an end card ("That's all the Shorts" → back to feed).
  Looping is inbox behaviour; ending is newspaper behaviour. This also made the 20-clip pool
  shippable now, so pool depth became a tunable rather than a blocker.
- **Sound: dedicated speaker button.** Tap the video = play/pause; tap the speaker = sound.
  Two gestures, two meanings. Preference persists in localStorage.
- **YT.Player, not raw <iframe>.** Required for onError (embed-blocked clips), onStateChange
  → ENDED (which IS the auto-advance), and destroy() (clearing src leaves audio alive).

### What the code had to work around
- **Native smooth scrolling is a no-op inside a mandatory-snap container.** Both
  `scrollIntoView({behavior:'smooth'})` and `scrollTo({behavior:'smooth'})` do nothing.
  `spScrollToSlide()` animates scrollTop on a timer with snap disabled for the duration.
- **requestAnimationFrame never fires in a backgrounded/offscreen webview**, which latched
  the animation flag and wedged every later advance. Hence a timer, and an idempotent
  `spStopAnim()`.
- **Don't wait on IntersectionObserver for a scroll you initiated** — it can lag badly.
  Auto-advance calls `spSetActive()` directly; the observer only handles user swipes.
- **Unmuted autoplay can be refused** even with a stored preference. `spStart()` falls back
  to muted playback and resets the control, rather than showing a frozen first frame or
  claiming sound is on when it isn't.

### Measured
19 of 20 clips are embeddable; one UCI clip returns error 150 (owner disabled embedding).
The skip path handles it — with a bare iframe that clip would be a dead black slide.

### Fixed on first real-device use (v20)
`.sp-tap` — the invisible full-slide play/pause layer — was `z-index: 2` while `.sp-overlay`
had none, so the tap layer sat on top and swallowed the "Watch on YouTube" link. The overlay
is now `z-index: 3`; it stays transparent to taps, only its children take them. Caught only
on a phone, because the failure is a tap that silently does nothing.

Also: a dead slide has no player, so its tap layer had nothing to toggle. Tapping anywhere on
an embed-blocked clip now opens it on YouTube, and the message says so.

### YouTube chrome removed (v21)
Second device report: YouTube's own controls rendered but did nothing — no fullscreen, no
scrubbing, no audio menu. Same root cause as the link bug one layer deeper. The `.sp-tap`
layer is what keeps vertical swiping working; without it the iframe captures the gesture and
you cannot move between clips at all. So YouTube's controls can never receive a tap while
that layer exists.

Rendering dead controls is worse than rendering none, so `controls: 0` (plus `fs: 0`,
`disablekb: 1`, `iv_load_policy: 3`). We supply play/pause, sound and a slim read-only
progress bar; full controls live behind "Watch on YouTube".

**Trade-off worth revisiting:** scrubbing and native fullscreen are gone inside the player.
The alternative is dropping the tap layer and losing swipe-between-clips, which would remove
the entire point of the feature. A draggable scrub on our own progress bar is possible later
if it's missed — horizontal drag doesn't conflict with the vertical snap.

### Interaction model — settled (v22)
Three device reports drove this: sound was undiscoverable, the video rendered postage-stamp
sized, and YouTube's chrome kept reappearing.

| Gesture | Does |
|---|---|
| Tap anywhere on the clip | Toggle sound |
| Swipe up / down | Previous / next clip |
| Swipe down at the top of the first slide | Close |
| Speaker button (top left, 44px) | Toggle sound |
| ✕ (top right) | Close |
| "Watch on YouTube" (bottom left) | Open on YouTube |
| Clip ends | Auto-advance |

**Tap is sound, not play/pause.** Pausing summons YouTube's paused overlay — title, share
arrow, YouTube logo — which `controls:0` does not suppress and we cannot dismiss. Never
pausing keeps that chrome off screen. Stopping is what the swipe and ✕ are for.
**Trade-off:** there is no pause. Revisit if it is missed.

**Frame fills the viewport.** It was `aspect-ratio: 16/9`, i.e. ~210px tall on a phone — and
YouTube then fitted the *portrait* clip inside that short box, so a Short rendered about
290px wide adrift in black. Nested letterboxing. The player fits a clip to whatever box it is
given, so a full-screen box needs no orientation detection: portrait clips run near
full-height, landscape full-width and centred.

**Sound state is read from the player, not from our intent.** A browser can refuse to unmute;
a control claiming sound is on over a silent clip is worse than the silence. The 250ms ticker
syncs the icon and the prompt from `player.isMuted()`, so a refused unmute brings the prompt
back and one more tap retries with a fresh gesture. The stored preference is no longer
discarded when that happens.

### Sound carry-over across clips (v23)
Sound would not persist to the next short, and took two taps to restore on each one.

Three causes, all in the same loop:
1. `spToggleSound` flipped our stored *intent*. After a refused unmute, intent said "on"
   while the player was muted — so the first tap muted something already silent and only the
   second turned sound on. It now derives the new state from `player.isMuted()`, so one tap
   always does the obvious thing.
2. The mute fallback was a blind 1s snapshot, so a clip that was merely slow to buffer got
   muted for it. It is now cancelled by the `PLAYING` state event and given 2.5s.
3. Nothing re-applied the setting to a new clip. Every player is created muted — unmuted
   autoplay is refused before a gesture — so the unmute has to be redone per clip, and it
   only reliably takes once the clip is actually playing. `onStateChange` → `PLAYING` now
   re-applies it.

### Autoplay and the second tap (v24)
Report: each short arrived paused — tap once to play, again for sound.

Root cause of the paused arrival: **the YouTube API was loaded lazily**. `loadYouTubeAPI`
calls back synchronously only once the script is in; on a fresh app open the first Shorts tap
went through an async script download, so the player was constructed in a later callback with
the user gesture already gone — and iOS only grants autoplay to a player created synchronously
inside a gesture. Every later mount happens in a scroll callback, which has no gesture at all,
so nothing ever autoplayed.

Fixes:
- Warm the API 1.2s after `load`, so a tap creates its player synchronously. Verified: right
  after the click `spPlayers[0]` is a real player object, where it used to be the string
  `'pending'`.
- `onStateChange` → `PLAYING` now unmutes **unconditionally** when sound is on. It was gated
  on `isMuted()`, which can report false immediately after a muted start — that gate was the
  second tap.
- One `playVideo()` retry at 700ms for a neighbour player that ignored an early call, well
  ahead of the 2.5s mute fallback.

**Still device-dependent.** If clips remain paused, the browser is refusing muted autoplay
outright — check Low Power Mode (disables all autoplay) and Settings → Safari → Auto-Play.
In that case one tap per clip is the floor, and it should now be one tap, not two.

### Not verified in the preview pane
Whether playback actually starts on a real user tap. The pane blocks autoplay and synthetic
clicks grant no user activation, so `playerState` stays -1 there. **Needs a check on a real
phone.** Everything else — advance, 3-player windowing, teardown, seen state, end card,
close/restore, error skip, sound persistence — is verified.

### Follow-ups
- Store `durationSeconds` in cache.json. `youtube-fetcher.js` already fetches it to compute
  `isShort` and throws the number away. Would allow a progress hint and filtering the
  ~3-minute UCI clips out of the swipe loop.
- Pool is 20, capped by `MAX_ITEMS_PER_CATEGORY` (not the age window — see the PBI 1 review).
  A shorts-specific cap is the one-line unlock if the player proves worth deepening.
- `shorts_open` / `shorts_view` / `shorts_advance` / `shorts_complete` gtag events are wired,
  so the engagement question is answerable rather than a guess.

---

## App shell network-first — fixed (2026-09-03)

The Shorts player shipped and the installed PWA still showed the old bottom sheet. The
deployed HTML was correct; the phone was running a cached shell.

`/` and `/index.html` were precached **cache-first**, so every deploy was one launch behind —
including the launch where you open the app to look at the thing that just shipped. The
failure is invisible: the app looks fine, it is just old. It also cost several misleading
test cycles during the player build, where fixes appeared not to work because the old shell
was being measured.

Navigations are now network-first with a 2.5s timeout falling back to cache (v19). Online you
are always on current code; offline still opens instantly from cache. Costs one ~31KB gzipped
round trip at launch — data still paints immediately from its own stale-while-revalidate
caches, so the perceived change is small.

Verified: edit a file, reload with the worker still installed and controlling, change appears
— no unregister, no cache clear, no version bump. Then with the server stopped, the full
shell still loads from cache.

Note this does not retroactively fix a device already holding the old cache-first worker:
that worker serves its cached shell one last time, and the new one takes over on the launch
after. One close-and-reopen, then permanent.

---

## Race Calendar 2027 (reference)
Source of truth is `CALENDARS[2027]` in `scripts/results-fetcher.mjs`; dates here are finals day.
| Round | Venue | Weekend | Finals | Slug |
|---|---|---|---|---|
| R1 | Loudenvielle-Peyragudes | May 29–30 | 2027-05-30 | loudenvielle-2027 |
| R2 | Saalfelden Leogang | Jun 11–13 | 2027-06-13 | leogang-2027 |
| R3 | Les Gets | Jun 18–20 | 2027-06-20 | les-gets-2027 |
| R4 | La Thuile | Jul 2–4 | 2027-07-04 | la-thuile-2027 |
| R5 | Pal Arinsal | Jul 9–11 | 2027-07-11 | pal-arinsal-2027 |
| R6 | Lenzerheide | Aug 20–22 | 2027-08-22 | lenzerheide-2027 |
| Worlds | Les Gets (UCI Cycling Worlds, Haute-Savoie Mont-Blanc) | Aug 26–28 | 2027-08-28 | les-gets-wch-2027 |
| R7 | Val di Sole | Sep 10–12 | 2027-09-12 | val-di-sole-2027 |
| R8 | Whistler | Oct 2–3 | 2027-10-03 | whistler-2027 |

Les Gets hosts both R3 (June) and Worlds (August). Worlds slugs carry `-wch-` so the two can never merge; `results-fetcher.mjs` skips Worlds (Tissot covers it) and `tissot-fetcher.mjs` matches a stored Worlds round by event type. The `round` numbers in `CALENDARS[2027]` count Worlds in sequence (1–9), as 2026 did.

## Race Calendar 2026 (reference)
| Round | Venue | Qual | Finals | Slug | Results |
|---|---|---|---|---|---|
| R1 | Mona YongPyong | 2026-04-30 | 2026-05-01 | race-of-south-korea-2026 | ✅ |
| R2 | Loudenvielle | 2026-05-23 | 2026-05-28 | loudenvielle-2026 | ✅ |
| R3 | Leogang | 2026-06-12 | 2026-06-13 | leogang-2026 | ✅ |
| R4 | Lenzerheide | 2026-06-20 | 2026-06-21 | lenzerheide-2026 | — |
| R5 | La Thuile | 2026-07-04 | 2026-07-05 | la-thuile-2026 | — |
| R6 | Pal Arinsal | 2026-07-11 | 2026-07-12 | pal-arinsal-2026 | — |
| R7 | Les Gets | 2026-08-21 | 2026-08-22 | les-gets-2026 | ✅ (DataRide — race-results API outage) |
| Worlds | Val di Sole | 2026-08-28 | 2026-08-29 | val-di-sole-2026 | — |
| R8 | Whistler | 2026-09-26 | 2026-09-27 | whistler-2026 | — |
| R9 | Lake Placid | 2026-10-03 | 2026-10-04 | lake-placid-2026 | — |

---

## PBI 49 — Crawlable results URLs (SEO re-architecture)

**Status:** Open. Raised 2026-09-15 during a pre-Whistler review. Do NOT start before the
Whistler/Lake Placid rounds are done — this is an architecture change, not a race-week task.

**What:** Give each round and each rider a real, server-rendered URL so search engines can
index the results database instead of a single JavaScript shell.

**Why:** The site is a single page. Every result is reached by tapping through tabs, and all
content arrives via `fetch()` after load, so there is exactly one indexable URL
(`trackwalk.racing/`) no matter how much data sits behind it. Nobody searching "Leogang 2026
downhill results" or "Jackson Goldstone results" can land on us, because there is no page for
either query to match. The 18-season database is the most linkable, most searchable thing
Trackwalk has and it is currently invisible to search.

Related, already fixed 2026-09-15 (`a220f5f`): robots.txt had `Disallow: /public/`, which
blocked the very JSON the page renders from — Googlebot was seeing a 583-character "Loading
race feed" shell. That fix lets Google render the *feed*; it does not create URLs for results.
This PBI is the other half.

**Logic:** Pre-render static HTML at build time from `public/results.json` — no server, no
framework, keep the vanilla/GitHub Pages model. A generator script (`scripts/build-pages.js`,
sibling to `split-results.js`, run in the same workflow step right after it) walks results.json
and writes:

  /race/<slug>/index.html        e.g. /race/leogang-2026/   — one round, all sessions
  /rider/<slug>/index.html       e.g. /rider/jackson-goldstone/ — full career table

Each generated page is a complete, readable HTML document: real `<h1>`, a real `<table>` of
results, `<title>`/`<meta description>`/canonical of its own, and JSON-LD (`SportsEvent` for a
round, `Person` for a rider). It must make sense with JavaScript switched off — that is the
entire point. Progressive enhancement on top: a small inline script can hand off into the SPA
so navigation stays fast for humans.

Then wire them together, or the pages stay orphans:
  - link rounds and riders from the SPA views (the `.rvc-venue-name` element already exists)
  - extend `sitemap.xml` from one URL to every generated page (regenerate in the same script)
  - reuse `scripts/lib/canon.mjs` for rider-name → slug so slugs match stored canonical names
    and do not fragment across spelling variants

Scale check: ~18 seasons x ~10 rounds ≈ 180 round pages, plus riders (cap to those with a real
result history, not every DNS in the database — a few thousand pages is fine for GitHub Pages,
tens of thousands is not). Decide the rider cutoff before generating.

**File:** `scripts/build-pages.js` (new), `.github/workflows/fetch-results.yml` and
`dataride-fetch.yml` (run it after `split-results.js`), `sitemap.xml` (generated, stop hand-
maintaining), `index.html` (links into the new URLs), `docs/architecture.md`.

**Done when:**
- `/race/leogang-2026/` and `/rider/jackson-goldstone/` return full results in `curl` output
  with no JavaScript executed
- every generated page carries a self-canonical, and the SPA's `?v=` links still canonicalize
  to root
- `sitemap.xml` lists every generated page and is regenerated by the same script
- Search Console URL Inspection on a sample round page shows the results table in the
  rendered HTML
- a results merge followed by `node scripts/build-pages.js` updates the affected pages and
  leaves the rest byte-identical (so the hourly workflow does not churn commits)

**Watch out for:** the generator runs inside the race-day workflow, so it must be fast and must
never fail the results commit — if page generation throws, the results still need to land.

---

## PBI 50 — Move trackwalk.racing DNS to Cloudflare

**Status:** **Done** — raised 2026-09-15, landed a few days before 2026-09-22 and verified that
day. It went ahead of the Whistler/Lake Placid hold below and caused no incident; the hold is kept
in the text as written for the record, not as live advice.

The remaining hold that still stands is #49 — do not start it before Whistler (09-27) and Lake
Placid (10-04) are done.

**What:** Move `trackwalk.racing` DNS from Porkbun's nameservers to Cloudflare, keeping GitHub
Pages as the origin.

**Why:** Three reasons, in order of how much they actually matter.

1. **It unblocks #41.** The dynamic OG image for `?v=` video shares needs a Cloudflare Worker
   bound to a route on `trackwalk.racing`. Worker routes require the domain to be on Cloudflare —
   `workers.dev` is not enough. #41 is currently unbuildable for this reason alone. (The existing
   `helltrack-rss` Worker is unaffected: it is called server-side from CI by URL, no route needed.)

2. **GitHub Pages will not let you set a single HTTP header.** Live response today is fixed at
   `cache-control: max-age=600` with no way to change it, and no way to add `X-Robots-Tag`, CSP,
   HSTS, or long-lived immutable caching for the JSON shards. Cloudflare Transform/Response
   Header Rules give all of it. This becomes more relevant with #49, where generated pages want
   different cache behaviour from the hourly-refreshed feed.

3. **Consolidation.** `helltrack.app` is already on Cloudflare (that is where its 301 to
   trackwalk.racing lives). Two registrars' DNS panels for one project is a thing to forget.
   Porkbun stays the registrar either way — this changes nameservers, not ownership.

Not a reason: performance or TLS. GitHub Pages already fronts the site with a CDN and valid
HTTPS. Do not sell this to yourself as a speed win; it is a capability win.

**Logic:**
1. Add `trackwalk.racing` to Cloudflare, let it import existing records, and verify against
   Porkbun before switching: apex `A` → `185.199.108.153`, `.109.153`, `.110.153`, `.111.153`;
   `www` `CNAME` → `bscharenberg.github.io`. Re-add the Google Search Console `TXT` if it exists
   by then — an import can miss records added the same day.
2. Change nameservers at Porkbun to the two Cloudflare ones. Propagation is usually minutes but
   allow up to 24h; do it on a weekday with no race.
3. **Set SSL/TLS mode to Full (strict) before proxying anything.** "Flexible" against a GitHub
   Pages origin that redirects to HTTPS produces an infinite redirect loop. This is the single
   most common way this migration breaks.
4. Expect a fight over the certificate: with the orange cloud on, GitHub cannot complete its
   Let's Encrypt HTTP-01 challenge, so "Enforce HTTPS" in repo settings can fail or later fail to
   renew. Either keep DNS-only (grey cloud) — which gets you Worker routes and consolidation but
   not header rules — or proxy and let Cloudflare terminate TLS, having confirmed GitHub's cert
   is already provisioned first.
5. Keep the `CNAME` file in the repo root. Removing it unsets the custom domain on GitHub Pages.
6. Afterwards, re-check `robots.txt`, `sitemap.xml`, and `/public/*.json` all still serve 200,
   and re-run the live robots policy check.

**File:** no repo changes expected beyond possibly `CNAME`. This is infrastructure. Record the
outcome in `docs/decisions.md`.

**Done when — verified 2026-09-22:**
- [x] `dig +short NS trackwalk.racing` → `laylah.ns.cloudflare.com`, `nikon.ns.cloudflare.com`
- [x] apex serves 200 over HTTPS, no redirect loop; `www` 301s to apex
- [x] `robots.txt`, `sitemap.xml`, `public/cache.json`, `public/results/index.json` all 200
- [ ] a Worker route bound to `trackwalk.racing/*` — **not yet tested**; #41 is unblocked in
      principle but nothing has been bound, so treat this as unproven until #41 is built
- [x] helltrack.app → trackwalk.racing 301 still works

**Note:** the site is proxied (`server: cloudflare`, `cf-ray` present), but responses still carry
GitHub Pages' `cache-control: max-age=600`. Reason 2 above — custom headers and long-lived
immutable caching for the JSON shards — is now *possible* but not *done*. No Transform or
Response Header Rules have been added yet.

**Watch out for:** doing this and #49 in the same change. Land the DNS move, confirm it is
boring for a week, then build on it.

---

## PBI 51 — Live results on race day

**Status:** Open, raised 2026-09-16. **Highest-value item before Whistler (finals 2026-09-27).**
Sized L, but it splits into three independent parts and Part A alone fixes most of the lag.

**What:** Get race results in front of users within a couple of minutes of ChronoRace publishing
them, and make the app show that it is updating, so there is a reason to keep reopening it.

**Why:** This is the retention hook. A results database people check once is a reference; results
that move while you watch are a habit. Whistler is the first round with stickers pointing at the
app, so it is the one weekend where being slow is expensive.

### The actual bottleneck (measured 2026-09-16, not assumed)

`fetch-results.yml` asks for `*/10 * * * *`. Over a 202-hour window it produced **59 runs — a 5%
fire rate, averaging one run every 206 minutes, with gaps up to 410 minutes.** Every run
succeeded; nothing is failing. GitHub simply drops most scheduled runs, and it throttles
high-frequency crons hardest — `refresh.yml` at hourly fires ~24%, this at 10-minutely fires ~5%.

**So on race day, results could land up to ~7 hours after ChronoRace publishes them.** No amount
of source or frontend work fixes that; the scheduler is the constraint. Tightening the cron will
not help either — asking more often is what causes the throttling.

### Part A — stop depending on GitHub's scheduler (the fix that matters) — SHIPPED 2026-09-16

Shipped as `.github/workflows/live-results.yml`. Verified in a sandbox with stubbed fetchers: a
simulated ChronoRace 503 on one pass was logged and the loop continued; a pass with no change
produced no commit; a pass with a change committed results.json and the rebuilt shard together
and pushed first attempt; the job exited at its budget and wrote a step summary. Original plan
follows, for Parts B and C context.

Replace race-day polling with ONE long-lived job that polls internally. A GitHub Actions job can
run up to 6 hours, so a single `workflow_dispatch` on race morning covers a race day without the
scheduler ever being consulted again.

New `.github/workflows/live-results.yml`, manually dispatched with `venue_slug` and an optional
`minutes` (default 300):
  - loop until the budget expires: run `chronorace-fetcher.mjs <year> --merge`, then
    `tissot-fetcher.mjs` if the round is Worlds, then `split-results.js`
  - commit + push only when the diff is non-empty (reuse the commit-then-rebase-with-retries
    block from `fetch-results.yml`; do NOT reintroduce stash-around-rebase, see decisions.md)
  - sleep ~120s between passes
  - never let one bad pass kill the loop — wrap each fetch so a transient 5xx is logged and
    retried next pass rather than ending the job
Keep the existing `fetch-results.yml` exactly as it is as the unattended safety net.

Alternative if a manual dispatch is too easy to forget: a Cloudflare Worker Cron Trigger calling
GitHub's `workflow_dispatch` API. Cloudflare's cron is far more reliable than GitHub's — but it
needs a stored GitHub token and, for a route, punchlist #50. Start with the dispatched loop.

### Part B — make the app refresh itself while a round is live — SHIPPED 2026-09-16

Smaller than this spec assumed: `revalidateSeason()` already did the cache-busted fetch, the
no-op-when-unchanged diff, and the rules about not yanking the round out from under someone. It
only needed a `force` option to bypass its once-per-session guard, plus a timer and the guards
below — about 45 lines, not a rewrite.

Verified in-browser across six lifecycle cases: starts on a live round in the Results tab; stops
immediately on leaving the tab; restarts on return; stops when the round stops being Live; stays
off when the tab is hidden; stays off for a Provisional (past-dated) round. One fetch per poll.
Original plan follows, for Part C context.

Today nothing polls: `revalidateSeason()` runs on open, and a user staring at the results tab
during finals sees a frozen screen until they reload. The `roundState()` "In progress" /
"Provisional" badge already exists — it is just never updated after first paint.

  - when the visible round's `roundState()` is "In progress", poll `seasonUrl(year) + '?t=' + Date.now()`
    every ~60s (the `?t=` is required — the service worker serves the cached shard otherwise)
  - only while `document.visibilityState === 'visible'`; stop on hide, resume on show, and always
    clear the timer on tab change so it cannot leak
  - repaint only when the payload actually changed, so the list does not flicker or fight scroll
  - surface it honestly: keep the existing badge, refresh its `Last updated` stamp, and do not
    claim "live" when the last successful fetch is old

### Part C — tell people it is worth coming back — SHIPPED 2026-09-16

Shipped as the `#next-round` strip, which does double duty: a "Next round · Whistler · 11 days"
countdown normally, and a tappable "Racing now · <venue> · Live" during a race, plus a pulsing
dot on the Results tab so the live state reads from anywhere in the app. Tapping lands on the
round actually racing, not wherever the user left the Results tab.

This also removed a real bug. The countdown needed a schedule, which `public/results/` cannot
provide (it only holds rounds that already happened), so `public/calendar.json` is now generated
by `scripts/build-calendar.mjs` from the fetcher's own `CALENDAR_2026`. index.html had its own
hardcoded copy of that calendar and **six of its ten dates were a day wrong** — Mona YongPyong,
Lenzerheide, La Thuile, Pal Arinsal, Les Gets and Val di Sole — and it was user-visible in the
"Next race" line. The hardcoded copy is gone. Original plan follows.

  - a small "In progress" marker on the Results tab itself, so it is visible from the feed
  - once Part B is in, the existing `fetchedAt` stamp becomes meaningful and should be shown

**Files:** `.github/workflows/live-results.yml` (new), `index.html` (polling + badge),
`docs/architecture.md`, `docs/dev-workflow.md` (how to start it on race morning).

**Done when:**
- a dispatched live-results run polls for its full budget, commits only on change, and survives a
  transient fetch failure
- end-to-end lag from a ChronoRace update to a repainted open browser is under ~5 minutes
- an open results tab repaints without a manual reload, and stops polling when hidden
- the round badge and its `Last updated` stamp reflect the newest successful fetch
- `fetch-results.yml` is unchanged and still runs as the safety net

**Watch out for:**
- the 6-hour job cap: budget 300 minutes, and start it before qualifying rather than mid-session
- push races with `refresh.yml`, which now runs at `:13`/`:43` — the retry loop handles it, but do
  not remove it
- GitHub Pages deploy adds ~1 minute after each commit; that is the floor on end-to-end lag
- do not poll from the client every few seconds; Pages is CDN-cached and it will not be fresher

---

## PBI Format (for handoff to Claude Code)
When ready to build, write:
- **What**: one sentence
- **Why**: user/product reason
- **Logic**: exact change needed
- **File**: which file(s)
- **Done when**: specific, testable criteria

## Fixed: round dates (2027-01-02)

Stored DataRide dates were a day early wherever Swiss midnight was read as UTC (`jsonDate()` in
`dataride-fetcher.mjs`). Les Gets 2023 and Champéry Worlds 2025 were off by about a week, and
Loudenvielle 2026 was stored as 05-28 when it was raced 05-31. All corrected in `results.json`.

`scripts/canon/race-days.json` holds the verified day for each round and where it was checked. The
DataRide import now uses it first, because DataRide only gives the last day of the whole event,
which is often the cross-country day. Add a line there for each new round. `chronorace-fetcher.mjs
--merge` still never overwrites a stored date.

## Open: 2027 finals days may be a day late

`public/calendar.json` (built from `CALENDARS[2027]` in `results-fetcher.mjs`) puts 2027 finals on a
**Sunday** at Leogang, Les Gets (June), La Thuile, Pal Arinsal, Lenzerheide and Val di Sole. Those
venues' 2026 finals were on **Saturdays** (Val di Sole's was Worlds). If 2027 follows the same
pattern, the app's "Next race" countdown is a day late for them.

No day-by-day 2027 schedule had been found as of 2027-01-02, so the dates stand. When the UCI
publishes each schedule, check the DH finals day, correct `CALENDARS[2027]` and rerun
`node scripts/build-calendar.mjs`. Don't change a date without a source.

## Results pipeline, as it stands

Three same-day sources, each covering what the others cannot, plus a delayed backstop:

| Source | Covers | Wired into |
|---|---|---|
| `results-fetcher.mjs` (ucimtbworldseries.com) | World Series | fetch-results.yml, every 10 min on race days |
| `tissot-fetcher.mjs` (prod.server.tissottiming.com) | **World Championships** | same |
| `chronorace-fetcher.mjs` (results.chronorace.be) | World Series | same |
| `dataride-fetcher.mjs` (dataride.uci.ch) | everything, days late | dataride-fetch.yml, 6-hourly, `--fill-gaps` only |

ucimtbworldseries.com no longer serves its SPA shell — as of 2026-09-22 it returns valid JSON
again — but it is still unusable: every round comes back empty. Completed rounds return
`{"error":false,"results":null}` and unraced ones `{"error":false,"results":[]}`. Checked against
Les Gets, Haute Savoie and Val di Sole, and against slug variants in case of a rename; all null.
So the symptom changed but the conclusion did not. The old note said it
has not recovered. The pipeline no longer depends on it.

`preflight.yml` runs Mondays 12:00 UTC and opens an issue if a round inside a two-week horizon
has no reachable same-day source. Check by hand any time:

```
node scripts/preflight-check.mjs --year=2026            # what the weekly alarm sees
node scripts/preflight-check.mjs --year=2026 --all      # every round
node scripts/chronorace-fetcher.mjs 2026 --preflight    # ChronoRace detail
```

Known: Whistler (wbd-2026-13) and Lake Placid (wbd-2026-14) return 500 from ChronoRace's
competition-list as of 2026-08-29. Expected for rounds weeks out — every past round is READY —
but re-check inside race week.

---

## PBI 58 — A safety net for shipping to real users

**Status:** Open. Raised 2026-09-25, the day Trackwalk first had venue traffic and QR stickers
pointing at it. Not before Lake Placid (10-04) unless something breaks first.

**What:** Three layers so that a bad push is noticed, ideally prevented, and quickly undone.

**Why:** Everything ships from one `index.html`. A thrown error does not degrade one feature, it
blanks the app. Until now the only consequence of that was Bryon seeing it. From today there are
strangers who scanned a sticker, and the current position is: nothing tests a change before it is
pushed, nothing reports an error from the live site, and rollback has never been rehearsed. Also
worth naming: the service worker serves the shell network-first, so a broken deploy reaches
everyone on their next launch rather than being held back by cache — which cuts both ways, since
a revert reaches them just as fast.

**Logic — in priority order. Layer 1 is worth more than the other two combined.**

1. **Know when it breaks.** Add a `window.addEventListener('error')` and
   `'unhandledrejection'` handler that forwards to GA4 as a `js_error` event with message, source
   file and line. GA4 is already on the page (`G-4EY22R6D2J`), so this is a few lines and no new
   infrastructure. Right now a JS error on a stranger's phone is invisible forever; this makes it
   a number that shows up in Realtime within minutes. Sample or cap it so one looping error cannot
   flood the property.

2. **Catch it before pushing.** `scripts/smoke-test.mjs`: load the local page in headless
   Chromium (Playwright as a devDependency) and assert the things whose failure would be
   catastrophic and silent — feed renders at least one card, each of the four tabs switches
   without a console error, the results table renders rows for a known season, the signup form is
   present with its Loops endpoint, and zero uncaught errors throughout. Run it before every push.
   Wire it into `preflight.yml` afterwards if it proves useful; local first, because a CI job that
   cannot block a GitHub Pages deploy is theatre.

3. **Make rollback boring.** Document the exact revert-and-push sequence in `dev-workflow.md`
   with the real propagation time measured once, so that under pressure it is a copy-paste rather
   than a decision. Related: consider wrapping `renderFeed()` and the results render in a
   try/catch that shows a small "couldn't load — reload" state instead of a blank screen, so a
   future failure degrades rather than disappears.

**Explicitly not doing yet:** a staging environment. A preview deploy on a subdomain is possible
now that DNS is on Cloudflare, but it is the most work and the least value of the four ideas for
a one-person project — the smoke test catches the same class of problem earlier and cheaper.

**File:** `index.html` (error handler), new `scripts/smoke-test.mjs`, `package.json`
(devDependency + script), `docs/dev-workflow.md` (rollback). No data or workflow changes.

**Done when:**
- A deliberate thrown error on a local build produces a `js_error` event visible in GA4 Realtime
- `node scripts/smoke-test.mjs` passes on current main, and fails when a render function is
  deliberately broken — proving it can actually catch something
- The rollback sequence is written down and has been run once for real, with the propagation
  time recorded
- Neither addition changes anything a user sees on a working build

**Watch out for:** the error handler itself becoming the bug. Keep it dependency-free, wrap it in
its own try/catch, and never let it throw or block rendering.

---

## PBI 60 — Make the content refresh actually run

**Status:** Open, raised 2026-09-25. Do not add or edit a workflow during a race weekend; land
this after Lake Placid (10-04) unless content staleness becomes visibly painful first.

**What:** Stop depending on GitHub's `schedule:` for content freshness.

**Why:** The cron claims twice an hour and delivers roughly once every four. The numbers are in
the backlog row above. This is the same failure the results pipeline already worked around; the
content pipeline never got the same treatment.

**Options, cheapest first:**

1. **Manual dispatch** (available today, no code). Run `refresh.yml` by hand, or run
   `node scripts/build-cache.js` locally and push — identical output to what the bot commits.
   Fine as a race-weekend stopgap, useless as a system.

2. **Self-polling dispatched job**, the shape `live-results-auto.yml` already proves: one job
   that loops internally for N hours calling the build every ~10 minutes, instead of trusting N
   separate fires. Keeps everything inside GitHub, no new credentials. Costs a long-running
   Actions job, so it suits race weekends rather than every day.

3. **External trigger** (recommended as the durable fix). A Cloudflare Worker Cron Trigger —
   reliable, unlike GitHub's scheduler — calling GitHub's `repository_dispatch` API every 15
   minutes, with `refresh.yml` gaining a `repository_dispatch` trigger alongside its existing
   `schedule`. Cloudflare Workers are already part of this project and the domain is already on
   Cloudflare. Cost: a fine-grained PAT with Actions write, stored as a Worker secret — the first
   credential this project holds outside GitHub and `.env`, which is the real reason to think
   before doing it.

**Recommendation:** 3, with 1 in the meantime. Keep the existing `schedule:` as a backstop when
the external trigger is in place — two unreliable-ish triggers on the same job are strictly better
than one, and the build is idempotent.

**Done when:**
- Measured gap between consecutive `chore: refresh cache` commits is under ~20 minutes for a full
  day, verified the same way the problem was found (`git log` on the refresh commits)
- The token, if option 3, is fine-grained, scoped to this repo, Actions-write only, and recorded
  in the switchover notes so it can be rotated
- A failed or throttled trigger degrades to the old cadence rather than stopping refreshes

**Watch out for:** double-committing. `refresh.yml` and the results workflows push to the same
branch; the existing rebase-and-retry logic covers it, but a faster cadence exercises that path
far more often than it has been exercised so far.
