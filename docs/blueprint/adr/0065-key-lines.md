# ADR-0065: Key lines, and three ways to read one piece

- **Status:** Proposed
- **Date:** 2026-12-22
- **Deciders:** Founder, asking for a way to emphasise lines in Studio and for a reading experience that helps people focus and remember
- **Extends:** ADR-0036, ADR-0046, ADR-0050
- **Relates to:** ADR-0016, ADR-0024, ADR-0061

## Context

Studio gave an essay's author headings, bold and italic. The callouts of Book One were available only in the book editor. A long essay therefore reached the reader as one unbroken column, and nothing in it said which lines carry the argument.

Research on marked text and on memory guides the design. Marks chosen by an author help readers remember what is marked, and too many marks cancel the effect. Trying to recall a text and then checking it helps memory after a day or more. Evidence for showing one passage at a time to adults is roughly neutral, so that view is offered as a calmer way to read and nothing more is claimed for it.

## Decision

**One mark.** `==words==` inside a paragraph is a key line, set in the space's own colour at a heavier weight. The same mark alone in a paragraph of the page is a large line; in a list, quotation or callout it stays a key line. Callouts keep the `> **Label**` form; essays use Working definition, In plain language, Said and done, Ask yourself, and plain quotations. One plain-JavaScript module reads the mark from the parsed Markdown for the page, Studio, the static pages, RSS and the copies, so none of them can see a mark the others miss. LinkedIn, Substack and Medium copies turn it into bold and quotations. The newsletter has the same grammar in Python, and one fixture file tests both.

**Three ways to read.** A reader always arrives at the full text. A piece with three or more marked lines can be folded to them: whole sentences, in the author's order, under the author's headings, each opening its passage. A longer piece can be read one thought at a time, full screen, one section at a time. After the last sentence of a marked piece the reader may write what stayed with them and then see the author's lines.

**Limits.**

- The author chooses every key line. Nothing is ranked, inferred or generated.
- A claim level travels with its line into every view. When Studio sets one sentence of a labelled paragraph as a large line, each part keeps the label.
- The folded text stays in the page, so search and links still find it and open it.
- No timer, autoplay, progress bar, percentage, streak or score. "3 of 9" is a position within a section.
- The chosen view and the recalled words are not stored, sent, measured or put in the address.
- The Studio panel advises the author when marks crowd each other. It never blocks saving.

Serves L2 (every section and every piece ends), L8 (a reader can leave sooner with what matters), L10 (one thing at a time) and L12 (the reader says how they want to read). Keeps L5 and L9: nothing about the reading is counted or collected. Violates none.

## Consequences

- The site and the orchestrator must be deployed before a marked piece is published. An older copy would print the `==` signs.
- Existing pieces are unchanged until their author marks them. An unmarked long piece offers One thought at a time and no fold.
- Posts are set to about 70 characters a line at the standard measure. The reader's own measure setting still applies.
- The construction notice stands above a piece being read and no longer floats over its lines.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Generated summaries or key points | No work for the author | Puts words and priorities in the author's mouth | Rejected |
| Reader highlighting | Familiar | Weaker evidence than author marks, and more controls on the page | Not now |
| Word-by-word or timed reading | Novel | Stops readers looking back, which lowers comprehension; sets the reader's pace for them (L2) | Rejected |
| One mark with three views | One act in Studio serves every view and every export | The author must choose lines with care | Chosen |
