# ADR-0072: One action primitive that says what it asks for

- **Status:** Proposed
- **Date:** 2026-12-27 (refined 2026-12-29)
- **Deciders:** Henok (requested 2026-12-27: "Refine our button primitives. Keep it innovative", "Cleanup please. Standardize everything"; refined 2026-12-29: "DO nice UI pass overall pages. I don't liek the unerline for button hovers and things.")

## Context

`DotButton`, `AmmButton` and `FocusNav` drew the same button three times, and pages added a dozen more under
their own class names: pills of five heights, two boxed styles, three underlined ones, 36px circles. Each carried its own copy of
the colours, shadows and hover rules, so they had drifted apart. "Quiet" was a smaller edged box, hard to
tell from "secondary". Internal links sometimes wore the arrow that means "leaves this site". A command
at work was either disabled, which drops a keyboard reader's place, or given an endless spinner.

## Decision

`shared/DotButton` is the only action primitive, with `DotIconButton` for an action that shows only its icon.
`AmmButton` is the same component in AMM's house, and `FocusNav` keeps only layout and hierarchy. A control
that chooses, folds or plays (a tab, a switch, a film's transport) is not an action and keeps its own shape.

1. **Three weights, told apart by shape:** filled for the one thing a screen is for, edged for an
   alternative, quiet ink-wash controls (no box and no underline) for the rest.
2. **Two houses, named once.** `--house-*` in `tokens.css` holds DOT's jade and AMM's rust and flame. No
   other file sets an action's colour. An action wears the house it leads to: the way from AMM back to
   Digital Organism Theory carries DOT's mark and DOT's jade.
3. **No hover underlines on actions.** Buttons, quiet controls, navigation items, and card headings answer
   hover, open, and selected states through surface tone, border contrast, and directional arrow glide —
   never through bottom underline bars or hover underlines. Inline links inside running prose paragraphs
   retain understated underlines for reading accessibility.
4. **It says what it asks for (L1, L8).** `asks="26 min"` puts a chapter's reading time on its button,
   before the press, and in its accessible description rather than its name.
5. **An honest mark.** On a link, the primitive draws the arrow from the destination: onward within the
   site, down the same page, or out of it. A caller can ask for the mark but cannot choose which one.
6. **Work happens in place.** `state` is `idle`, `working` or `done`. The width never changes, focus is
   kept, a second press does nothing, and a status message says what happened. A steady inline mark holds
   while working, and draws a check when done. It does not spin or advance, because we do not know how
   long is left.

7. **One opening action.** `size="lead"` is for the action a page opens with, one to a page. It stands
   beside a title, so it is larger, and lit from its foot like a coal. Reaching for it lets the light rise.
   On AMM, “Read the manifesto” leads to the declaration. On a phone whose browser keeps its bars, it must still be whole
   on the first screen.
8. **A narrow screen shows less, never says less.** `short` replaces a long label, or leaves the icon alone;
   the accessible name stays whole and the touch target stays 44px.

`shared/action-primitive.test.ts` fails the build when a new file draws its own `<button>` or repeats a house
colour. Its lists only shrink.

Stillness removes every movement and keeps every answer. High contrast and forced colours keep real edges.

## Consequences

- A new house needs only tokens. A new weight needs a reason in this record.
- Reading times come from the essay index. While it loads the place is held; if it fails, nothing is shown.
- Sign-in, the two support surfaces and a few Studio lines still draw their own. They were being edited in
  other work, so they are listed in the guard as "to move". `.dot-pill` keeps the standard look for them
  and goes with the last of them.
- Revisit if readers take `asks` as pressure instead of information, or if a third house appears.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Tidy the three copies separately | Smallest change | They drift again | Rejected |
| A lift, glow or ripple on hover | Familiar | Generic; ripples and lifts decorate without informing | Rejected |
| A bar that crosses while working | Feels fast | Looks like progress we cannot measure | Built, then rejected |
| Spinner while working | Familiar | Endless motion (stillness, L1) | Rejected |
