# ADR-0064: Dismissible writing cards on DOT and AMM

- **Status:** Proposed
- **Date:** 2026-12-11
- **Deciders:** Founder, requesting a dismissible card for latest writing and a separate card for AMM
- **Amends:** ADR-0063

## Context

The full-height writing section occupies a screen between the DOT introduction and the theory. AMM has an editions archive and needs a way to present its current writing on its own landing page.

## Decision

DOT places one compact card beneath the opening and draws from the full writing catalog. AMM draws from the AMM series and floats its feature into the opening viewport on arrival. The AMM card scrolls with the opening and offers a close control and Escape while focused. It stays available until the reader dismisses it or leaves the opening. Reduced motion and Hold still give the card a static appearance. Its summary, release details, and reading links fit in a scrollable region when text is enlarged. The script-free editions of both home pages carry the feature in the reading order.

Both show the newest eligible release by date when the steward has made no selection. Studio keeps independent choices in `site.home.featured-writing` and `site.amm.featured-writing`. Each card links to its publication's archive.

Dismissal records the displayed release in the reader's browser for that page. A different release can appear when the selection changes. The two cards retain independent preferences and the static pages carry the selected writing and archive links.

Serves L1 through one entrance, L2 and L3 through finite date-ordered choices, L7 through reader-controlled dismissal, L9 through browser-local preferences, and L10 through one primary reading action per card. The AMM feature leaves navigation and scrolling available. Satisfies the manifesto laws.

## Consequences

On either landing page, a reader can dismiss the feature and continue into the next section. The card returns for a different release. The build and the reader apply the same eligibility rules.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Full-height feature | Gives an edition room for a larger cover and title | Adds a viewport to the path into the work | Replaced |
| Compact DOT card and a floating AMM feature | Gives each publication one space for its current writing | The AMM feature occupies part of the opening on narrow screens | Chosen |
