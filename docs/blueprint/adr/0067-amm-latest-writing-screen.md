# ADR-0067: The AMM home gives the latest piece a screen of its own

- **Status:** Proposed
- **Date:** 2026-12-23 (refined 2026-12-31)
- **Deciders:** Founder: "the latest essay also not being highlighted really. on AMM home page"
- **Amends:** ADR-0064 for AMM only. The DOT home keeps its compact, dismissible card.

## Context

ADR-0064 floated AMM's featured piece over the opening as a card with a close control and no artwork.
It covered the painting's caption, sat opposite the site notice, and read as one more notice. It also
drew only on pieces that name the AMM series. The founder's new letter names no series, so the page
kept calling an older letter the latest.

## Decision

1. The piece has its own screen after the working book, `#amm-latest-writing`. Its artwork takes the
   larger column, its title is set at display size, and one action leads into it. It is
   `FeaturedReading` with `size="screen"`, unframed. It covers nothing, so it has no close control,
   and a dismissal stored earlier no longer hides it.
2. The opening links to the piece by name under its single primary action. That action takes readers
   straight to the declaration, which follows the opening.
3. AMM features the author's pick, otherwise the newest standalone piece that names the AMM series
   **or no series**. A piece that names another series stays with it. The reader, the Studio and the
   static build share this rule.

Serves L1 and L10 (one piece, one action, one screen), L2 and L3 (one finite piece chosen by the
author or by date), L6 (its date is the only claim of recency). Violates none.

## Consequences

The reader can follow the manifesto from the opening through the closing without interrupting
the argument for a new essay. A piece about something other than AMM can appear here if it names
no series and is the newest. Naming its series or picking another piece in Studio moves it.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Keep the floating card and add the artwork | Stays in the first viewport | Covers more of the painting; still reads as a notice | Rejected |
| Only pieces in the AMM series | A strict boundary | A missing label hides new work, as it did here | Rejected |
| Screen after the opening, named in the opening | Room for the artwork | One more screen before the thesis | Superseded |
| Screen after the book, linked in the opening | Readers can go straight to either the manifesto or the essay | The full artwork comes later | Chosen |
