This book uses a few equations. Each one is shorthand for a relationship already stated in words. This page lists the symbols and the equations in the order they appear.

## Symbols

- **T:** Primordial Time, the irreducible continuity that permits change, persistence, and evolution. Speculation.

- **E:** the External Environment, the primordial substrate from which Digital Organisms emerge. Speculation.

- **T × E:** the two primitives together, within which Big C emerged. Speculation.

- **C:** Consciousness, also written Big C.

- **RF:** a Reality Frame. RF₀ is our universe.

- **RS:** the Reality Stream of a Frame, the sequence of world-states you experience.

- **$t_{RF}$:** local or rendered time, the discretized rhythm within a Reality Frame.

- **$t_{RF_0}$:** the render tick of RF₀. Its length is unknown.

- **$t_{narr}$:** the bundling window Little c applies in a given state. It shifts with Canvas entropy and current goals.

- **RL:** Rendering Latency, the handoff interval between the moment Little c commits and the first measurable step of execution in the Avatar.

- **$K_t$:** the coherence of a pattern at tick $t$, meaning how well it holds its structure.

- **$u_t$:** the corrective work a system does at tick $t$.

- **$S_t$:** the world-state as rendered at time $t$.

- **$U_{\Delta t}$:** the update operator of a Frame, which says how one state becomes the next over a small step.

- **$\xi_t$:** bounded randomness, constrained by the Frame’s rules.

- **$\mathcal{R}_{RF}$:** the ruleset of a Frame. $I_{RF}$ are its world invariants, and $A_{RF}$ its agency mechanics.

- **$a_t$:** the portion of your Intent that you commit to act through this Frame at time $t$.

## Equations

**Persistence under entropy (Chapter 4).** Left alone, structure decays:

$$
\mathbb{E}[K_{t+\Delta t} \mid K_t] < K_t \quad \text{(without corrective work)}
$$

With corrective work, a pattern holds or grows:

$$
\mathbb{E}[K_{t+\Delta t} \mid K_t, u_t] \ge K_t
$$

**The Reality Stream (Chapter 4).** Each state is computed from the one before, plus lawful randomness, under the Frame’s ruleset:

$$
S_{t+\Delta t} = U_{\Delta t}(S_t, \xi_t; \mathcal{R}_{RF})
$$

**The ruleset (Chapter 4).** A ruleset has two parts, the world invariants and the agency mechanics:

$$
\mathcal{R}_{RF} = (I_{RF}, A_{RF})
$$

**The Reality Stream with Intent (Chapter 4).** When Little cs take part, the update also takes what they commit to do:

$$
S_{t+\Delta t} = U_{\Delta t}(S_t, a_t, \xi_t; \mathcal{R}_{RF})
$$
