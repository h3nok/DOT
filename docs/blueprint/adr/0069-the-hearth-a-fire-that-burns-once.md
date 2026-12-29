# ADR-0069: The Hearth, a fire that burns once

- **Status:** Proposed
- **Date:** 2026-12-27
- **Deciders:** Founder: "give some flame experience here", then "sharper and realistic flame", for the AMM home
- **Amends:** ADR-0052, which allowed only the hero clip to move and ruled out a continuous canvas loop on AMM

## Context

The flame was AMM's mark and the colour of its key words, but nothing on the page burned. A looping
video or an endless canvas would give the page fire at the cost of L2 and of the reader's battery.
Fire is also the kind of image that can flash, which is a safety matter and not only one of taste.

## Decision

1. `attention-os/hearth` is a primitive: a bed of fire along the foot of one screen, behind its
   words. It takes a length in seconds and a seed, and nothing else.
2. It burns once, when the reader arrives, for eight to ten seconds. It then dies down to a still line
   of embers. The canvas is removed and its graphics context released. It never relights by itself.
3. On AMM it stands on two screens, the opening and the Inversion. The fire lights words; it does not
   touch the Host or the flag. Every AMM screen arrives in one order, once, when it is properly in view:
   picture and words settle, key phrases light, the display line (`.amm-lit`) burns, and only then does
   "Inversion" turn over.
4. Stillness from the system, the reader's setting or a disabled environment shows the embers and
   never starts the canvas. So does a browser without WebGL, or one that would draw it on the processor
   because there is no graphics chip: measured there, four pages burning at once made a chapter take 17
   seconds or more to open, against about 6 without the fire. It is hidden in print and in forced colours.
5. It is drawn at the screen's own sharpness and gives up sharpness, not smoothness, on a slow device. If it
   still cannot keep pace at its coarsest, it goes out. It pauses while the tab is hidden.
6. The flow speed is capped so the fire stays inside WCAG 2.3.1. Anyone who makes it faster, taller or
   redder measures it again first.
7. The five flame colours are named once, as `--flame-*` in `amm-flame.css`, and its timings come from
   the shared `--motion-*` tokens.

## Laws

Serves L1 (it leaves the reader with the words) and L10 (one idea to a screen). It respects L2: it is
finite, does not loop and leads to nothing. It asks for nothing, counts nothing and loads nothing from
outside. No quarantine entry is added.

## Consequences

- The fire is decoration. It is hidden from assistive technology and carries no meaning of its own.
- A theme switched during the burn keeps the colouring it started with until the fire is out.
- Revisit if it is wanted on more than two screens of a page, or in the Reader. It is not for reading surfaces.

## Alternatives considered

| Option | Pros | Cons | Verdict |
| ------ | ---- | ---- | ------- |
| Fire video | Photographic | Megabytes, a visible loop, one theme only | Rejected |
| CSS gradients | No script | Looked painted | Rejected |
| Endless canvas | Always alive | Breaks L2 and drains the battery | Rejected |
| One finite shader burn | Sharp at any size, small, ends | Needs WebGL and a flash limit | Chosen |
