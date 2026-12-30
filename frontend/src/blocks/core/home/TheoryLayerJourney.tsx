import { useRef } from "react";
import type home from "../../../content/home.json";
import { useReveal } from "../../../attention-os/motion";
import { EditorialDisclosure } from "../../../shared/design-system/Editorial";
import { GuidedArgument } from "../../../shared/GuidedArgument";
import { ReadingPathwayCard } from "../../../shared/ReadingPathwayCard";
import { ReadingPathwayGroup } from "../../../shared/ReadingPathwayGroup";

import { ConceptArchitecture } from "./ConceptArchitecture";
import { HomeSectionDivider } from "./HomeSectionDivider";

const BOOK_ROOT = "/book/digital-organism-theory";

const ORIGIN_BOUNDARY = [
  "The author does not report directly experiencing T × E.",
  "He extrapolates it from his experience of Big C, informed by his understanding of computers.",
  "These proposed conditions outside our universe have not been measured.",
] as const;

type JourneyCopy = Pick<typeof home, "realityFrame" | "inquiry">;

const theoryLayers = ({ realityFrame, inquiry }: JourneyCopy) => [
  {
    id: "possibility-field",
    layer: "origin",
    term: "T × E",
    status: "Speculation",
    title: "How do you hear a whole word?",
    lede:
      "Say “hello” slowly. By the time you reach the last sound, the first has gone quiet. Yet you hear one word. What had to change, and what had to last, for those sounds to form a pattern?",
    humanStakes:
      "DOT starts with experience and works backward. If Consciousness itself emerged as a pattern, what made that possible? The author proposes T—primordial continuity, Time, through which change persists—and E, the raw information source, the stuff of unformed possibility.",
    example: inquiry.origin,
    figureCaption: "Big C emerged within T × E (Speculation), the proposed conditions for processes and patterns to form.",
    boundarySummary: ORIGIN_BOUNDARY,
    conventional:
      "Cosmology uses measurements to reconstruct the history of our universe. Its models do not settle why there is a universe or why its laws exist.",
    scope: "Earliest measurable physical states",
    question: "Could a pattern form without a difference to register or a way for one change to carry into the next?",
    model:
      "DOT places T and E before Big C, the conscious process that emerged within them. T refers to continuity itself. Clocks measure time inside a physical universe. E names what can take form as information. In this model, the Big Bang may mark the beginning of RF₀, our physical universe, and not the beginning of everything.",
    boundary:
      "The fact that you can hear a word tells us something about your experience. It cannot tell us what existed before the first conscious process, or even whether there was a first moment. T × E (Speculation) is the most distant inference in DOT.",
    bookReading: [
      {
        label: "The Boot Sequence of RF₀",
        href: `${BOOK_ROOT}/architecture-of-continuity#the-boot-sequence-of-rf`,
      },
    ],
    externalReading: [
      {
        label: "Planck 2018 Results · Cosmological Parameters",
        context: "Planck Collaboration · Astronomy & Astrophysics · 2020",
        href: "https://doi.org/10.1051/0004-6361/201833910",
      },
    ],
  },
  {
    id: "big-c",
    layer: "big-c",
    term: "Big C",
    status: "Proposed explanation",
    title: "What does “first” mean?",
    lede:
      "Your phone rings. The number is unfamiliar. Before the caller finishes saying “Hello,” you recognize your sister. You could be wrong about who called. You still had the experience of recognition.",
    humanStakes:
      "In that sense, consciousness comes first in how you know anything. Even the evidence that corrects you reaches you through experience. DOT goes further. It proposes that Consciousness came first in the making of the physical universe.",
    example: inquiry.organism,
    figureCaption: "RF₀ and Little c are within Big C. In this model, Big C generates the physical universe, and Little c experiences it through a body.",
    boundarySummary: "The observer belongs in the inquiry. Whether a larger conscious process generated the world the observer encounters is a separate, open question.",
    conventional:
      "A recording captures the voice. Measurements of brain activity can tell us about the listener. The listener can report when a sound became a voice they knew. These sources can correct one another.",
    scope: "Physical brain and body processes",
    question: "What makes the processing of a signal feel like hearing someone you love?",
    model:
      "Book One calls Big C the Digital Organism that persisted. In this account, it emerged within T × E (Speculation). It recognizes patterns, including its own activity, remembers the effects of a response and uses that memory to shape its next response. This is bootstrapping at the scale of Big C. DOT proposes that this process generates worlds with consistent rules, called Reality Frames.",
    boundary:
      "A device can retain information and change its behavior. That alone gives us no reason to assume it feels anything. DOT still has to explain how a process becomes aware of itself and identify an observation that would distinguish its account from one in which brains give rise to experience.",
    bookReading: [
      {
        label: "Why Call It Digital?",
        href: `${BOOK_ROOT}/the-digital-organism#why-call-it-digital`,
      },
      {
        label: "The Big C Hypothesis",
        href: `${BOOK_ROOT}/the-digital-organism#the-big-c-hypothesis`,
      },
    ],
    externalReading: [
      {
        label: "Theories of Consciousness",
        context: "Seth & Bayne · Nature Reviews Neuroscience · 2022",
        href: "https://doi.org/10.1038/s41583-022-00587-4",
      },
      {
        label: "Adversarial Testing of Two Leading Theories",
        context: "Cogitate Consortium · Nature · 2025",
        href: "https://doi.org/10.1038/s41586-025-08888-1",
      },
    ],
  },
  {
    id: "reality-frame",
    layer: "reality-frame",
    term: "RF₀",
    status: "Physical universe · Proposed purpose",
    title: "A world to live in, learn from, and evolve within.",
    lede:
      "DOT proposes RF₀ as an experience laboratory for Little cs. This is the whole physical universe. In a shared world, a choice you only imagined can become something another person has to respond to.",
    humanStakes:
      "It is your sister. She asks how you’re doing. You’re two weeks behind on rent. “I’m fine,” you say. She takes you at your word. That night you lie awake wondering why she didn’t ask again.",
    example: inquiry.frame,
    figureCaption: "RF₀ is the whole physical universe. The Reality Stream carries the part you experience through your body, moment by moment.",
    boundarySummary: realityFrame.boundarySummary,
    conventional:
      "Physics describes space, time, matter, and their regularities with models tested against measurement.",
    scope: "The physical universe as measured from within",
    question: "If an experience can change what you are able to notice and choose, could that capacity to grow be part of the purpose of a physical world?",
    model: realityFrame.model,
    boundary: realityFrame.boundary,
    bookReading: [
      { label: realityFrame.sourceTitle, href: realityFrame.sourcePath },
      {
        label: "Why Model a Reality Frame?",
        href: `${BOOK_ROOT}/reality-frames#why-model-a-reality-frame`,
      },
      {
        label: "The Ruleset",
        href: `${BOOK_ROOT}/reality-frames#the-ruleset`,
      },
    ],
    externalReading: [
      {
        label: "Planck 2018 Results · Cosmological Parameters",
        context: "Planck Collaboration · Astronomy & Astrophysics · 2020",
        href: "https://doi.org/10.1051/0004-6361/201833910",
      },
    ],
  },
  {
    id: "little-c",
    layer: "little-c",
    term: "Little c",
    status: "Proposed local experiencer",
    title: "What did “I’m fine” protect?",
    lede:
      "In DOT’s model, Little c is you, the observer. You felt your chest tighten. You expected your sister to think less of you. The feeling was real. What did you know about her judgment?",
    humanStakes:
      "You call back. “I’m behind on rent. I was ashamed to tell you.” After a pause she says, “I was behind last year, too.” What might you hear in her next “Hello” that you couldn’t hear in the first?",
    example: inquiry.observer,
    figureCaption: "DOT proposes that Little c is a nonphysical experiencer within Big C. RF₀ supplies the Reality Stream. The Avatar is your body in that world.",
    boundarySummary: "DOT calls this bootstrapping. You use the clarity you have to question one assumption. What you learn can change what you notice next time. You can explore that change while the nature of the observer remains an open question.",
    conventional:
      "Neuroscience studies how brain and body processes shape perception, decisions, and the sense of self.",
    scope: "Brain, body, and first-person experience",
    question: "How can you use a mind shaped by experience to question what that same experience taught you?",
    model:
      "In DOT, Little c shares Big C’s self-awareness at a local scale. It remains within Big C, outside RF₀. It forms Intent, acts through the body, and meets consequence through that same body. DOT calls the capacity to carry and update state the Canvas. The Painting is the history accumulated there. “She’ll think less of me” is one expectation that history can leave behind. Intent is the response you commit to once you see a choice.",
    boundary:
      "You can examine how the world appears in your own experience. DOT proposes that awareness can loosen its identification with the body. A shift in how you experience yourself could also arise from changes in brain activity. DOT needs a repeatable way to distinguish those explanations.",
    bookReading: [
      {
        label: "The Bootstrapping Principle",
        href: `${BOOK_ROOT}/the-painting#the-bootstrapping-principle`,
      },
      {
        label: "Love as an Epistemic Condition",
        href: `${BOOK_ROOT}/preface#love-as-an-epistemic-condition`,
      },
      {
        label: "The Painter and the Brush",
        href: `${BOOK_ROOT}/the-decoupling-principle#the-painter-and-the-brush`,
      },
      {
        label: "Where Freedom Lives",
        href: `${BOOK_ROOT}/the-decoupling-principle#where-freedom-lives`,
      },
    ],
    externalReading: [
      {
        label: "Theories of Consciousness",
        context: "Seth & Bayne · Nature Reviews Neuroscience · 2022",
        href: "https://doi.org/10.1038/s41583-022-00587-4",
      },
      {
        label: "The Timing of the Conscious Intention to Move",
        context: "Matsuhashi & Hallett · European Journal of Neuroscience · 2008",
        href: "https://doi.org/10.1111/j.1460-9568.2008.06525.x",
      },
    ],
  },
] as const;

/**
 * The four layers, outside to inside, one screen each. Each settles into view once as the reader
 * reaches it (Reveal), the same arrival as every other screen on the page; stillness (the
 * Appearance switch or the system setting) keeps it in place.
 */
export function TheoryLayerJourney(copy: JourneyCopy) {
  const root = useRef<HTMLDivElement>(null);
  useReveal(root);

  return (
    <div ref={root} className="home-theory-layers">
      {theoryLayers(copy).map((item, index, layers) => (
        <section
          id={item.id}
          key={item.id}
          data-layer={item.layer}
          aria-labelledby={`${item.id}-title`}
          className="home-environment home-theory-layer-environment scroll-mt-4"
        >
          <div className="dot-page-container dot-page-wide">
            <article className="home-theory-layer-card">
              <header className="home-theory-layer-identity" data-reveal="1">
                <span className="home-theory-layer-term">{item.term}</span>
                <span className="home-theory-layer-status">{item.status}</span>
                <figure className="home-theory-layer-figure">
                  <div className="home-theory-layer-plate">
                    <ConceptArchitecture layer={item.layer} />
                  </div>
                  <figcaption>{item.figureCaption}</figcaption>
                </figure>
              </header>

              <div className="home-theory-layer-copy" data-reveal="2">
                <div className="home-theory-layer-thesis">
                  <h2 id={`${item.id}-title`} className="dot-page-heading text-balance">
                    {item.title}
                  </h2>
                  <p className="home-theory-layer-lede">{item.lede}</p>
                  <p className="home-theory-layer-human-stakes">{item.humanStakes}</p>
                </div>

                <GuidedArgument
                  ariaLabel={`${item.term} argument`}
                  known={item.conventional}
                  scope={item.scope}
                  question={item.question}
                  proposal={item.model}
                  boundarySummary={item.boundarySummary}
                  boundary={item.boundary}
                >
                  <div className="home-theory-example home-theory-layer-step-content">
                    <h3 className="home-theory-layer-step-label">{item.example.title}</h3>
                    <p>{item.example.text}</p>
                  </div>
                </GuidedArgument>

                <footer className="home-theory-layer-sources">
                  <EditorialDisclosure
                    summary="Sources and further reading"
                    className="home-theory-layer-disclosure"
                  >
                    <div className="home-theory-layer-reading-columns">
                      <ReadingPathwayGroup
                        title="Research to compare"
                        description="Compare the evidence and competing accounts."
                        tone="external"
                        className="home-theory-layer-external-reading"
                      >
                        <ul className="home-theory-layer-reading-list">
                          {item.externalReading.map((source) => (
                            <li key={source.href}>
                              <ReadingPathwayCard
                                label="Independent source"
                                title={source.label}
                                context={source.context}
                                href={source.href}
                                rel="noopener noreferrer"
                                className="home-theory-layer-source-card"
                                tone="external"
                              />
                            </li>
                          ))}
                        </ul>
                      </ReadingPathwayGroup>

                      <ReadingPathwayGroup
                        title="DOT · Book One"
                        description="Read the full argument in the book."
                        tone="dot"
                        className="home-theory-layer-book-reading"
                      >
                        <div className="home-theory-layer-book-links">
                          {item.bookReading.map((source) => (
                            <ReadingPathwayCard
                              key={source.href}
                              label="Book One · Working edition under construction"
                              title={source.label}
                              to={source.href}
                              className="home-theory-layer-book-card"
                              tone="dot"
                            />
                          ))}
                        </div>
                      </ReadingPathwayGroup>
                    </div>
                  </EditorialDisclosure>

                  {index + 1 < layers.length ? (
                    <HomeSectionDivider href={`#${layers[index + 1].id}`} layer={layers[index + 1].layer}>
                      Next: <strong>{layers[index + 1].term}</strong>
                    </HomeSectionDivider>
                  ) : (
                    <HomeSectionDivider href="#choose-path">Read Book One or explore the Academy</HomeSectionDivider>
                  )}
                </footer>
              </div>
            </article>
          </div>
        </section>
      ))}
    </div>
  );
}

export default TheoryLayerJourney;
