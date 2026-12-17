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
