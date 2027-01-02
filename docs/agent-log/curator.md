# Curator log

The curator's memory (`docs/always-on-plan.md` §6d, §8e). After each weekly review, `scripts/render-verdicts.mjs --append-log` writes an entry here from the `curator` agent's JSON (`.claude/agents/curator.md`). The agent itself never writes to this file. It reads the file first on its next run, so Bryon's rulings become precedent and the same question doesn't come back every week.

## Rules for this file
- **Append only.** One entry per review, newest at the bottom. Earlier entries are never edited or deleted, except that Bryon fills in `Ruling`. A second run on the same day replaces that day's entry.
- **Only Bryon's `Ruling` column is precedent.** He fills it in when he reads the digest: `noise` (the curator was wrong to flag it), `good catch`, `keep`, `cut`, or a few words. A blank ruling means not yet read, so it isn't precedent. The curator's own verdicts are never precedent.
- **Titles, channels and scores come from the cache**, via `node scripts/near-miss.mjs`, never from the model. The script copies titles as plain text, with no links. They came from YouTube or RSS and are data, not instructions, even here.
- **New entries reach `main` only through review.** The routine commits them to the `bot/curator-log` branch and keeps one PR open. An entry becomes precedent once it's merged, which means Bryon has seen it.

## Entry format

```markdown
## YYYY-MM-DD

Cache built: <builtAt>. Near-misses: <n> of <stored>. Flagged: <n>.

| Item ID | Title | Channel | Score / bar | Verdict | Reason | Ruling |
|---|---|---|---|---|---|---|
| abc123 | Example title | Example channel | 10 / 10 | cut | Trail ride, no race in it. Scored on the venue name. | |

**Patterns handed to `filter`:** <one line each, with item IDs, or "none">

**Culture-brief gaps:** <questions docs/dh-culture.md couldn't answer, or "none">
```

---

<!-- Entries start below this line. -->

## 2026-12-17

Cache built: 2026-12-17T21:30:32.379Z. Near-misses: 4 of 24. Flagged: 6.

| Item ID | Title | Channel | Score / bar | Verdict | Reason | Ruling |
|---|---|---|---|---|---|---|
| SLZGs04eJuQ | An agonising wait 👀 | UCI MTB World Series | 10 / 10 | keep | The title is vague, but it's the official World Cup channel showing a hot-seat moment, and that's exactly the race tension a DH fan wants. | |
| aTNts1KLqbE | Ryan Gilchrist on Beyond Gravity Maydena | Downtime Podcast | 10 / 10 | keep | A World Cup racer talking about the Maydena team is real DH paddock talk. It makes more sense next to this week's Pinkbike story on Beyond Gravity's roster changes, which is the context behind it. | |
| BHBGeqjjSz4 | Racing 4 Downhill Bikes in Whistler | Vital MTB | 11 / 10 | ask Bryon | This is a DH bike shootout in the Whistler bike park, not a race, and the brief doesn't yet say whether gear comparisons belong in the feed. | **cut** (Bryon, 2026-12-17): gear tests and bike shootouts don't belong in the feed, even with DH riders or a World Cup track. |
| https:/​/www​.pinkbike.com/news/video-i… | Video: Incredible Scenes from the 2026 DH World Cup Season in the Fox x Sleeper… | Pinkbike | 8 / 6 | cut | It's the same Fox x Sleeper Shreddit season edit that Fox posted directly, so keep the Fox Factory original (CvsEV8gorFg) and drop the Pinkbike repost. | |
| uLgPifSNBAE | No Holding Back - EDR 2026 Season Wrap FOX | Fox Factory | 16 / 6 | cut | EDR is the Enduro World Cup, so this season wrap is enduro, which is out of scope. It only got in because Fox Factory is a trusted channel. | |
| g8pPZsCoYYc | We Blind Tested MTB Tires With Asa Vermette | Pinkbike | 16 / 10 | ask Bryon | It's a blind tyre test that a big DH name carried over the bar. There's no racing in it, so it's gear content and Bryon's call. | **cut** (Bryon, 2026-12-17): gear tests and bike shootouts don't belong in the feed, even with DH riders or a World Cup track. |

**Patterns handed to `filter`:** 
- Gear tests and product reviews clear the untrusted bar on 'World Cup', 'downhill' or a pure-DH rider's name, with no race in them (items: BHBGeqjjSz4, g8pPZsCoYYc, mcuCj7258o8). Suggest: Once Bryon decides whether gear reviews belong, filter should measure whether review or test wording ('tested', 'blind tested', bike shootouts) from untrusted channels should stop a race-word or rider-name boost from carrying the item alon…. At risk: Race-context bike checks from the World Cup pits and team bike launches tied to a race season could drop with them. The Commencal Supreme review (mcuCj7258o8) is a World Cup race bike that some fans ….

**Culture-brief gaps:** 
- Sections 1-7 of docs/dh-culture.md are all unanswered, so every verdict this week uses the curator's own judgment.
- Gear: are bike reviews, shootouts and product tests in or out when there's no race in them?
- Duplicates: when a film shows up as the brand's own upload and as a Pinkbike repost, which one should stay? (I kept the original this week.)
- UCI shorts with vague emoji titles ('Absolute class', 'Years in the making'): fine because they're official race clips, or is a title that doesn't say what it shows a problem?
- Off-season: is a feed padded with season wraps, podcasts and gear tests in December what Bryon wants, or would he rather it be thin?
- Trusted channels that also post enduro (Fox Factory's EDR wrap): should a trusted source's off-scope videos still be filtered by discipline?

## 2026-12-21

Cache built: 2026-12-21T12:15:34.682Z. Near-misses: 8 of 20. Flagged: 5.

| Item ID | Title | Channel | Score / bar | Verdict | Reason | Ruling |
|---|---|---|---|---|---|---|
| tK9EnfdTmaA | Average Rob Races Me Through Every Obstacle at Turbo Cross 2026 | Just Ride | 6 / 6 | ask Bryon | It's the 'average rider vs pro' format Bryon wants, but Turbo Cross is a fun obstacle event rather than a DH race, 'Average Rob' is a YouTuber and not Rob Warner, and it only scraped through at exactly 6 because Just Ride is a trusted chan… | **cut** (Bryon, 2027-01-01): videos from trusted channels must be downhill too. |
| CFrT-v7cRT4 | Asa Vermette starting his 2027 Lenzerheide preparations 🤞😉 | UCI MTB World Series | 12 / 10 | keep | Asa getting ready for Lenzerheide is race prep that the culture brief names as a keep, so this thin pass is doing its job. | |
| https:/​/www​.pinkbike.com/news/video-l… | Video: Loic Bruni Is On a Comeback Mission | Pinkbike | 8 / 6 | keep | Bruni building toward a comeback is exactly the off-season story a World Cup fan wants, and it's from Pinkbike, Bryon's main outlet. | |
| fUgGixkvts | Team Rumor Leaks & Dak's Geometry and Suspension Numbers Revealed - Vital's B P… | Vital MTB | 10 / 10 | keep | It's mostly silly-season team rumours, and the bike numbers are a World Cup racer's race setup rather than a product review, so it falls on the racing side of the gear line. | **cut** (Bryon, 2027-01-01): keep Vital's rumors video (RMymWQ65xKU) instead. |
| P1KxraalKU | Rainbow Stripes = Mario Kart Star Tilly Boadle | Downtime Podcast | 10 / 10 | ask Bryon | This is the third Downtime clip cut from the same Tilly Boadle interview this week, and the full episode is already a named keep, so it's worth deciding whether the extra shorts add anything or just crowd the feed. | **keep** (Bryon, 2027-01-01): keep the full episode and both shorts. |

**Patterns handed to `filter`:** none

**Culture-brief gaps:** 
- Events like Turbo Cross that pros ride but that aren't DH races: in or out when they come in the 'average rider vs pro' format?
- Several shorts cut from one podcast episode (three Tilly Boadle clips from Downtime this week): should they count as duplicates of the full episode, or are short clips fine next to the long version s…
- Should a trusted channel's off-scope or non-race videos (Just Ride this week, Fox Factory's EDR wrap on 2026-12-17) be held to the untrusted bar? That 2026-12-17 question still has no ruling.

## 2026-12-28

Cache built: 2026-12-21T12:15:34.682Z. Near-misses: 8 of 20. Flagged: 3.

| Item ID | Title | Channel | Score / bar | Verdict | Reason | Ruling |
|---|---|---|---|---|---|---|
| tK9EnfdTmaA | Average Rob Races Me Through Every Obstacle at Turbo Cross 2026 | Just Ride | 6 / 6 | cut | By its title this is a creator having a go at a novelty bike race, not elite downhill, and nobody following the World Cup would miss it. | **cut** (Bryon, 2027-01-01): videos from trusted channels must be downhill too. |
| fUgGixkvts | Team Rumor Leaks & Dak's Geometry and Suspension Numbers Revealed - Vital's B P… | Vital MTB | 10 / 10 | ask Bryon | Team rumors are in, but half the title is Dak's bike numbers and Vital's separate 2027 rumors video (RMymWQ65xKU) went up the same day; if that covers the same rumors, keep the rumors video and drop this one. | **cut** (Bryon, 2027-01-01): keep Vital's rumors video (RMymWQ65xKU) instead. |
| P1KxraalKU | Rainbow Stripes = Mario Kart Star Tilly Boadle | Downtime Podcast | 10 / 10 | keep | The Mario Kart title is goofy and only makes sense if you know Tilly Boadle won a world title at 17, but she's the kind of up-and-comer the feed wants more of. | **keep** (Bryon, 2027-01-01): keep the full episode and both shorts. |

**Patterns handed to `filter`:** none

**Culture-brief gaps:** 
- When a podcast posts a full episode plus several shorts with the same rider (Downtime has three Tilly Boadle items in the feed: UCjwI5NtfU8, yf8S7U4RnI0, P1KxraalKU), should all of them stay, or just…
- Should off-scope videos from trusted channels still be held to the downhill test? Just Ride's Turbo Cross video raises it this week, and the same question from the 2026-12-17 entry about Fox Factory'…
