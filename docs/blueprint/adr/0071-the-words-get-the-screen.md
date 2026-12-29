# ADR-0071: The words get the screen

- **Status:** Proposed
- **Date:** 2026-12-27
- **Deciders:** Henok (requested 2026-12-27: "Ease of reading, maximized surface area. Calm reading")

## Context

Measured on 27 December 2026, before this change. Body text was 17px on every screen. On a 1440px laptop a
chapter or letter used 41% of the width. A chapter's first full paragraph began 1.2 screens down and a
letter's 2.0, behind a tall title, repeated labels and, in the letter, a picture wider than the text. The title and
the text stood on two different left edges. Text was justified and hyphenated by default, which opens uneven
spaces and breaks words. Book One drew a lit frame around the page and kept a 65px bar over the words.
Line length was set in rems, so a reader who enlarged the type got a shorter line each time.

## Decision

1. **One reading size.** `--reading-size` in `appearance.css` is the reader's chosen size times what the screen
   has room for: 18px on a phone, 21px on a laptop, 23px on a large display. Everything inside the text keeps
   its proportion to it. Studio's writing surface uses the same size.
2. **Line length is counted in characters.** `--reading-measure` is a multiple of the reading size: about 55,
   75 or 85 characters for Narrow, Standard and Wide, at every text size.
3. **Even spacing by default.** Text opens left-aligned with whole words. Justified, hyphenated text stays one
   choice away, as Justified or as the Print style.
4. **One left edge.** The title, byline, text and ending share the reading column. Book One's section headings
   join it. The lit frame around Book One's page is gone.
5. **The words begin on the first screen** wherever a picture does not come first. A picture that opens a piece
   never takes more than 58% of the screen's height.
6. **What floats over the words steps aside.** `ReadingBar` leaves while the reader moves down. It returns on
   the way up, at either end, for the keyboard, and while something it opened is still open. The page never
   moves with it. With motion held still it changes place without sliding.

This serves L10 (one focus; the interface gets out of the way) and L1 (calm: the bar leaves and returns in one
predictable way). It violates none: there is no feed, counter or progress mark, and every control stays a scroll or
a key away.

## Consequences

- On a 1440px screen the text column goes from 41% to 54% of the width, at about the same characters per line.
  Chapter One's opening paragraph is on the first screen.
- Larger type means fewer lines per screen, and so more scrolling for the same text. A reader who prefers more
  on screen can choose S or Tight.
- A reader who has saved any appearance choice keeps the alignment saved with it. Reset brings the new default.
- `src/test/reading-controls.test.ts` fails the build if a measure goes back to rems, if type shrinks on a larger
  screen, or if the title and text leave their shared edge.
- Revisit if readers often choose S, or often choose Justified.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Fill the width with the same small type | Most words per screen | Lines past 100 characters lose the eye on the way back | Rejected |
| Two columns on wide screens | Uses the whole width | Scrolling down, then back up, to continue; breaks links to a passage | Rejected |
| Hide all controls until asked for | Emptiest page | Hides the way out (L7) | Rejected |
| Balance the last lines of every paragraph | No single-word last lines | Leaves odd short lines inside the text on phones | Tried, then removed |
