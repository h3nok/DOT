# ADR-0064: Dismissible writing cards on DOT and AMM

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Founder, requesting a dismissible card for latest writing and a separate card for AMM
- **Amends:** ADR-0063

## Context

The full-height writing section occupies a screen between the DOT introduction and the theory. AMM has an editions archive and needs a way to present its current writing on its own landing page.

## Decision

Place one compact card beneath each opening. DOT draws from the full writing catalog. AMM draws from the AMM series. Both show the newest eligible release by date when the steward has made no selection. Studio keeps independent choices in `site.home.featured-writing` and `site.amm.featured-writing`. Each card links to its publication's archive.

Dismissal records the displayed release in the reader's browser for that page. A different release can appear when the selection changes. The two cards retain independent preferences and the static pages carry the selected writing and archive links.

Serves L2 and L3 through finite, date-ordered choices, L7 through reader-controlled dismissal, L9 through browser-local preferences, and L10 through one primary reading action per card. Satisfies the manifesto laws.

## Consequences

The introductions keep their own reading actions. On either landing page, a reader can dismiss the feature and continue into the next section. The card returns for a different publication. The build and the reader apply the same eligibility rules.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Full-height feature | Gives an edition room for a larger cover and title | Adds a viewport to the path into the work | Replaced |
| Compact card on each landing page | Makes the feature easy to read or dismiss | Limits cover size near the introduction | Chosen |
