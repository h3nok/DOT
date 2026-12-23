# ADR-0066: Every piece can be passed on

- **Status:** Proposed
- **Date:** 2026-12-23
- **Deciders:** Founder: "There's no way readers can share my writing, articles, essays, newsletters… Both directions, back and front end", and "Carefully designed pages, reusable design shells, primitives, this will be my publication platform for all my work"
- **Extends:** ADR-0033 (each page's own text and metadata in its HTML), ADR-0061 (one theme), ADR-0065 (key lines)
- **Keeps:** ADR-0004 (no counters, trackers or engagement surfaces)

## Context

Sharing existed as one block at the foot of essays, below the signup and support sections. Book
chapters and concepts had none. Studio writing was shared by its internal id
(`/writing/awork_196c…/releases/1`), which pinned one version and said nothing about the piece. A
piece without artwork showed a general picture of Book One, and one without a summary described
itself as "title, by author". Newsletter readers had no address to pass on except their own email.

## Decision

1. **A readable address for each public essay.** The first public release takes an address from its
   title (`/writing/my-silence-and-yours`), in the release's own transaction. The author can choose
   another in the Studio. An address belongs to one piece for good: earlier addresses and the id
   keep opening it. `academy_public_addresses` (migration 0024) holds them. The table is public by
   construction and carries nothing private. A pinned version stays at `/releases/<n>`.
2. **A picture and words that belong to the piece.** Previews use the piece's banner, then its first
   artwork, then a card drawn from its title, series and summary
   (`GET …/releases/<n>/card.png`). Without a summary they use its opening words. Neither ever shows
   a sentence the author did not write. Essays and concepts in the repository use the same drawing
   (`scripts/generate_writing_cards.py`), and a test fails when a card is missing.
3. **Primitives.** `attention-os/share` holds the control (`ShareMenu`), its actions
   (`ShareActions`) and `PassageSharing`. `attention-os/piece` is the page every essay, letter, case
   study and chapter of the manifesto stands on: byline, artwork, text and end, with sharing already
   in place. A page gives it an address and gets all of it; a private draft gives none and gets none.
4. **One passage at a time.** Selecting words offers a link to them, or the quotation with its
   source. The link names the passage by its own first and last words after `#`, which browsers do
   not send to any server. If the text has changed, the page says so and shows the whole piece.
5. **Static pages for every name.** The build writes a page for the current address, the id and each
   earlier address, all naming the current one as canonical. The sitemap lists only that one. RSS
   links to it, but keeps the old identifier so that no piece is delivered twice.
6. **Newsletters end with the page's address,** and say that the unsubscribe link is the reader's own.

**Laws.** Serves L7 (the reader can take a piece anywhere, in one step), L9 (plain links, no script
or parameter from any network, nothing contacted until chosen) and L12 (the author sees and controls
what a link shows). L5: nothing is counted and no total exists to show. L4: the passage offer appears
only after the reader selects words, and leaves with the selection. Violates none.

## Consequences

- The API must be deployed with migration 0024 before the site. The site also works with an API that
  has no addresses, using ids as before.
- An address cannot be given to a second piece, even after the first moves on.
- A title in a script the card's typefaces lack gets the general writing card.
- Revisit if the author publishes in more than one space: addresses are unique within a space, and
  the public route serves one.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Reuse the work's `canonical_slug` as the address | No table | It is the Studio's identifier, fixed at the first draft: the letter's is `made-in-the-system` | Rejected |
| Network share buttons or an embed service | Familiar | Third-party scripts and counts (L5, L9) | Rejected |
| Browser text fragments (`#:~:text=`) | Built in | Not in every browser, lost in folded text, no notice when the words changed | Rejected |
| A share block on each page | Small change | Drifts apart, and each new kind of page starts without it | Rejected |
