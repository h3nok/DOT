# ADR-0073: Book One's corrected edition is the author's manuscript, loaded into Studio

- **Status:** Proposed
- **Date:** 2026-12-31
- **Deciders:** Founder ("I would like my writing also to remain original"; "Go ahead. Committed and pushed. Deploy them. I'll line edit after that")
- **Amends:** ADR-0018 (book-derived knowledge surfaces), ADR-0062 (Studio is the writing home)

## Context

Version 5 of Book One is a revision of the author's manuscript in which almost none of
his sentences survive: measured sentence by sentence, chapters 1 to 5 of his manuscript
share 0 to 2 percent with any published version. On 2026-12-31 he asked for an edition
that keeps his writing. It was rebuilt from his own manuscript, chapter by chapter, with
his dated decisions applied (AGENTS.md, "Theory fidelity"), facts checked, and Chapter 6
reworked at his direction.

Two earlier decisions stand in the way of releasing it:

- ADR-0018 set that manuscript aside as "historical material" and made the digital
  edition's Word file the editorial source.
- ADR-0062 made Studio the editorial source for every edition after version 5, and a
  public Studio release the live edition. Studio can import the sealed edition, and it
  can edit one section at a time. It cannot take in a prepared manuscript, add the
  sections a new edition has, or leave out the sections it no longer has. Every release
  includes every section of the project.

Publishing stays the owner's act (AGENTS.md: owner-only publishing controls). An agent
does not hold his session and must not obtain one.

## Decision

1. **The author's manuscript is the base text of the corrected edition.** This reverses
   ADR-0018's "historical material" clause for Book One. Sealed editions 1 to 5 stay in
   the repository untouched.
2. **The repository carries the manuscript for the next edition** beside the sealed
   editions, at `public/publications/henok/digital-organism-theory/manuscript-6/`: one
   Markdown file per section without its title line, and a manifest
   (`publication.manuscript.v1`) naming each section's slug, kind, number, title, part
   and counts. A manuscript is not an edition. Readers never fetch it.
3. **Studio offers to load it** from the Book One panel. Loading makes each manuscript
   section the current text of the Studio section with the same slug, creates the
   sections Studio lacks, and marks the project with the manuscript's id. Text already
   in Studio stays stored as an earlier revision. The load says what it will change and
   asks before it changes anything. It can be repeated until it completes, and it is
   refused afterwards, because by then the text in Studio is the author's own line edit.
4. **A section the manuscript does not have is set aside, not deleted.** Its status
   becomes `withdrawn`. The live edition (`bookLiveEdition.js`, shared by the reader and
   the static build) leaves withdrawn sections out. They stay in Studio, in every
   release's manifest, and in sealed version 5.
5. **A loaded manuscript states its own counts and reading contract.** The project's
   `meta.extent`, `meta.reader_contract` and `meta.illustrated` replace the sealed
   edition's equations, references, folded passages, claim levels and figures in the
   live manifest. The landing shows sources, claim levels and the note on technical
   passages only when the edition has them.
6. **The author releases.** Nothing reaches readers until he publishes a Studio release;
   it then goes live as version 6 under ADR-0062's rule.

## Enforcement

- `bookManuscript.test.ts`: the manuscript's form (sections, files, kinds, addresses),
  text only, typographic quotes, and the author-confirmed relationships: T × E is
  labelled Speculation wherever it appears; T and E are never capacities of Big C.
- `bookLiveEdition.test.ts`: withdrawn sections are left out; counts and contract come
  from the manuscript; a release with nothing in the edition is not a Studio edition.
- `bookOneStudio.test.ts`: the load replaces, adds and sets aside; marks the project
  last; refuses a manuscript already in Studio.
- `BookOneStudioPanel.test.tsx`: the offer states the change and asks first; it is gone
  once loaded; set-aside sections are not listed as contents.

## Consequences

- (+) The author's own text can become the live book through the path ADR-0062 designed,
  with his session and his release, and without a code change per correction afterwards.
- (+) Nothing is destroyed: earlier Studio text is kept as revisions, the sealed editions
  are untouched, and a release can be revoked to return readers to version 5.
- (−) The surfaces derived from version 5 still follow it until they are regenerated:
  the concept map and concept pages, home definitions, reading paths, share cards, the
  claim ledger, the figures and the PDF. Headings changed, so some of their anchors will
  miss. Version 5's research program, equation guide and references are set aside, so
  the live edition has no reference list until the author adds one.
- (−) Chapter 6 and several passages were composed by an AI assistant from the author's
  statements and are released before his line edit, at his decision. The book's own note,
  "How This Book Was Made", says so.
- Revisit when the derived surfaces are regenerated from the corrected edition, or when
  the edition is sealed in the repository with its own PDF.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Seal a version 6 in the repository and point the site at it | No sign-in needed; reviewable | Every derived surface and dozens of tests are pinned to version 5; Studio would still hold version 5's text for his line edit | Rejected for now; sealing comes after his edit |
| The author pastes eleven sections into Studio by hand | No code | Studio cannot add the new sections or leave out the old ones; slow and error-prone | Rejected |
| An agent writes to the production API with a minted owner token | One step | Bypasses owner-only publishing; handles production secrets | Rejected |
| Delete the sections the manuscript lacks | Simpler releases | Destroys the author's access to version 5's text in Studio; needs a new endpoint | Rejected; set aside instead |
