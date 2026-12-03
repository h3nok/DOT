# ADR-0062: Studio is the writing home — editable DOT pages, live Book One editions, private dictation

- **Status:** Proposed
- **Date:** 2026-12-02
- **Deciders:** Founder, asking that "the DOT pages be editable too, pages and the book content as well … edit, dictate and all"
- **Amends:** ADR-0018 (book-derived knowledge surfaces), ADR-0021 (steward-editable copy)
- **Extends:** ADR-0050 (Markdown writing desk)

## Context

Studio could edit AMM's pages and AMM's chapters, but DOT's own pages were
compiled-only and Book One was absent: its chapters lived only as a sealed v5
release built from a Word manuscript (ADR-0018). Every correction to the book
or a DOT page needed a code change and a deploy. The orchestrator already
holds book projects, section drafts, revisions, and immutable releases with
public delivery, but nothing connected them to Book One.

The author also asked to dictate. Browser speech recognition is immediate but
sends audio to the browser vendor (L9). Transcribing on the author's own
orchestrator keeps audio on his infrastructure but needs an optional model.

## Decision

1. **DOT page copy is steward-editable** through the ADR-0021 override table.
   `content/editable/dotCopy.js` is the single registry shared by the reader
   (`useDotCopy`, `useDotDocument`), Studio (`/studio/pages/dot`), and the static
   build. JSON page sources expose every plain string except identifiers,
   destinations, and tones; keys are `dot.<source>.<path>` with array items keyed
   by their `id`/`value`. About, Privacy, and Terms are edited **one `##` section
   at a time**; those values are Markdown (`dot.page.<name>.<heading-slug>`).
   This amends ADR-0021's "sentences only" scope: Markdown overrides are
   permitted for these documents because both renderers drop raw HTML
   (`skipHtml`) and every value stays within the 4,000-character limit.
   Absence still means released.
2. **Studio holds Book One's manuscript.** "Bring Book One into Studio" copies
   the sealed edition into an orchestrator book project (slug
   `digital-organism-theory`) whose meta records `base_edition`. The import is
   idempotent and resumable and never overwrites a section already in Studio.
   Saving a section also stores its word counts and reading times (depth
   passages excluded from the core, ADR-0036).
3. **A public Studio release is Book One's live edition**, numbered
   `base_edition + release.version` (the first is version 6). The reader and the
   static build (`content/publications/bookLiveEdition.js`) apply one rule: the
   newest edition wins; anything not newer, revoked, or not marked with
   `base_edition` leaves the sealed edition in place; an unreachable
   orchestrator resolves to the sealed edition in the browser and stops a
   configured build. Sealed editions stay in the repository untouched and keep
   supplying figures, cover, and the PDF; readers are told when the PDF holds an
   older version. This amends ADR-0018: the Studio manuscript, not the Word
   file, is now the editorial source for editions after v5.
4. **Dictation prefers the author's own orchestrator.** `/v1/dictation` is
   steward-only; it transcribes with optional faster-whisper
   (`make install-dictation`) and stores no audio or text. When it is absent,
   Studio offers browser speech recognition only after a per-session
   disclosure naming where audio goes. Read-aloud uses on-device voices only.
5. Writer tools (dictate, listen, line-editing lens, changes since save, focus)
   are shared by the book, essay, and page editors. The lens points at
   passages; it never rewrites the author's words.

## Enforcement

- `dotCopy.test.ts` (structural strings are never editable; resolution and
  Markdown sections), `bookLiveEdition.test.ts` (numbering and every fallback),
  `bookOneStudio.test.ts` (resumable, non-destructive import),
  `materialize-public-routes.test.ts` (overrides and the live edition reach
  no-JavaScript HTML, escaped; a failing API stops the build),
  `writer.test.ts`, and the orchestrator's `test_dictation.py` (steward-only,
  size/type validation, temp audio always deleted).

## Consequences

- (+) Every DOT page and every Book One chapter can be corrected from Studio
  without a deploy; history is preserved as immutable releases.
- (+) Dictation can be fully private; browser dictation is never silent.
- (−) Book One now has two sources across its history (sealed files through
  v5, Studio releases after). The derived concept map, reading paths, and
  share cards still follow the sealed edition until they are regenerated;
  renaming a heading in Studio can break an anchor they point to.
- (−) The PDF does not regenerate from Studio releases.
- (−) Overrides are not code-reviewed or covered by the manifesto-law scan
  (unchanged from ADR-0021), now including Markdown.
- **Revisit if** more than one person writes in Studio, if derived surfaces
  need to follow Studio editions automatically, or if page overrides start to
  need layout rather than words.

Serves L1 (explicit draft, publish, restore), L7 (portable Markdown; leaving
easy), L9 (private dictation, on-device voices, disclosure before any third
party), L10/L12 (finite, focused writing tools that complete the author's
task). Violates none: no feeds, counters, streaks, notifications, or trackers.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Studio edits, publishing seals a v6 through the site build | One source shape for all editions | Every correction still needs a build and deploy | Rejected by the founder |
| Rewrite the v5 files in place | One folder | Destroys immutable history (ADR-0018) | Rejected |
| Browser speech recognition only | No server dependency | Audio leaves the author's infrastructure by default | Fallback only, disclosed |
| Local transcription only | Private by construction | Unavailable until the model is installed | Preferred when present |
| A CMS for DOT pages | Structured editing | New surface to secure; ADR-0021 already rejected it | Rejected |
