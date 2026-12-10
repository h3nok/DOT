# ADR-0063: The home page features one piece of the author's writing

- **Status:** Proposed
- **Date:** 2026-12-09
- **Deciders:** Founder, asking to "start featuring my latest essay etc on the home screen"
- **Extends:** ADR-0044 (personal platform: finite destinations for work, writing and conversation), ADR-0021 (steward-editable content)
- **Keeps:** ADR-0022 (one primary action at the door), ADR-0026 (the theory's outside-to-inside order), ADR-0055 (sparse hero)

## Context

The author now writes and publishes from the Studio: essays, case studies and letters, the
first released on 2026-12-09. The home page did not say any of it existed. The only path
was the "Essays" link in the colophon, at the foot of a long page. A reader arriving at the
door could not tell the author was writing now.

The laws constrain how writing may appear on the home page. A feed or a stack of recent
posts is an engagement surface (L2, L3). Ranking by reads, a "trending" choice, counts or
"new!" urgency are forbidden (L2, L5, L6). The founder's design rule is one concept per
viewport. The door's single primary action stays Read Book One.

## Decision

1. **One piece, one screen.** The screen directly after the hero (`#latest-writing`) holds
   exactly one piece. It shows the piece's format and series, its own title and summary,
   its date, one action into it, and a quiet link to the whole archive (`/blog`). It is
   built from a new Attention OS primitive, `attention-os/feature/FeaturedReading` (P3).
   With a cover, the cover takes the larger column. Without one, the title and summary are
   set large enough to hold the screen.
2. **Which piece: the author's choice, otherwise the newest.** Nothing else decides. The
   newest is taken over file essays and Studio releases together, by date, with the blog's
   own rule: a Studio release of a managed essay replaces the file, and withdrawn pieces are
   excluded (`blocks/blog/writingIndex.ts`, shared with the blog). A pick that is no longer
   released falls back to the newest. No reads, reactions or other signals of attention are
   consulted, and nothing is personalised.
3. **The choice is a steward-only site-content block,** `site.home.featured-writing`. Its
   value is `writing:<work id>` or `essay:<slug>`, written published at once. Deleting the
   block returns the screen to the newest piece. This extends ADR-0021's table from copy to
   one reference. It reuses that table's owner-only writes, unauthenticated published reads,
   and "absence means the default" rule, so it needs no new endpoint or migration. The
   control lives where a piece is released, in the Writing studio: "Feature this on the home
   page" or "Show the newest piece instead".
4. **The door stays sparse.** The hero gains one plain text link ("Read the latest letter")
   to the screen, beside its existing links. Read Book One remains the only primary action
   in the hero. The page map gains the screen only when it exists.
5. **Held while loading, absent when there is none.** While the writing index loads, the
   screen holds its place, empty and busy, with its page-map entry and a hero link that names
   no format yet ("Read the latest writing"), so nothing after it moves when the piece
   arrives. A screen that appears late would push the page down mid-scroll, mid-jump from the
   diagram or page map, or under a reader's eyes. When there is no piece at all, the screen,
   its hero link and its page-map entry are not rendered.
6. **The static home carries it too.** The build applies the same rule to the published
   catalog and the published block (`featuredForHome` in
   `scripts/materialize-public-routes.mjs`). It writes the piece's label, linked title,
   summary and archive link into the home HTML, for readers without JavaScript and for
   search. The static copy refreshes with each Pages build (on push and every 15 minutes).

Laws served: L2/L3 (one finite piece, chosen by the author or by date), L5/L6 (no counts, no
urgency; the date is the only recency claim), L10 (one action per screen), L12 (the reader
sees what the piece is before choosing to read it).

## Consequences

- A newly published piece reaches the home page automatically. A piece the author wants to
  keep in front stays there until they release it.
- The home page makes two more small public reads (the essay index and the writing
  catalog), both below the first screen, so the first view does not wait on them.
- The new copy strings (`home.writing.*`) are steward-editable like the rest of the home
  page (ADR-0062).
- Revisit if the author wants more than one piece at the door. That is a list, and it needs
  its own decision against L2/L3, not a quiet extension of this one.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| A "Latest posts" list of three to five | Shows range | A feed in miniature; several concepts in one viewport | Rejected (L2, L3, one concept per viewport) |
| Newest only, no author control | Simplest | The author cannot keep an important letter in front | Rejected |
| A new `featured` column on works, with an endpoint | Explicit schema | Migration and endpoint for one reference the site-content table already models | Rejected |
| The piece inside the hero | Seen on arrival | Crowds the sparse hero and competes with Read Book One (ADR-0022, ADR-0055) | Rejected; a plain hero link instead |
| The screen at the end, before "Further reading" | Leaves the theory journey untouched | Reached only after the whole page; the founder asked for it at the door | Rejected |

## Amendment — 2026-12-09: The AMM home features its own newest piece

The founder asked for the latest letter to be featured on the main AMM page (`/amm`) as
well. The AMM home applies the same rule to its own series only. The newest piece in "The
American Millennial Manifesto" is featured there, or the home page's pick when that pick
belongs to the series. A pick outside the series does not reach `/amm`, and newer writing
outside AMM never displaces the series' own piece.

- **Where.** The screen comes right after the opening painting, before the thesis, and
  takes one viewport. The hero is unchanged: it keeps one action (ADR-0055).
- **What it says.** "Latest letter" or "Featured letter", the linked title, the date, the
  summary, one "Read the letter" action, and a quiet link to all editions. The series is
  not restated, because the page already names it.
- **Loading.** The screen is held while loading and absent when there is none, exactly as
  in decision 5.
- **Static copy.** The build writes the same piece into `/amm`'s HTML (`featuredForHome`
  with `series`).
- **Shared code.** `useFeaturedWriting` moves from the home block to `blocks/blog/`, where
  both pages share it. Its copy (`amm.latest.*`) is steward-editable under "Home · Latest
  writing" in the AMM page editor (ADR-0062).

Laws served are unchanged: L2/L3 (one finite piece), L5/L6 (no counts or urgency), L10 (one
action per screen), L12.
